// @vitest-environment jsdom
/**
 * signin-hint PR3: a FRESH sign-in (typed code or e-mailed link) started on an event
 * subdomain returns to that event. /auth carries the event URL as returnTo into both the
 * emailRedirectTo and the code route's /auth/callback hop; /auth/callback leaves for it by
 * window.location.assign (never navigate), by the same shouldHonorReturnTo rule, and keeps
 * it on the "link expired, try again" bounce. Flag off: today's behaviour. All MOCKED.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { installJsdomPolyfills } from './jsdomPolyfills';

const signInWithOtp = vi.hoisted(() => vi.fn());
const verifyOtp = vi.hoisted(() => vi.fn());
const getSession = vi.hoisted(() => vi.fn());
const flagState = vi.hoisted(() => ({ signinHint: true, organiserSelfServe: true }));
const user = vi.hoisted(() => ({
  id: 'u1',
  user_metadata: {} as Record<string, unknown>,
  email_confirmed_at: '2026-09-01T10:00:00Z',
  last_sign_in_at: '2026-11-14T10:00:00Z',
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: vi.fn(async () => ({ data: { organisers: [] }, error: null })),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'u1', first_name: 'Ana', based_city_id: 'c1', dance_role: 'Follower' }, error: null }) }) }) }),
    auth: { signInWithOtp, verifyOtp, getSession, onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) },
  },
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: vi.fn(async () => ({ data: null, error: null })) }));
vi.mock('@/lib/featureFlags', () => ({
  flags: {
    get signinHint() { return flagState.signinHint; },
    get organiserSelfServe() { return flagState.organiserSelfServe; },
    organiserP3: false,
  },
}));
vi.mock('@/hooks/useAuth', async (orig) => ({ ...(await orig<typeof import('@/hooks/useAuth')>()), useAuth: () => ({ user: null, isLoading: false }) }));
vi.mock('@/lib/auth-intent', async (orig) => ({
  ...(await orig<typeof import('@/lib/auth-intent')>()),
  checkAccountExistsByEmail: vi.fn(async () => 'existing'),
}));
vi.mock('@/lib/termsConsent', async (orig) => ({
  ...(await orig<typeof import('@/lib/termsConsent')>()),
  acceptTerms: async () => true,
  hasAcceptedTerms: async () => true,
}));
vi.mock('@/lib/analytics', () => ({ trackAnalyticsEvent: vi.fn() }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/lib/claimMyDancerProfile', () => ({ claimAtSignIn: async () => ({ status: 'no_match', profileId: null }), shouldArmFinishHop: () => false }));
vi.mock('@/lib/claimMyOrganisers', async (orig) => ({ ...(await orig<typeof import('@/lib/claimMyOrganisers')>()), claimOrganisersAtSignIn: async () => [] }));
vi.mock('@/lib/myPersona', () => ({ fetchMyPersonaId: async () => 'u1' }));
vi.mock('@/lib/accountDeletion', () => ({ signInDeletionTarget: async () => null }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn(), useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/ui/city-picker', () => ({ CityPicker: () => <div /> }));

import Auth from '@/pages/Auth';
import AuthCallback from '@/pages/AuthCallback';
import { eventExit } from '@/lib/authRouting';
import { shouldHonorReturnTo } from '@/lib/auth-otp-routing';

const LUX = 'https://bachataluxlounge.bachatacalendar.co.uk/?occurrenceId=369b2eea-fca3-4495-8d02-e46c46935f64';
const enc = encodeURIComponent;

function Landed() {
  const l = useLocation();
  return <div data-testid="landed">{`${l.pathname}${l.search}`}</div>;
}

const renderAt = (url: string, authEl: ReactNode = <Auth />) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/auth" element={authEl} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="*" element={<Landed />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const sendCode = async (authUrl: string) => {
  const u = userEvent.setup();
  renderAt(authUrl);
  await u.type(await screen.findByLabelText('Email'), 'ana@example.com');
  await u.click(screen.getByRole('button', { name: /email me a sign-in link/i }));
  await screen.findByText('Check your email');
  return { u, redirect: new URL(signInWithOtp.mock.calls[0][0].options.emailRedirectTo as string) };
};

let assign: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  installJsdomPolyfills();
  document.elementFromPoint = () => null;
  localStorage.clear();
  sessionStorage.clear();
  flagState.signinHint = true;
  flagState.organiserSelfServe = true;
  user.user_metadata = {};
  signInWithOtp.mockReset().mockResolvedValue({ error: null });
  verifyOtp.mockReset().mockResolvedValue({ error: null });
  getSession.mockReset().mockResolvedValue({ data: { session: null } });
  assign = vi.spyOn(eventExit, 'assign').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('/auth carries the event return', () => {
  it('flag on: the e-mailed link carries it, encoded', async () => {
    const { redirect } = await sendCode(`/auth?mode=signin&returnTo=${enc(LUX)}`);
    expect(redirect.pathname).toBe('/auth/callback');
    expect(redirect.searchParams.get('returnTo')).toBe(LUX);
    expect(redirect.search).toContain(`returnTo=${enc(LUX)}`);
  });

  it('flag on: the typed-code hop lands on the event (assign, once)', async () => {
    getSession.mockResolvedValue({ data: { session: { user } } });
    // signedInUser stays null (useAuth mocked) so /auth's own already-signed-in exit never runs.
    const { u } = await sendCode(`/auth?mode=signin&returnTo=${enc(LUX)}`);
    await u.type(screen.getByLabelText('8-digit code'), '12345678');
    await waitFor(() => expect(assign).toHaveBeenCalledWith(LUX));
    expect(assign).toHaveBeenCalledTimes(1);
  });

  it('flag off: neither carries it', async () => {
    flagState.signinHint = false;
    getSession.mockResolvedValue({ data: { session: { user } } });
    const { u, redirect } = await sendCode(`/auth?mode=signin&returnTo=${enc(LUX)}`);
    expect(redirect.searchParams.has('returnTo')).toBe(false);
    await u.type(screen.getByLabelText('8-digit code'), '12345678');
    expect((await screen.findByTestId('landed')).textContent).toBe('/account/continue');
    expect(assign).not.toHaveBeenCalled();
  });

  it('an explicit relative returnTo is unchanged (and wins)', async () => {
    const { redirect } = await sendCode(`/auth?mode=signin&returnTo=${enc('/event/abc')}`);
    expect(redirect.searchParams.get('returnTo')).toBe('/event/abc');
  });
});

describe('/auth/callback with an event returnTo, signed in', () => {
  beforeEach(() => {
    getSession.mockResolvedValue({ data: { session: { user } } });
  });
  const cb = (rt: string, mode = 'signin') => `/auth/callback?mode=${mode}&returnTo=${enc(rt)}`;

  it('valid event URL: assign once with it, no in-app landing', async () => {
    renderAt(cb(LUX));
    await waitFor(() => expect(assign).toHaveBeenCalledWith(LUX));
    expect(assign).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('landed')).toBeNull();
  });

  it.each([
    'https://evil.com/',
    'https://x.bachatacalendar.co.uk.evil.com/',
    'javascript:alert(1)',
    'https://www.bachatacalendar.co.uk/',
    'http://bachataluxlounge.bachatacalendar.co.uk/',
    'https://BachataLuxLounge.bachatacalendar.co.uk/',
  ])('unsafe %s: today\u2019s landing', async (bad) => {
    renderAt(cb(bad));
    expect((await screen.findByTestId('landed')).textContent).toBe('/account/continue');
    expect(assign).not.toHaveBeenCalled();
  });

  it('flag off: today\u2019s landing', async () => {
    flagState.signinHint = false;
    renderAt(cb(LUX));
    expect((await screen.findByTestId('landed')).textContent).toBe('/account/continue');
    expect(assign).not.toHaveBeenCalled();
  });

  it('assign throws: navigate to /', async () => {
    assign.mockImplementation(() => { throw new Error('blocked'); });
    renderAt(cb(LUX));
    expect((await screen.findByTestId('landed')).textContent).toBe('/');
  });

  it('leaving for the event clears a stale pending return on this origin', async () => {
    localStorage.setItem('auth_pending_return_to', '/old/place');
    renderAt(cb(LUX));
    await waitFor(() => expect(assign).toHaveBeenCalledWith(LUX));
    expect(localStorage.getItem('auth_pending_return_to')).toBeNull();
  });

  it('"Already listed?" then Continue: leaves for the event, once', async () => {
    user.user_metadata = { role_intent: ['teacher'] };
    localStorage.setItem('pending_role_intent', JSON.stringify(['teacher']));
    renderAt(cb(LUX, 'signup'));
    const go = await screen.findByRole('button', { name: 'Continue' });
    expect(assign).not.toHaveBeenCalled();
    go.click();
    expect(assign).toHaveBeenCalledWith(LUX);
    expect(assign).toHaveBeenCalledTimes(1);
  });

  // [name, organiserSelfServe, sign-up roles]
  const SIGNUPS: [string, boolean, string[]][] = [
    ['dancer sign-up, self-serve on', true, ['dancer']],
    ['organiser sign-up, self-serve on', true, ['organiser']],
    ['dancer sign-up, self-serve off', false, ['dancer']],
  ];
  it.each(SIGNUPS)('sign-up: %s follows shouldHonorReturnTo', async (_n, selfServe, roles) => {
    flagState.organiserSelfServe = selfServe;
    user.user_metadata = { role_intent: roles };
    localStorage.setItem('pending_role_intent', JSON.stringify(roles));
    const honoured = shouldHonorReturnTo({ returnTo: LUX, isSignupFlow: true, organiserSelfServe: selfServe, organiserSignup: roles.includes('organiser') });
    renderAt(cb(LUX, 'signup'));
    if (honoured) {
      await waitFor(() => expect(assign).toHaveBeenCalledWith(LUX));
    } else {
      expect((await screen.findByTestId('landed')).textContent).not.toContain('bachatacalendar');
      expect(assign).not.toHaveBeenCalled();
    }
  });
});

describe('/auth/callback, link expired', () => {
  it('flag on: the retry URL keeps the event return', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderAt(`/auth/callback?mode=signin&code=x&returnTo=${enc(LUX)}`, <Landed />);
    await vi.advanceTimersByTimeAsync(9500);
    await waitFor(() => expect(screen.getByTestId('landed').textContent).toBe(`/auth?mode=signin&callbackError=expired&returnTo=${enc(LUX)}`));
    expect(assign).not.toHaveBeenCalled();
  });
});
