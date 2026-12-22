// @vitest-environment jsdom
/** signinHint N1: a link sign-up that leaves for the event page waits for the consent save (the page load would cancel it). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({ terms: 0, release: null as null | (() => void), readFails: false, flags: { organiserSelfServe: true, signinHint: true, dancerSignupPoster: false, eventSignupQuestions: false } }));
const user = vi.hoisted(() => ({
  id: 'u1',
  user_metadata: {} as Record<string, unknown>,
  // A returning account, as in AuthCallbackGetPaidReturn: the sign-up/sign-in mode alone decides the flow.
  email_confirmed_at: '2026-09-01T10:00:00Z',
  last_sign_in_at: '2026-11-07T10:00:00Z',
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: async () => ({ data: { organisers: [] }, error: null }),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => h.readFails
      ? { data: null, error: new Error('read failed') }
      : { data: { id: 'u1', first_name: 'Ana', based_city_id: 'c1', dance_role: 'Follower' }, error: null } }) }) }),
    auth: {
      getSession: async () => ({ data: { session: { user } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  },
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: async () => ({ data: null, error: null }) }));
// A complete profile, so the callback reaches routeOnwards (a null persona takes the fallback instead).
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
// The consent save is held open until the test releases it.
vi.mock('@/lib/termsConsent', () => ({
  acceptTerms: () => {
    h.terms += 1;
    return new Promise<boolean>((res) => { h.release = () => res(true); });
  },
}));
vi.mock('@/lib/saveMyDancerProfile', () => ({ saveMyDancerProfile: vi.fn() }));
vi.mock('@/lib/city-canonical', () => ({ resolveCanonicalCity: vi.fn() }));
vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));

import AuthCallback from '../AuthCallback';
import { eventExit } from '@/lib/authRouting';

// Shows where the app went instead (a failed wait prints it).
const Where = () => <p>{`landed ${useLocation().pathname}${useLocation().search}`}</p>;
const EVENT = 'https://salsanight.bachatacalendar.co.uk/event/abc';
const mount = (mode: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/auth/callback?mode=${mode}&returnTo=${encodeURIComponent(EVENT)}`]}>
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

let assign: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  h.terms = 0;
  h.release = null;
  h.readFails = false;
  h.flags.dancerSignupPoster = false;
  h.flags.eventSignupQuestions = false;
  localStorage.clear();
  sessionStorage.clear();
  assign = vi.spyOn(eventExit, 'assign').mockImplementation(() => {});
});
afterEach(() => { cleanup(); assign.mockRestore(); });

describe('/auth/callback event leave waits for consent', () => {
  it('sign-up: no leave until the consent save settles, then leaves', async () => {
    mount('signup');
    await waitFor(() => expect(h.terms).toBe(1));
    await new Promise((r) => setTimeout(r, 150));
    expect(assign).not.toHaveBeenCalled();
    h.release?.();
    await waitFor(() => expect(assign).toHaveBeenCalledWith(EVENT));
  });
  it('P517: sign-up whose profile read fails (switch on) also waits before leaving', async () => {
    h.flags.eventSignupQuestions = true;
    h.flags.dancerSignupPoster = true;
    h.readFails = true;
    mount('signup');
    await waitFor(() => expect(h.terms).toBe(1));
    await new Promise((r) => setTimeout(r, 150));
    expect(assign).not.toHaveBeenCalled();
    h.release?.();
    await waitFor(() => expect(assign).toHaveBeenCalledWith(EVENT));
  });
  it('sign-in: leaves at once with no consent call', async () => {
    mount('signin');
    await waitFor(() => expect(assign).toHaveBeenCalledWith(EVENT));
    expect(h.terms).toBe(0);
  });
  it('poster flag ON, sign-in mode: records the consent (first sign-in, or a retry after a failed record)', async () => {
    h.flags.dancerSignupPoster = true;
    mount('signin');
    await waitFor(() => expect(h.terms).toBe(1));
    h.release?.();
    await waitFor(() => expect(assign).toHaveBeenCalledWith(EVENT));
  });
  it('poster flag ON, sign-in mode: no second record when the code screen already recorded it', async () => {
    h.flags.dancerSignupPoster = true;
    sessionStorage.setItem('terms_recorded_this_signup', '1');
    mount('signin');
    await waitFor(() => expect(assign).toHaveBeenCalledWith(EVENT));
    expect(h.terms).toBe(0);
  });
});
