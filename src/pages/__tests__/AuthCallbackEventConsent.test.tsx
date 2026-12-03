// @vitest-environment jsdom
/** signinHint N1: a link sign-up that leaves for the event page waits for the consent save (the page load would cancel it). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({ rpc: [] as string[], release: null as null | (() => void) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: (fn: string) => {
      h.rpc.push(fn);
      if (fn === 'accept_terms_v1') return new Promise((res) => { h.release = () => res({ data: null, error: null }); });
      return Promise.resolve({ data: null, error: null });
    },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'u1', first_name: 'Ana', based_city_id: 'c1', dance_role: 'Follower' }, error: null }) }) }) }),
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'u1', user_metadata: {}, email_confirmed_at: null, last_sign_in_at: null } } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  },
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: vi.fn(async () => ({ data: null, error: null })) }));
// A person with a complete profile, so the callback reaches routeOnwards (a null persona takes the fallback instead).
vi.mock('@/lib/myPersona', () => ({ fetchMyPersonaId: async () => 'u1' }));
vi.mock('@/lib/claimMyDancerProfile', () => ({
  claimAtSignIn: async () => ({ status: 'no_match', profileId: null }),
  shouldArmFinishHop: () => false,
}));
vi.mock('@/lib/claimMyOrganisers', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/claimMyOrganisers')>()),
  claimMyOrganisers: async () => [],
  claimOrganisersAtSignIn: async () => [],
}));
vi.mock('@/lib/accountDeletion', () => ({ signInDeletionTarget: async () => null }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/lib/saveMyDancerProfile', () => ({ saveMyDancerProfile: vi.fn() }));
vi.mock('@/lib/city-canonical', () => ({ resolveCanonicalCity: vi.fn() }));
vi.mock('@/lib/featureFlags', () => ({ flags: { organiserSelfServe: true, signinHint: true } }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));

import AuthCallback from '../AuthCallback';
import { eventExit } from '@/lib/authRouting';

const EVENT = 'https://salsa-night.bachatacalendar.co.uk/event/abc';
const mount = (mode: string) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[`/auth/callback?mode=${mode}&returnTo=${encodeURIComponent(EVENT)}`]}>
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="*" element={<p>landed</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

let assign: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  h.rpc = [];
  h.release = null;
  localStorage.clear();
  sessionStorage.clear();
  assign = vi.spyOn(eventExit, 'assign').mockImplementation(() => {});
});
afterEach(() => { cleanup(); assign.mockRestore(); });

describe('/auth/callback event leave waits for consent', () => {
  it('sign-up: no leave until the consent save settles, then leaves', async () => {
    mount('signup');
    await waitFor(() => expect(h.rpc).toContain('accept_terms_v1'));
    await new Promise((r) => setTimeout(r, 150));
    expect(assign).not.toHaveBeenCalled();
    h.release?.();
    await waitFor(() => expect(assign).toHaveBeenCalledWith(EVENT));
  });
  it('sign-in: leaves with no consent call at all', async () => {
    mount('signin');
    await waitFor(() => expect(assign).toHaveBeenCalledWith(EVENT));
    expect(h.rpc).not.toContain('accept_terms_v1');
  });
});
