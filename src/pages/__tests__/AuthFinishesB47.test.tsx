// @vitest-environment jsdom
/** hunt_w3_b47_fixed: the session lands after /auth/callback gave up. The after-sign-in steps still run, once. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({
  user: null as null | Record<string, unknown>,
  listeners: new Set<() => void>(),
  claim: vi.fn(), organisers: vi.fn(), terms: vi.fn(), swap: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: async () => ({ data: null, error: null }),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'p1', first_name: 'Ana', based_city_id: 'c1', dance_role: 'Follower' }, error: null }) }) }) }),
    auth: { getSession: async () => ({ data: { session: h.user ? { user: h.user } : null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) },
  },
}));
vi.mock('@/hooks/useAuth', async () => {
  const { useSyncExternalStore } = await import('react');
  return { useAuth: () => ({ user: useSyncExternalStore((f) => { h.listeners.add(f); return () => h.listeners.delete(f); }, () => h.user), isLoading: false }) };
});
vi.mock('@/lib/accountSwap', () => ({ sessionAfterSwap: h.swap }));
vi.mock('@/lib/claimMyDancerProfile', () => ({ claimAtSignIn: h.claim, shouldArmFinishHop: () => false }));
vi.mock('@/lib/claimMyOrganisers', async (orig) => ({ ...(await orig<typeof import('@/lib/claimMyOrganisers')>()), claimOrganisersAtSignIn: h.organisers }));
vi.mock('@/lib/accountDeletion', () => ({ signInDeletionTarget: async () => null }));
vi.mock('@/lib/myPersona', () => ({ fetchMyPersonaId: async () => 'p1' }));
vi.mock('@/lib/termsConsent', async (orig) => ({ ...(await orig<typeof import('@/lib/termsConsent')>()), acceptTerms: h.terms }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn(), useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const o = await orig<typeof import('@/lib/featureFlags')>();
  return { ...o, flags: { ...o.flags, severalEmails: true, organiserSelfServe: true, signinDoors: true } };
});

import AuthCallback from '../AuthCallback';
import Auth from '../Auth';

const seen: string[] = [];
function Track() { const l = useLocation(); const at = l.pathname + l.search; if (seen.at(-1) !== at) seen.push(at); return null; }
const open = (entry: string) => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[entry]}>
      <Track />
      <Routes>
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/auth" element={<Auth />} />
        <Route path="*" element={<p>landed</p>} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const sessionLands = () => act(async () => { h.user = { id: 'u1', user_metadata: {}, email_confirmed_at: '2026-01-01T00:00:00Z', last_sign_in_at: '2026-12-01T00:00:00Z' }; h.listeners.forEach((f) => f()); });

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  h.user = null; seen.length = 0;
  h.claim.mockResolvedValue({ status: 'linked', profileId: 'p1' });
  h.organisers.mockResolvedValue([]);
  h.terms.mockResolvedValue(true);
  h.swap.mockImplementation(async () => ({ user: h.user }));
  localStorage.clear(); sessionStorage.clear();
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('hunt_w3_b47_fixed', () => {
  it.each(['signin', 'signup'])('%s: a late session goes back through the callback, then to the return address', async (mode) => {
    open(`/auth/callback?mode=${mode}&returnTo=%2Fparties`);
    await pass(9100);
    expect(seen.at(-1)).toContain('/auth?');
    await sessionLands();
    await pass(1000);
    expect(seen.at(-1)).toBe('/parties');
    expect(seen.filter((s) => s.startsWith('/auth/callback'))).toEqual([`/auth/callback?mode=${mode}&returnTo=%2Fparties`, `/auth/callback?mode=${mode}&returnTo=%2Fparties`]);
    for (const step of [h.claim, h.organisers, h.terms]) expect(step).toHaveBeenCalledTimes(1);
  });

  it('a stopped account move with the session still there does not go round for ever', async () => {
    h.swap.mockResolvedValue(null);
    await sessionLands();
    open('/auth/callback?mode=signin&returnTo=%2Fparties');
    await pass(5000);
    expect(h.swap).toHaveBeenCalledTimes(1);
    expect(seen.at(-1)).toBe('/parties');
  });

  it('someone already signed in who opens /auth goes straight on, as before', async () => {
    await sessionLands();
    open('/auth?mode=signin&returnTo=%2Fparties');
    await pass(1000);
    expect(seen).toEqual(['/auth?mode=signin&returnTo=%2Fparties', '/parties']);
    expect(h.claim).not.toHaveBeenCalled();
  });
});
