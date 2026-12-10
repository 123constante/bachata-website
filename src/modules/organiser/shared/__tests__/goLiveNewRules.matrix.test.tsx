// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/*
 * S1-W3: the server switch organiser_new_rules rides on the go-live check as `newRules`. true: profile gaps stop
 * counting on every screen (profile row, the count, the reasons, the gap list, the create flow's stop). false or
 * undefined: every output equals today's (the check without the field), over the whole matrix.
 */

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), auth: {} } }));
vi.mock('@/components/account/profiles/signOutToHome', () => ({ SIGN_OUT_FAILED: 'failed', useSignOutToHome: () => ({ signOutToHome: vi.fn(), busy: false }) }));

import { fetchGoLiveCheck, withCheckSwitch, type GoLiveCheck } from '../goLiveCheck';
import { GO_LIVE_NOT_READY, goLiveLeft, goLiveReasonText, goLiveReasons, profileCounts, showsProfileRow } from '../goLiveKeys';
import { goLiveGaps } from '../../home/onboarding/golive/goLiveModel';
import { goLiveList } from '../../events/lifecycleModel';
import { profileQuestionsLeft } from '../../home/onboarding/golive/profileLeft';
import { SettingsBody } from '../../p3/onboarding/SettingsSheet';
import { NAME_MAX, RENAME_FAILURE_COPY } from '../../p3/onboarding/pageModel';
import { selfServeErrorCopy } from '../selfServeErrors';

const PROFILE = [{ area: 'organiser' as const, organiserId: 'o1', fields: ['logo', 'city'] }, { area: 'dancer' as const, organiserId: null, fields: ['photo'] }];
const EVENT = [{ code: 'no_cover', section: 'cover' }, { code: 'no_venue', section: 'venue' }];

const base = (applies: boolean, eventGaps: boolean, profileGaps: boolean, ready: boolean): GoLiveCheck => ({
  ready, eventMissing: eventGaps ? EVENT : [], recommended: [], profileRuleApplies: applies, profileMissing: profileGaps ? PROFILE : [],
});
const SURFACES = {
  showsProfileRow, goLiveLeft, goLiveReasons, goLiveReasonText,
  goLiveGaps: (c: GoLiveCheck) => goLiveGaps(c, 's1', 'o1'),
  goLiveList: (c: GoLiveCheck) => goLiveList(c, 's1'),
};
const MATRIX = [true, false].flatMap((applies) => [true, false].flatMap((ev) => [true, false].flatMap((pr) => [true, false].map((ready) => ({ applies, ev, pr, ready })))));

describe('newRules false | undefined: every surface equals today over the whole matrix', () => {
  for (const { applies, ev, pr, ready } of MATRIX) {
    for (const [name, f] of Object.entries(SURFACES)) {
      it(`${name}: applies=${applies} event=${ev} profile=${pr} ready=${ready}`, () => {
        const today = (f as (c: GoLiveCheck) => unknown)(base(applies, ev, pr, ready));
        for (const newRules of [false, undefined]) expect((f as (c: GoLiveCheck) => unknown)({ ...base(applies, ev, pr, ready), newRules })).toEqual(today);
      });
    }
  }
  it('showsProfileRow today = the rule applies and something is left', () => {
    for (const { applies, ev, pr, ready } of MATRIX) expect(showsProfileRow(base(applies, ev, pr, ready))).toBe(applies && pr);
  });
});

describe('newRules true: profile gaps never count', () => {
  for (const { applies, ev, pr, ready } of MATRIX) {
    it(`applies=${applies} event=${ev} profile=${pr} ready=${ready}`, () => {
      const c = { ...base(applies, ev, pr, ready), newRules: true };
      expect(profileCounts(c)).toBe(false);
      expect(showsProfileRow(c)).toBe(false);
      expect(goLiveLeft(c)).toBe(ev ? 2 : 0);
      expect(goLiveReasons(c)).toEqual(goLiveReasons(base(false, ev, pr, ready)));
      expect(goLiveGaps(c, 's1', 'o1').every((g) => g.key.startsWith('event:'))).toBe(true);
      expect(goLiveList(c, 's1').profile).toBeNull();
    });
  }
});

describe('goLiveReasonText (Status sheet)', () => {
  it('ON, one event gap + profile gaps: the event gap only', () => {
    const c: GoLiveCheck = { ...base(true, false, true, false), eventMissing: [EVENT[0]], newRules: true };
    const t = goLiveReasonText(c)!;
    expect(t).toMatch(/^Not ready to go live yet\. [^.]+\.$/);
    expect(t).not.toMatch(/profile|organiser page/);
  });
  it('ON, not ready, nothing named but profile gaps: GO_LIVE_NOT_READY', () => {
    expect(goLiveReasonText({ ...base(true, false, true, false), newRules: true })).toBe(GO_LIVE_NOT_READY);
  });
  it('OFF: the profile to-dos still show beside the event gap', () => {
    const t = goLiveReasonText({ ...base(true, false, true, false), eventMissing: [EVENT[0]], newRules: false })!;
    expect(t).toMatch(/organiser page/);
    expect(t).toMatch(/And 1 more\.$/);
  });
});

type Answer = { data: unknown; error: { message: string } | null };
function server(check: Answer, rules: Answer | 'throw') {
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string) => {
    if (fn === 'series_go_live_check_v1') return check;
    if (fn === 'organiser_new_rules_on_v1') { if (rules === 'throw') throw new Error('offline'); return rules; }
    return { data: null, error: { message: 'unexpected ' + fn } };
  });
}
const RAW = (ready: boolean) => ({ ready, event_missing: [], recommended: [], profile_rule_applies: true, profile_missing: [{ area: 'organiser', organiser_id: 'o1', fields: ['logo'] }] });

describe('fetchGoLiveCheck carries the switch, never guessed', () => {
  it.each([
    ['ON', { data: true, error: null }, true],
    ['OFF', { data: false, error: null }, false],
    ['error', { data: null, error: { message: 'x' } }, undefined],
    ['non-boolean', { data: 'yes', error: null }, undefined],
    ['throws', 'throw' as const, undefined],
  ])('switch %s -> newRules %s', async (_n, rules, want) => {
    server({ data: RAW(true), error: null }, rules);
    const c = await fetchGoLiveCheck('s1');
    expect(c.newRules).toBe(want);
    if (want === undefined) expect('newRules' in c).toBe(false);
    expect(rpc).toHaveBeenCalledWith('organiser_new_rules_on_v1', undefined);
  });
  it('the check failing still throws', async () => {
    server({ data: null, error: { message: 'boom' } }, { data: true, error: null });
    await expect(fetchGoLiveCheck('s1')).rejects.toThrow('boom');
  });
});

describe('profileQuestionsLeft (the create flow’s stop)', () => {
  it('ON + ready + profile gaps: false (goes on to live)', async () => {
    server({ data: RAW(true), error: null }, { data: true, error: null });
    expect(await profileQuestionsLeft('s1')).toBe(false);
  });
  it('OFF + profile gaps: true', async () => {
    server({ data: RAW(false), error: null }, { data: false, error: null });
    expect(await profileQuestionsLeft('s1')).toBe(true);
  });
  it('switch read fails: today (true)', async () => {
    server({ data: RAW(false), error: null }, { data: null, error: { message: 'x' } });
    expect(await profileQuestionsLeft('s1')).toBe(true);
  });
  it('check read fails: false (as today)', async () => {
    server({ data: null, error: { message: 'x' } }, { data: true, error: null });
    expect(await profileQuestionsLeft('s1')).toBe(false);
  });
});

describe('Settings rename: the same words as the Page name step, the typed name kept', () => {
  beforeEach(() => rpc.mockReset());
  afterEach(cleanup);
  const mountSettings = (rename: () => Promise<void>) => render(
    <MemoryRouter><SettingsBody theme="light" setTheme={() => undefined} organiserId="o1" pageName="Leeds Nights" rename={rename} onRenamed={() => undefined} /></MemoryRouter>,
  );
  const type = (v: string) => fireEvent.change(screen.getByTestId('p3-ob-set-name'), { target: { value: v } });
  const msg = () => screen.getByTestId('p3-ob-set-msg').textContent;
  it.each([
    ['taken', 'organiser_name_taken', RENAME_FAILURE_COPY.taken],
    ['too long (server)', 'name_too_long', RENAME_FAILURE_COPY['too-long']],
    ['permission', 'permission_denied: organiser.update', RENAME_FAILURE_COPY['no-permission']],
    ['offline', 'Failed to fetch', RENAME_FAILURE_COPY.failed],
    ['signed out', 'authentication_required', selfServeErrorCopy(new Error('authentication_required')).message],
  ])('%s', async (_n, err, want) => {
    const rename = vi.fn(async () => { throw new Error(err); });
    mountSettings(rename);
    type('Leeds Nights Two');
    fireEvent.click(screen.getByTestId('p3-ob-set-save'));
    await waitFor(() => expect(msg()).toBe(want));
    expect((screen.getByTestId('p3-ob-set-name') as HTMLInputElement).value).toBe('Leeds Nights Two');
  });
  it('81 letters: the Page name step’s too-long words, nothing sent, text kept', () => {
    const rename = vi.fn(async () => undefined);
    mountSettings(rename);
    const long = 'a'.repeat(NAME_MAX + 1);
    type(long);
    fireEvent.click(screen.getByTestId('p3-ob-set-save'));
    expect(msg()).toBe(RENAME_FAILURE_COPY['too-long']);
    expect(rename).not.toHaveBeenCalled();
    expect((screen.getByTestId('p3-ob-set-name') as HTMLInputElement).value).toBe(long);
  });
});

describe('withCheckSwitch: a refusal takes the check’s switch, never a guess', () => {
  const refusal = base(true, true, true, false);
  it.each([
    ['ON', true, true], ['OFF', false, false], ['unread', undefined, undefined],
  ])('check %s -> newRules %s', (_n, on, want) => {
    expect(withCheckSwitch(refusal, { ...base(true, false, true, true), newRules: on as boolean | undefined }).newRules).toBe(want);
  });
  it('no check: the refusal as it came', () => {
    expect(withCheckSwitch(refusal, undefined)).toBe(refusal);
    expect(withCheckSwitch(refusal, null)).toBe(refusal);
  });
});
