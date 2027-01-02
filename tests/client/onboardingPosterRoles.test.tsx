// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

vi.hoisted(() => vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true'));
const posterFlag = vi.hoisted(() => ({ on: true }));
const rpc = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? posterFlag.on : Reflect.get(t, k)) }) };
});
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => rpc.fn(...a) }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';

const KEY = 'pending_role_intent';
const stored = { roles: [] as string[], fail: false };
const writes = () => rpc.fn.mock.calls.filter((c) => c[0] === 'set_my_role_intent_v1');
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  rpc.fn.mockReset();
  stored.roles = [];
  stored.fail = false;
  rpc.fn.mockImplementation(async (fn: string) => {
    if (fn === 'my_role_intent_v1') return stored.fail ? { data: null, error: { message: 'down' } } : { data: { roles: stored.roles, declined: [] }, error: null };
    if (fn === 'my_profile_missing_v2') return { data: { missing: [], values: {} }, error: null };
    return { data: { roles: ['dancer'], changed: true }, error: null };
  });
});
afterEach(() => {
  cleanup();
  resetShell();
  posterFlag.on = true;
});

const open = (over: Partial<MyDancerEdit> = {}) => renderInShell({ path: '/app/welcome', backend: { shape: 'emptyStub', profile: makeProfile(over) } });
const name = () => screen.findByTestId('onboarding-name');
/** The roles saved on the profile, without a question. */
const savedRoles = async (r: ReturnType<typeof open>, want: string[]) => waitFor(() => expect(r.backend.current()?.buyer_roles).toEqual(want));
const roleCalls = (r: ReturnType<typeof open>) => r.backend.calls.filter((c) => c.fn === 'setMyBuyerRoles').length;

describe('the join records the role choice without asking', () => {
  it('starts on the name; the pending sign-up roles are saved', async () => {
    localStorage.setItem(KEY, JSON.stringify(['dj']));
    const r = open({ buyer_roles: [] });
    await name();
    expect(screen.queryByTestId('onboarding-roles')).toBeNull();
    await savedRoles(r, ['dj']);
  });

  it('records the roles, then clears the stash', async () => {
    localStorage.setItem(KEY, JSON.stringify(['dancer']));
    open({ buyer_roles: [] });
    await name();
    await waitFor(() => expect(localStorage.getItem(KEY)).toBeNull());
    expect(rpc.fn).toHaveBeenCalledWith('set_my_role_intent_v1', { p_roles: ['dancer'] });
  });

  it('a failed record never holds up the first question and keeps the stash', async () => {
    localStorage.setItem(KEY, JSON.stringify(['dancer']));
    rpc.fn.mockImplementation(async (fn: string) => {
      if (fn === 'set_my_role_intent_v1') throw new Error('boom');
      return { data: { roles: [], declined: [] }, error: null };
    });
    open({ buyer_roles: [] });
    await name();
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(localStorage.getItem(KEY)).not.toBeNull();
    expect(screen.queryByTestId('onboarding-error')).toBeNull();
  });

  it('a failed profile save is tried again once the four are answered', async () => {
    localStorage.setItem(KEY, JSON.stringify(['dj']));
    sessionStorage.setItem('da-onboarding-v3-photo', '1');
    const profile = makeProfile({ nationality: 'GB', first_name: 'Ana', dance_role: 'Follower', avatar_url: 'https://x.test/a.jpg', buyer_roles: [] });
    const r = renderInShell({ path: '/app/welcome', backend: { shape: 'emptyStub', profile: { ...profile, strength: { ...profile.strength, missing: [] } } } });
    const real = r.backend.setMyBuyerRoles;
    const down = vi.fn(async () => { throw new TypeError('Failed to fetch'); });
    r.backend.setMyBuyerRoles = down;
    await screen.findByTestId('onboarding-photo');
    await waitFor(() => expect(down).toHaveBeenCalledTimes(1));
    expect(r.backend.current()?.buyer_roles).toEqual([]);
    r.backend.setMyBuyerRoles = real;
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    await screen.findByTestId('youre-in');
    await savedRoles(r, ['dj']);
    expect(roleCalls(r)).toBe(1);
    await waitFor(() => expect(localStorage.getItem(KEY)).toBeNull());
  });

  it('a role read that failed at the start never drops the stored role at the end', async () => {
    stored.fail = true;
    sessionStorage.setItem('da-onboarding-v3-photo', '1');
    const p = makeProfile({ nationality: 'GB', first_name: 'Ana', dance_role: 'Follower', avatar_url: 'https://x.test/a.jpg', buyer_roles: [] });
    const r = renderInShell({ path: '/app/welcome', backend: { shape: 'emptyStub', profile: { ...p, strength: { ...p.strength, missing: [] } } } });
    await screen.findByTestId('onboarding-photo');
    await savedRoles(r, ['dancer']);
    stored.fail = false;
    stored.roles = ['teacher'];
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    await screen.findByTestId('youre-in');
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0][1].p_roles).toEqual(expect.arrayContaining(['dancer', 'teacher']));
  });

  it('a save that worked is not sent again at the end, nor the same roles on the next visit', async () => {
    stored.roles = ['dancer'];
    const p = makeProfile({ nationality: 'GB', first_name: 'Ana', dance_role: 'Follower', avatar_url: 'https://x.test/a.jpg', buyer_roles: ['dancer'] });
    sessionStorage.setItem('da-onboarding-v3-photo', '1');
    const r = renderInShell({ path: '/app/welcome', backend: { shape: 'emptyStub', profile: { ...p, strength: { ...p.strength, missing: [] } } } });
    await screen.findByTestId('onboarding-photo');
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    await screen.findByTestId('youre-in');
    expect(roleCalls(r)).toBe(0);
    expect(writes()).toHaveLength(0);
  });
});

describe('flag OFF = today', () => {
  it('never calls set_my_role_intent_v1 and leaves the stash alone', async () => {
    posterFlag.on = false;
    localStorage.setItem(KEY, JSON.stringify(['teacher']));
    open({ buyer_roles: [] });
    await waitFor(() => expect(screen.queryByTestId('poster-frame')).toBeNull());
    expect(rpc.fn).not.toHaveBeenCalled();
    expect(rpc.fn).not.toHaveBeenCalledWith('my_role_intent_v1');
    expect(localStorage.getItem(KEY)).not.toBeNull();
  });
});

describe('stored roles win over sign-up leftovers', () => {
  it('keeps the stored roles of an account with no buyer roles', async () => {
    stored.roles = ['dancer', 'dj'];
    const r = open({ buyer_roles: [] });
    await name();
    await savedRoles(r, ['dancer', 'dj']);
    // Already stored: not written a second time.
    expect(writes()).toHaveLength(0);
  });

  it('a role dropped and saved stays dropped after a reload despite the sign-up note', async () => {
    stored.roles = ['dancer'];
    localStorage.setItem(KEY, JSON.stringify(['dancer', 'dj']));
    const r = open({ buyer_roles: [] });
    await name();
    await savedRoles(r, ['dancer']);
  });

  it('a new account with nothing stored takes the sign-up roles', async () => {
    localStorage.setItem(KEY, JSON.stringify(['dancer', 'dj']));
    const r = open({ buyer_roles: [] });
    await name();
    await savedRoles(r, ['dancer', 'dj']);
  });

  it('a failed read records nothing but still moves on', async () => {
    stored.fail = true;
    localStorage.setItem(KEY, JSON.stringify(['dancer']));
    const r = open({ buyer_roles: [] });
    await name();
    await savedRoles(r, ['dancer']);
    expect(writes()).toHaveLength(0);
    expect(localStorage.getItem(KEY)).not.toBeNull();
  });
});
