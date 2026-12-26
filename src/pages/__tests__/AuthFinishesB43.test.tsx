// @vitest-environment jsdom
/** hunt_w3_b43_fixed: signed in, then any one call never answers. The page still leaves, with the return address. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';

const NAMES = ['swap', 'claim', 'deletion', 'organisers', 'completion', 'roles', 'seat', 'persona', 'profile', 'city', 'save'] as const;
type Name = (typeof NAMES)[number];
const h = vi.hoisted(() => ({
  stalled: '' as string,
  /** Lets the stalled call answer late. */
  release: undefined as undefined | (() => void),
  terms: vi.fn(),
  user: { id: 'u1', user_metadata: {} as Record<string, unknown>, email_confirmed_at: '', last_sign_in_at: '' },
}));
const call = vi.hoisted(() => <T,>(name: string, answer: T): Promise<T> =>
  h.stalled === name ? new Promise<T>((r) => { h.release = () => r(answer); }) : Promise.resolve(answer));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: () => call('seat', { data: { organisers: [] }, error: null }),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => call('profile', { data: { id: 'p1', first_name: null, based_city_id: null, dance_role: null }, error: null }) }) }) }),
    auth: { getSession: async () => ({ data: { session: { user: h.user } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) },
  },
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: () => call('roles', { data: { roles: [] }, error: null }) }));
vi.mock('@/lib/accountSwap', () => ({ sessionAfterSwap: () => call('swap', { user: h.user }) }));
vi.mock('@/lib/claimMyDancerProfile', () => ({ claimAtSignIn: () => call('claim', { status: 'linked', profileId: 'p1' }), shouldArmFinishHop: () => false }));
vi.mock('@/lib/claimMyOrganisers', async (orig) => ({ ...(await orig<typeof import('@/lib/claimMyOrganisers')>()), claimOrganisersAtSignIn: () => call('organisers', [{ organiserId: 'o1', name: 'Ritmo' }]) }));
vi.mock('@/lib/accountDeletion', () => ({ signInDeletionTarget: () => call('deletion', null) }));
vi.mock('@/lib/myPersona', () => ({ fetchMyPersonaId: () => call('persona', 'p1') }));
vi.mock('@/lib/city-canonical', () => ({ resolveCanonicalCity: () => call('city', { cityId: 'c1' }) }));
vi.mock('@/lib/saveMyDancerProfile', () => ({ saveMyDancerProfile: () => call('save', { first_name: 'Ana', based_city_id: 'c1' }) }));
vi.mock('@/hooks/useProfileCompletion', () => ({ fetchProfileCompletion: () => call('completion', { status: 'complete' }) }));
vi.mock('@/lib/termsConsent', () => ({ acceptTerms: h.terms }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const o = await orig<typeof import('@/lib/featureFlags')>();
  return { ...o, flags: { ...o.flags, severalEmails: true, dancerSignupPoster: true, organiserSelfServe: true, signinDoors: true } };
});

import AuthCallback from '../AuthCallback';
import { readClaimNotice } from '@/lib/claimMyOrganisers';

const seen: string[] = [];
function Where() { const l = useLocation(); const at = l.pathname + l.search; if (seen.at(-1) !== at) seen.push(at); return <div data-testid="where">{at}</div>; }
const open = (entry: string) => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[entry]}>
      <Routes><Route path="/auth/callback" element={<AuthCallback />} /><Route path="*" element={<Where />} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  h.stalled = ''; h.release = undefined; seen.length = 0;
  h.terms.mockReset().mockResolvedValue(true);
  Object.assign(h.user, { email_confirmed_at: '2026-12-23T09:00:00Z', last_sign_in_at: '2026-12-23T09:00:05Z', user_metadata: { first_name: 'Ana', city: 'London', role_intent: ['teacher'] } });
  localStorage.clear(); sessionStorage.clear();
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const URL_RETURN = '/auth/callback?mode=signin&returnTo=%2Fparties';
describe('hunt_w3_b43_fixed', () => {
  it.each(NAMES.filter((n): n is Exclude<Name, 'swap'> => n !== 'swap'))('%s never answers: off the page in 15 s, to the return address, consent recorded once', async (name) => {
    h.stalled = name;
    open(name === 'roles' || name === 'seat' ? '/auth/callback?mode=signup&returnTo=%2Fparties' : URL_RETURN);
    await pass(15_100);
    expect(screen.getByTestId('where').textContent).toBe('/parties');
    expect(h.terms).toHaveBeenCalledTimes(1);
  });

  it('the stored return address is followed too', async () => {
    h.stalled = 'deletion';
    localStorage.setItem('auth_pending_return_to', '/parties');
    open('/auth/callback?mode=signin');
    await pass(15_100);
    expect(screen.getByTestId('where').textContent).toBe('/parties');
  });

  it.each(['deletion', 'organisers', 'persona', 'profile'])('%s answers after the page left: nobody is moved again', async (name) => {
    h.stalled = name;
    open(URL_RETURN);
    await pass(15_100);
    h.release?.();
    await pass(10_000);
    expect(seen).toEqual(['/parties']);
    expect(h.terms).toHaveBeenCalledTimes(1);
    if (name === 'deletion' || name === 'organisers') expect(readClaimNotice().map((c) => c.name)).toEqual(['Ritmo']);
  });

  it('the account move never answers: the sign-in page, never the skeleton for ever', async () => {
    h.stalled = 'swap';
    open(URL_RETURN);
    await pass(45_100);
    expect(screen.getByTestId('where').textContent).toContain('/auth?mode=signin&callbackError=manual');
  });

  it('leaving the page first: the limit pulls nobody back', async () => {
    h.stalled = 'deletion';
    const { unmount } = open(URL_RETURN);
    await pass(1000);
    unmount();
    await pass(20_000);
    expect(h.terms).not.toHaveBeenCalled();
  });
});
