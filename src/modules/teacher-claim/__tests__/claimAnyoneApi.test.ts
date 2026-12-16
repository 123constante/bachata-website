import { describe, it, expect, vi, beforeEach } from 'vitest';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: rpc }));

import { areaForRoles, claimAnyoneMessage, peekClaimLink, redeemClaimLink, fetchUnclaimedPeople } from '../claimAnyoneApi';
import { CLAIM_ANYONE_ENABLED } from '../claimAnyoneFlag';

describe('CLAIM_ANYONE_ENABLED', () => {
  it('is false when the env var is unset', () => {
    expect(CLAIM_ANYONE_ENABLED).toBe(false);
  });
});

beforeEach(() => rpc.mockReset());

describe('areaForRoles', () => {
  it('sends teachers to /account/t, DJs to /account/dj, others to /account/dancer', () => {
    expect(areaForRoles(['dancing', 'djing', 'teaching'])).toBe('/account/t');
    expect(areaForRoles(['dancing', 'djing'])).toBe('/account/dj');
    expect(areaForRoles([])).toBe('/account/dancer');
  });
});

describe('claimAnyoneMessage', () => {
  it('greets by first name, or plainly when there is no name', () => {
    expect(claimAnyoneMessage('Carlos Lobo', 'https://x.test/c')).toMatch(/^Hi Carlos, your profile/);
    expect(claimAnyoneMessage(null, 'https://x.test/c')).toMatch(/^Hi, your profile/);
  });
});

describe('peekClaimLink', () => {
  it('defaults the new keys when the answer lacks them', async () => {
    rpc.mockResolvedValue({ data: { status: 'open', display_name: 'Ana' }, error: null });
    expect(await peekClaimLink('t')).toEqual({ status: 'open', displayName: 'Ana', city: null, roles: [], photoUrl: null, djName: null });
  });
  it('treats an open link with valid:false as invalid', async () => {
    rpc.mockResolvedValue({ data: { status: 'open', valid: false }, error: null });
    expect((await peekClaimLink('t')).status).toBe('invalid');
  });
  it('drops unknown roles', async () => {
    rpc.mockResolvedValue({ data: { status: 'open', roles: ['djing', 'wizard', 'dancing'] }, error: null });
    expect((await peekClaimLink('t')).roles).toEqual(['djing', 'dancing']);
  });
});

describe('redeemClaimLink', () => {
  it('returns the roles', async () => {
    rpc.mockResolvedValue({ data: { status: 'redeemed', ok: true, roles: ['teaching'] }, error: null });
    expect(await redeemClaimLink('t')).toEqual({ status: 'redeemed', ok: true, roles: ['teaching'] });
  });
  it('maps an unknown status to invalid, not ok, no roles', async () => {
    rpc.mockResolvedValue({ data: { status: 'weird', ok: true }, error: null });
    expect(await redeemClaimLink('t')).toEqual({ status: 'invalid', ok: false, roles: [] });
  });
});

describe('fetchUnclaimedPeople', () => {
  it('maps a row with defaults and keeps total', async () => {
    rpc.mockResolvedValue({ data: { total: 7, people: [{ profile_id: 'p1', display_name: 'Ana' }] }, error: null });
    const r = await fetchUnclaimedPeople('');
    expect(r.total).toBe(7);
    expect(r.people[0]).toMatchObject({ profileId: 'p1', displayName: 'Ana', linkStatus: 'none', isPair: false, roles: [], upcomingClasses: 0 });
  });
  it('throws malformed_answer on {}', async () => {
    rpc.mockResolvedValue({ data: {}, error: null });
    await expect(fetchUnclaimedPeople('')).rejects.toThrow('malformed_answer');
  });
  it('throws the database error message', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });
    await expect(fetchUnclaimedPeople('')).rejects.toThrow('boom');
  });
});
