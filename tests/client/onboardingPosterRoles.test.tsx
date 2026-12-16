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
  rpc.fn.mockReset();
  stored.roles = [];
  stored.fail = false;
  rpc.fn.mockImplementation(async (fn: string) => {
    if (fn === 'my_role_intent_v1') return stored.fail ? { data: null, error: { message: 'down' } } : { data: { roles: stored.roles, declined: [] }, error: null };
    return { data: { roles: ['dancer'], changed: true }, error: null };
  });
});
afterEach(() => {
  cleanup();
  resetShell();
  posterFlag.on = true;
});

const open = (over: Partial<MyDancerEdit> = {}) => renderInShell({ path: '/app/welcome', backend: { shape: 'emptyStub', profile: makeProfile(over) } });
const ticked = () => ['dancer', 'organiser', 'teacher', 'dj'].filter((r) => screen.getByTestId(`onboarding-role-${r}`).getAttribute('aria-checked') === 'true');

describe('poster step 1 records the role choice', () => {
  it('starts with the pending sign-up roles ticked', async () => {
    localStorage.setItem(KEY, JSON.stringify(['teacher']));
    open({ buyer_roles: [] });
    await screen.findByTestId('onboarding-roles');
    expect(ticked()).toEqual(['teacher']);
  });

  it('Continue records the roles, then clears the stash', async () => {
    localStorage.setItem(KEY, JSON.stringify(['dancer']));
    open({ buyer_roles: [] });
    await screen.findByTestId('onboarding-roles');
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    await screen.findByTestId('onboarding-name');
    expect(rpc.fn).toHaveBeenCalledWith('set_my_role_intent_v1', { p_roles: ['dancer'] });
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('a failed record never blocks leaving the step and keeps the stash', async () => {
    localStorage.setItem(KEY, JSON.stringify(['dancer']));
    rpc.fn.mockImplementation(async (fn: string) => {
      if (fn === 'set_my_role_intent_v1') throw new Error('boom');
      return { data: { roles: [], declined: [] }, error: null };
    });
    open({ buyer_roles: [] });
    await screen.findByTestId('onboarding-roles');
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    await screen.findByTestId('onboarding-name');
    expect(localStorage.getItem(KEY)).not.toBeNull();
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
    stored.roles = ['dancer', 'teacher'];
    open({ buyer_roles: [] });
    await screen.findByTestId('onboarding-roles');
    expect(ticked()).toEqual(['dancer', 'teacher']);
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    await screen.findByTestId('onboarding-name');
    expect(writes()[0][1]).toEqual({ p_roles: ['dancer', 'teacher'] });
  });

  it('a role unticked and saved stays unticked after a reload despite the metadata', async () => {
    stored.roles = ['dancer'];
    localStorage.setItem(KEY, JSON.stringify(['dancer', 'teacher']));
    open({ buyer_roles: [] });
    await screen.findByTestId('onboarding-roles');
    expect(ticked()).toEqual(['dancer']);
  });

  it('a new account with nothing stored takes the sign-up roles', async () => {
    localStorage.setItem(KEY, JSON.stringify(['dancer', 'teacher']));
    open({ buyer_roles: [] });
    await screen.findByTestId('onboarding-roles');
    expect(ticked()).toEqual(['dancer', 'teacher']);
  });

  it('a failed read records nothing but still moves on', async () => {
    stored.fail = true;
    localStorage.setItem(KEY, JSON.stringify(['dancer']));
    open({ buyer_roles: [] });
    await screen.findByTestId('onboarding-roles');
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    await screen.findByTestId('onboarding-name');
    expect(writes()).toHaveLength(0);
  });
});
