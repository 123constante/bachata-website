// @vitest-environment jsdom
/** What /account, /account/dancer and /finish-profile draw, per account type; plus the remembered grey shape. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearPersonScopedStorage } from '@/lib/personScopedStorage';
import { readHomeShape, rememberHomeShape } from '@/lib/profileHomeShape';
import { profileTapStep, type ProfileTapFacts } from '../redirectModel';

const base: ProfileTapFacts = { area: 'allowed', legacyParams: false, organiserCount: 0, openRequestCount: 0, profile: 'complete', poster: false };
const LOADING = { kind: 'loading' }, FAILED = { kind: 'failed' }, STAY = { kind: 'stay' }, LEAVE = { kind: 'leave' };
const HOME = { kind: 'go', to: '/app/home', home: 'dancer' };
const ORGANISER = { kind: 'leave', home: 'organiser' };

describe('/account', () => {
  it.each<[string, Partial<ProfileTapFacts>, object]>([
    ['finished dancer', {}, HOME],
    ['unfinished dancer', { profile: 'incomplete' }, { kind: 'go', to: '/app/welcome' }],
    ['organiser', { organiserCount: 1 }, ORGANISER],
    ['organiser, gate still out or refused or failed', { organiserCount: 1, area: 'error' }, ORGANISER],
    ['open request', { openRequestCount: 1 }, ORGANISER],
    ['unfinished organiser: the questions first', { organiserCount: 1, profile: 'incomplete' }, LEAVE],
    ['no profile row', { profile: 'no_profile' }, LEAVE],
    ['old link keys', { legacyParams: true, organiserCount: undefined, openRequestCount: undefined, profile: 'loading' }, STAY],
    ['gate refused', { area: 'refused' }, STAY],
    ['gate refused, unfinished', { area: 'refused', profile: 'incomplete' }, LEAVE],
    ['profile check still out', { profile: 'loading' }, LOADING],
    ['organiser, profile check still out: nobody is sent on early', { organiserCount: 1, profile: 'loading' }, LOADING],
    ['organiser read still out', { organiserCount: undefined }, LOADING],
    ['gate still out', { area: 'loading' }, LOADING],
    ['gate failed', { area: 'error' }, FAILED],
    ['organiser read failed', { organiserCount: null }, FAILED],
    ['requests read failed', { openRequestCount: null }, FAILED],
    ['reads failed, gate refused: might be an organiser', { organiserCount: null, area: 'refused' }, FAILED],
    ['profile check failed', { profile: 'error' }, FAILED],
    ['no profile check at all', { profile: null }, FAILED],
    ['offline, nothing cached', { area: 'error', organiserCount: null, openRequestCount: null, profile: 'loading' }, FAILED],
  ])('%s', (_n, f, want) => expect(profileTapStep({ ...base, ...f }, 'resolve')).toEqual(want));

  it('only the photo missing: the photo screen', () => {
    const step = profileTapStep({ ...base, profile: 'incomplete', photoOnly: true }, 'resolve');
    expect(step.kind).toBe('go');
    expect(step).not.toMatchObject({ to: '/app/welcome' });
  });
});

describe('/account/dancer', () => {
  it.each<[string, Partial<ProfileTapFacts>, object]>([
    ['an organiser too goes to the dancer app', { organiserCount: 2 }, HOME],
    ['gate refused', { area: 'refused' }, STAY],
    ['gate failed', { area: 'error' }, FAILED],
    ['gate still out', { area: 'loading' }, LOADING],
  ])('%s', (_n, f, want) => expect(profileTapStep({ ...base, ...f }, 'dancer')).toEqual(want));
});

describe('/finish-profile', () => {
  it.each<[string, Partial<ProfileTapFacts>, object]>([
    ['unfinished dancer', { profile: 'incomplete' }, { kind: 'go', to: '/app/welcome' }],
    ['complete', {}, HOME],
    ['complete, with an onward page', { returnTo: '/account/o', organiserCount: 1 }, { kind: 'go', to: '/account/o' }],
    ['profile still out', { profile: 'loading' }, LOADING],
    ['organiser', { profile: 'incomplete', organiserCount: 1 }, STAY],
    ['organiser read failed', { profile: 'incomplete', organiserCount: null }, STAY],
    ['set-up marker', { profile: 'incomplete', setupMarker: true }, STAY],
    ['more questions being asked', { profile: 'loading', asksMore: true }, STAY],
    ['failed profile read', { profile: 'error' }, STAY],
    ['gate refused', { profile: 'incomplete', area: 'refused' }, STAY],
    ['gate failed', { profile: 'incomplete', area: 'error' }, STAY],
  ])('%s', (_n, f, want) => expect(profileTapStep({ ...base, ...f }, 'finish')).toEqual(want));
});

describe('the remembered grey shape', () => {
  afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

  it('is per account, and sign-out clears it', () => {
    rememberHomeShape('u1', 'organiser');
    expect(readHomeShape('u1')).toBe('organiser');
    expect(readHomeShape('u2')).toBe('unknown');
    clearPersonScopedStorage();
    expect(readHomeShape('u1')).toBe('unknown');
  });

  it.each(['{', '"dancer"', '{"id":"u1","shape":"teacher"}', 'null'])('unreadable (%s) = unknown', (raw) => {
    localStorage.setItem('bc_home_shape', raw);
    expect(readHomeShape('u1')).toBe('unknown');
  });

  it('blocked storage = unknown, and never throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(() => rememberHomeShape('u1', 'dancer')).not.toThrow();
    expect(readHomeShape('u1')).toBe('unknown');
  });
});
