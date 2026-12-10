import { describe, expect, it } from 'vitest';
import { QUOTA_COPY, isOffline, quotaMessage, shouldCreateNow } from '../serverDraft';
import { commandErrorMessage } from '../../../shared/selfServeErrors';

/*
 * S2.2 server draft, pure rules. The refusal texts are the REAL ones raised on prod (read 2026-12-09):
 * _assert_organiser_series_quota_p5 (caps 25 open, 20 a day) and _cmd_series_upsert_p5.
 */
const OPEN = 'permission_denied: quota_exceeded: organiser already has 25 open series (cap 25); archive one before creating another';
const DAILY = 'permission_denied: quota_exceeded: organiser created 20 series in the last 24 hours (cap 20); try again later';
const PENDING = 'permission_denied: quota_exceeded: organiser already has 10 series pending review (cap 10); wait for a decision before submitting another';
const NOT_LIVE = 'permission_denied: series.upsert (create) needs a live organiser';
const NO_NAME = 'invalid_payload: name required';
const CLASH = 'version_conflict: expected 1, found 2';

describe('shouldCreateNow: switch x name x page x created', () => {
  const flagsOn = [false, true];
  const names = ['', '   ', 'Salsa Sunday'];
  const pages = [null, { lifecycle_status: 'draft', role: 'owner' }, { lifecycle_status: 'pending_review', role: 'owner' }, { lifecycle_status: 'live', role: 'owner' }];
  const createdOpts = [undefined, true] as const;
  for (const on of flagsOn) for (const name of names) for (const page of pages) for (const created of createdOpts) {
    const want = on && name.trim() !== '' && page?.lifecycle_status === 'live' && created !== true;
    it(`flag ${on ? 'on' : 'off'}, name "${name}", page ${page?.lifecycle_status ?? 'none'}, ${created ? 'landed' : 'not landed'} -> ${want}`, () => {
      expect(shouldCreateNow({ name, ...(created ? { created } : {}) }, page, on)).toBe(want);
    });
  }
});

describe('shouldCreateNow: roles', () => {
  it.each([
    ['owner', true], ['manager', true], ['contributor', false], ['interim_manager', false], ['interim', false], ['', false],
  ])('%s on a live page -> %s', (role, want) => {
    expect(shouldCreateNow({ name: 'Salsa Sunday' }, { lifecycle_status: 'live', role }, true)).toBe(want);
  });
});

describe('quotaMessage: every real code', () => {
  it.each([
    ['open (25)', OPEN, 'open', QUOTA_COPY.open, true],
    ['open without the prefix', OPEN.replace('permission_denied: ', ''), 'open', QUOTA_COPY.open, true],
    ['daily (20)', DAILY, 'daily', QUOTA_COPY.daily, false],
    ['pending review cap (submit, not create)', PENDING, 'other', commandErrorMessage({ message: PENDING }), false],
    ['page not live', NOT_LIVE, 'other', commandErrorMessage({ message: NOT_LIVE }), false],
    ['no name', NO_NAME, 'other', 'Enter the event name.', false],
    ['version clash', CLASH, 'other', commandErrorMessage({ message: CLASH }), false],
    ['unknown', 'boom', 'other', commandErrorMessage({ message: 'boom' }), false],
    ['not an error', null, 'other', commandErrorMessage(null), false],
  ])('%s', (_label, message, kind, text, link) => {
    const q = quotaMessage(message === null ? null : { message, code: 'P0001' });
    expect(q).toEqual({ kind, text, showDeleteLink: link });
  });
  it('the copy is exact, ASCII only', () => {
    expect(QUOTA_COPY.open).toBe('You have 25 open events. Delete a draft to start a new one.');
    expect(QUOTA_COPY.daily).toBe('You have started 20 events today. Try again tomorrow or delete a draft.');
    expect(QUOTA_COPY.deleteLink).toBe('Delete a draft');
    for (const t of Object.values(QUOTA_COPY)) expect(/^[\x20-\x7e]*$/.test(t)).toBe(true);
  });
  it('page not live says so in words, never raw server text', () => {
    expect(quotaMessage({ message: NOT_LIVE, code: 'P0001' }).text).not.toMatch(/permission_denied|series\.upsert/);
  });
});

describe('isOffline', () => {
  it('a fetch that never reached the server is offline; a server refusal is not', () => {
    expect(isOffline(new TypeError('Failed to fetch'))).toBe(true);
    expect(isOffline({ message: OPEN, code: 'P0001' })).toBe(false);
  });
});
