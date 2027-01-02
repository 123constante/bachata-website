import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: rpc }));
import { emptyLine, fetchWaitingList, issuePersonLink, peekPersonLink, personLinkMessage, readLinkClaim, redeemPersonLink, undoLinkClaim } from '../personLinkApi';

const ok = (data: unknown) => rpc.mockResolvedValue({ data, error: null });
const err = (message: string) => rpc.mockResolvedValue({ data: null, error: { message } });
beforeEach(() => rpc.mockReset());

describe('the list', () => {
  it('maps a bare row with defaults and keeps total', async () => {
    ok({ total: 7, people: [{ profile_id: 'p1', name: 'Ana', own: true, pages: [{ entity_id: 'e', name: 'E', why: 'odd', ticked: false }] }] });
    const r = await fetchWaitingList('');
    expect(r.total).toBe(7);
    expect(r.people[0]).toMatchObject({ profileId: 'p1', name: 'Ana', own: true, linkStatus: 'none', linkPageIds: [], isPair: false, roles: [], upcomingClasses: 0 });
    expect(r.people[0].pages).toEqual([{ id: 'e', name: 'E', why: 'team', ticked: false }]);
    expect(r).toMatchObject({ loose: [], addable: [] });
  });
  it('a wrong answer and a database error both throw', async () => {
    ok({}); await expect(fetchWaitingList('')).rejects.toThrow('malformed_answer');
    err('boom'); await expect(fetchWaitingList('')).rejects.toThrow('boom');
    ok({ ok: true }); await expect(issuePersonLink('p', [])).rejects.toThrow('malformed_answer');
  });
  it('sends the exact arguments', async () => {
    ok({ ok: true, token: 't' });
    expect(await issuePersonLink(null, ['a'])).toEqual({ token: 't' });
    expect(rpc).toHaveBeenCalledWith('admin_issue_person_link_v1', { p_profile_id: null, p_entity_ids: ['a'] });
  });
});

it.each([
  ['Carlos Lobo', true, 0, 'Hi Carlos, your profile is on Bachata Calendar. Tap to make it yours: u'],
  ['Carlos Lobo', true, 2, 'Hi Carlos, your pages are on Bachata Calendar. Tap to make them yours: u'],
  [null, false, 1, 'Hi, your page is on Bachata Calendar. Tap to make it yours: u'],
  [null, false, 3, 'Hi, your pages are on Bachata Calendar. Tap to make them yours: u'],
] as const)('message %s own=%s pages=%s', (name, own, n, want) => expect(personLinkMessage(name, own, n, 'u')).toBe(want));

it('the empty line names only what is missing', () => {
  expect(emptyLine(['styles', 'levels', 'years'])).toBe('Styles, levels and years teaching not filled in yet.');
  expect(emptyLine(['logo', 'kind'])).toBe('Logo and kind of page not filled in yet.');
  expect(emptyLine(['levels'])).toBe('Levels not filled in yet.');
  expect(emptyLine([])).toBeNull();
});

describe('the link', () => {
  it('an unknown status is a dead link; unknown missing codes are dropped', async () => {
    ok({ status: 'weird' }); expect((await peekPersonLink('t')).status).toBe('invalid');
    ok({ status: 'odd' }); expect((await redeemPersonLink('t')).status).toBe('invalid');
    ok({ status: 'partly', got: [{ kind: 'organiser', name: 'X', missing: ['logo', 'wand'] }], missed: [{ kind: 'teacher', name: 'S', reason: 'has_teacher_page' }] });
    const r = await redeemPersonLink('t');
    expect(r.got[0].missing).toEqual(['logo']);
    expect(r.missed[0].reason).toBe('has_teacher_page');
  });
});

describe('undo', () => {
  it('not an admin, and a cut-off link, are answers; no signal throws', async () => {
    err('admin_only'); expect((await readLinkClaim('c')).state).toBe('denied'); expect((await undoLinkClaim('c')).state).toBe('denied');
    err('invalid input syntax for type uuid'); expect((await readLinkClaim('c')).state).toBe('missing');
    err('Failed to fetch'); await expect(readLinkClaim('c')).rejects.toThrow(); await expect(undoLinkClaim('c')).rejects.toThrow();
    ok({ state: 'odd' }); await expect(undoLinkClaim('c')).rejects.toThrow('malformed_answer');
  });
});
