// @vitest-environment jsdom
/**
 * Claim anyone fix batch, fix 2: a first sign-in that started from a claim link does not arm the
 * finish-profile hop (it would land on /app/welcome, not the claim page). Switch off, or a non-claim
 * return, arms it as before. The Supabase client, rpcLoose and the deletion read are mocked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({
  claimAnyone: true,
  arm: vi.fn(),
  user: { id: 'u1', user_metadata: {} as Record<string, unknown> },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'p1', first_name: 'Ana', based_city_id: 'c1', dance_role: 'follower' }, error: null }) }) }) }),
    auth: {
      getSession: async () => ({ data: { session: { user: h.user } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  },
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: async () => ({ data: null, error: { message: 'not mocked' } }) }));
vi.mock('@/lib/claimMyDancerProfile', () => ({
  claimAtSignIn: async () => ({ status: 'no_match', profileId: null }),
  shouldArmFinishHop: () => true,
}));
vi.mock('@/lib/auth-otp-routing', async (orig) => ({
  ...(await orig<typeof import('@/lib/auth-otp-routing')>()),
  armPostLoginPrompt: h.arm,
}));
vi.mock('@/modules/teacher-claim/claimAnyoneFlag', () => ({
  get CLAIM_ANYONE_ENABLED() { return h.claimAnyone; },
}));
vi.mock('@/modules/teacher-claim/claimSignupFlag', () => ({ TEACHER_CLAIM_SIGNUP_ENABLED: false }));
vi.mock('@/lib/myPersona', () => ({ fetchMyPersonaId: async () => 'p1' }));
vi.mock('@/lib/accountDeletion', () => ({ signInDeletionTarget: async () => null }));
vi.mock('@/lib/claimMyOrganisers', async (orig) => ({
  ...(await orig<typeof import('@/lib/claimMyOrganisers')>()),
  claimOrganisersAtSignIn: async () => [],
}));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/lib/featureFlags', () => ({ flags: { organiserSelfServe: true } }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));

import AuthCallback from '../AuthCallback';
import { AUTH_PENDING_RETURN_TO_KEY } from '@/lib/authRouting';

const CLAIM = '/claim/teacher-link/tok1';

function Landed() {
  const l = useLocation();
  return <div data-testid="landed">{l.pathname}</div>;
}
const mount = (entry: string) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="*" element={<Landed />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
const landedAt = async (path: string) => {
  const landed = await screen.findByTestId('landed');
  await waitFor(() => expect(landed.textContent).toBe(path));
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  h.claimAnyone = true;
  h.arm.mockReset();
});
afterEach(cleanup);

describe('finish-profile hop on a first sign-in from a claim link', () => {
  it.each([
    ['signin', 'signin'],
    ['signup', 'signup'],
    ['emailed link (no mode)', null],
  ])('claim returnTo in the URL (%s): not armed, lands on the claim page', async (_label, mode) => {
    mount(`/auth/callback?${mode ? `mode=${mode}&` : ''}returnTo=${encodeURIComponent(CLAIM)}`);
    await landedAt(CLAIM);
    expect(h.arm).not.toHaveBeenCalled();
  });

  it('claim returnTo only in storage: not armed', async () => {
    localStorage.setItem(AUTH_PENDING_RETURN_TO_KEY, CLAIM);
    mount('/auth/callback?mode=signin');
    await landedAt(CLAIM);
    expect(h.arm).not.toHaveBeenCalled();
  });

  it('non-claim returnTo: armed as today', async () => {
    mount(`/auth/callback?mode=signin&returnTo=${encodeURIComponent('/event/e1')}`);
    await landedAt('/event/e1');
    expect(h.arm).toHaveBeenCalledTimes(1);
  });

  it('switch off: a claim returnTo still arms, as today', async () => {
    h.claimAnyone = false;
    mount(`/auth/callback?mode=signin&returnTo=${encodeURIComponent(CLAIM)}`);
    await landedAt(CLAIM);
    expect(h.arm).toHaveBeenCalledTimes(1);
  });
});
