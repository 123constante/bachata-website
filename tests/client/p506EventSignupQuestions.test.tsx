// @vitest-environment jsdom
/**
 * P506: a dancer sign-up started on an event page answers the profile questions
 * (/app/welcome?returnTo=<bridge>), then the end button goes to /event-return, which leaves
 * for the SAME event URL. Switch (eventSignupQuestions + dancerSignupPoster + signinHint) off:
 * today's behaviour. All MOCKED.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { installJsdomPolyfills } from './jsdomPolyfills';

const getSession = vi.hoisted(() => vi.fn());
const flagState = vi.hoisted(() => ({ signinHint: true, dancerSignupPoster: true, eventSignupQuestions: true }));
const completion = vi.hoisted(() => ({ v: { status: 'complete' } as unknown }));
const profile = vi.hoisted(() => ({ row: {} as Record<string, unknown> }));
const claim = vi.hoisted(() => ({ status: 'no_match' }));
const area = vi.hoisted(() => ({ v: { status: 'ready', allowed: false } as { status: string; allowed?: boolean } }));
const user = vi.hoisted(() => ({
  id: 'u1',
  user_metadata: {} as Record<string, unknown>,
  email_confirmed_at: '2026-12-22T10:00:00Z' as string | null,
  last_sign_in_at: null as string | null,
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: vi.fn(async () => ({ data: { organisers: [] }, error: null })),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: profile.row, error: null }) }) }) }),
    auth: { getSession, onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) },
  },
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: vi.fn(async () => ({ data: null, error: null })) }));
vi.mock('@/lib/featureFlags', () => ({
  flags: {
    get signinHint() { return flagState.signinHint; },
    get dancerSignupPoster() { return flagState.dancerSignupPoster; },
    get eventSignupQuestions() { return flagState.eventSignupQuestions; },
    organiserSelfServe: true,
    organiserP3: false,
  },
}));
vi.mock('@/hooks/useProfileCompletion', () => ({ fetchProfileCompletion: async () => completion.v }));
vi.mock('@/lib/termsConsent', async (orig) => ({
  ...(await orig<typeof import('@/lib/termsConsent')>()),
  acceptTerms: vi.fn(async () => true),
  hasAcceptedTerms: async () => true,
}));
vi.mock('@/lib/analytics', () => ({ trackAnalyticsEvent: vi.fn() }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/lib/claimMyDancerProfile', () => ({ claimAtSignIn: async () => ({ status: claim.status, profileId: null }), shouldArmFinishHop: () => true }));
vi.mock('@/lib/claimMyOrganisers', async (orig) => ({ ...(await orig<typeof import('@/lib/claimMyOrganisers')>()), claimOrganisersAtSignIn: async () => [] }));
vi.mock('@/lib/myPersona', () => ({ fetchMyPersonaId: async () => 'u1' }));
vi.mock('@/lib/accountDeletion', () => ({ signInDeletionTarget: async () => null }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn(), useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/modules/dancer-app/gate/useDancerArea', () => ({ useDancerArea: () => area.v }));

import AuthCallback from '@/pages/AuthCallback';
import EventReturn from '@/pages/EventReturn';
import { DancerAreaGate } from '@/modules/dancer-app/gate/DancerAreaGate';
import { eventExit, eventReturnBridgeHref, eventReturnFromBridge } from '@/lib/authRouting';
import { appWelcomeHref, onboardingEnd, onboardingEndLabel, onwardReturnTo } from '@/lib/accountRouting';
import { CATCHALL_CLIENT_PATHS } from '@/components/catchallClientPaths';
import { POST_LOGIN_PROMPT_KEY } from '@/lib/auth-otp-routing';

const LUX = 'https://bachataluxlounge.bachatacalendar.co.uk/?occurrenceId=369b2eea-fca3-4495-8d02-e46c46935f64';
const enc = encodeURIComponent;
const BRIDGE = `/event-return?to=${enc(LUX)}`;
const WELCOME = `/app/welcome?returnTo=${enc(BRIDGE)}`;

function Landed() {
  const l = useLocation();
  return <div data-testid="landed">{`${l.pathname}${l.search}`}</div>;
}

const renderAt = (url: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/event-return" element={<EventReturn />} />
          <Route path="/app/welcome" element={<DancerAreaGate><div data-testid="questions" /></DancerAreaGate>} />
          <Route path="*" element={<Landed />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const cb = (mode: string, rt = LUX) => `/auth/callback?mode=${mode}&returnTo=${enc(rt)}`;
const landed = async () => (await screen.findByTestId('landed')).textContent;

let assign: ReturnType<typeof vi.spyOn>;
let replace: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  installJsdomPolyfills();
  localStorage.clear();
  sessionStorage.clear();
  Object.assign(flagState, { signinHint: true, dancerSignupPoster: true, eventSignupQuestions: true });
  completion.v = { status: 'incomplete' };
  claim.status = 'no_match';
  area.v = { status: 'ready', allowed: true };
  profile.row = { id: 'u1', first_name: 'Ana', based_city_id: 'c1', dance_role: 'Follower' };
  user.user_metadata = {};
  user.last_sign_in_at = null;
  getSession.mockReset().mockResolvedValue({ data: { session: { user } } });
  assign = vi.spyOn(eventExit, 'assign').mockImplementation(() => {});
  replace = vi.spyOn(eventExit, 'replace').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

/** A /app/welcome landing renders the gated questions; read the URL off the router instead. */
const renderCallbackTo = (url: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="*" element={<Landed />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('new dancer from an event: lands on the questions carrying the bridge', () => {
  it.each([
    ['typed code', true],
    ['e-mailed link', false],
  ])('%s: /app/welcome?returnTo=<bridge>, no assign yet', async (_label, typed) => {
    if (typed) sessionStorage.setItem('terms_recorded_this_signup', '1');
    localStorage.setItem('auth_pending_return_to', '/stale');
    sessionStorage.setItem(POST_LOGIN_PROMPT_KEY, '1');
    renderCallbackTo(cb('signup'));
    expect(await landed()).toBe(WELCOME);
    expect(assign).not.toHaveBeenCalled();
    expect(localStorage.getItem('auth_pending_return_to')).toBeNull();
    expect(sessionStorage.getItem(POST_LOGIN_PROMPT_KEY)).toBeNull();
  });

  it.each(['signin', 'signup'])('EMPTY stub, mode=%s, first sign-in (the real poster account): the questions', async (mode) => {
    profile.row = { id: 'u1', first_name: null, based_city_id: null, dance_role: null };
    renderCallbackTo(cb(mode));
    expect(await landed()).toBe(WELCOME);
    expect(assign).not.toHaveBeenCalled();
  });

  it('EMPTY stub, organiser sign-up: not the bridge', async () => {
    profile.row = { id: 'u1', first_name: null, based_city_id: null, dance_role: null };
    localStorage.setItem('pending_profile_role', 'organiser');
    renderCallbackTo(cb('signup'));
    expect(await landed()).not.toContain('event-return');
    expect(assign).not.toHaveBeenCalled();
  });

  it('a complete profile is not asked: straight to the event', async () => {
    completion.v = { status: 'complete' };
    renderCallbackTo(cb('signin'));
    await waitFor(() => expect(assign).toHaveBeenCalledWith(LUX));
  });

  it('"Already listed?" (complete profile) Continue ends on the URL land chose: the event', async () => {
    completion.v = { status: 'complete' };
    user.user_metadata = { role_intent: ['dancer', 'teacher'] };
    localStorage.setItem('pending_role_intent', JSON.stringify(['dancer', 'teacher']));
    renderCallbackTo(cb('signup'));
    (await screen.findByRole('button', { name: 'Continue' })).click();
    await waitFor(() => expect(assign).toHaveBeenCalledWith(LUX));
    expect(assign).toHaveBeenCalledTimes(1);
  });
});

describe('unchanged journeys', () => {
  it('sign-IN of an existing account from an event: straight back to the event', async () => {
    user.last_sign_in_at = '2026-12-22T12:00:00Z';
    renderCallbackTo(cb('signin'));
    await waitFor(() => expect(assign).toHaveBeenCalledWith(LUX));
    expect(assign).toHaveBeenCalledTimes(1);
  });

  it('sign-in of an unfinished existing account: straight back to the event', async () => {
    user.last_sign_in_at = '2026-12-22T12:00:00Z';
    completion.v = { status: 'incomplete' };
    renderCallbackTo(cb('signin'));
    await waitFor(() => expect(assign).toHaveBeenCalledWith(LUX));
  });

  it('organiser sign-up from an event: today’s landing (no bridge)', async () => {
    localStorage.setItem('pending_profile_role', 'organiser');
    renderCallbackTo(cb('signup'));
    const where = await landed();
    expect(where).not.toContain('event-return');
    expect(assign).not.toHaveBeenCalled();
  });

  it('a sign-up on an existing account (not a first sign-in): today’s event return', async () => {
    user.last_sign_in_at = '2026-12-22T12:00:00Z';
    renderCallbackTo(cb('signup'));
    await waitFor(() => expect(assign).toHaveBeenCalledWith(LUX));
  });

  it('switch off: a new dancer sign-up leaves for the event at once (today)', async () => {
    flagState.eventSignupQuestions = false;
    renderCallbackTo(cb('signup'));
    await waitFor(() => expect(assign).toHaveBeenCalledWith(LUX));
  });

  it('dancerSignupPoster off: today’s leave for the event at once', async () => {
    flagState.dancerSignupPoster = false;
    renderCallbackTo(cb('signup'));
    await waitFor(() => expect(assign).toHaveBeenCalledWith(LUX));
  });

  it('signinHint off: no event return at all, no bridge (today)', async () => {
    flagState.signinHint = false;
    renderCallbackTo(cb('signup'));
    expect(await landed()).not.toContain('event-return');
    expect(assign).not.toHaveBeenCalled();
  });

  it('e-mailed link on another device lost returnTo: no bridge (today’s landing)', async () => {
    renderCallbackTo('/auth/callback?mode=signup');
    const where = await landed();
    expect(where).not.toContain('event-return');
    expect(assign).not.toHaveBeenCalled();
  });
});

describe('/event-return bridge page', () => {
  it('valid: assigns the SAME event URL (path and query)', async () => {
    renderAt(BRIDGE);
    await waitFor(() => expect(replace).toHaveBeenCalledWith(LUX));
    expect(replace).toHaveBeenCalledTimes(1);
    expect(assign).not.toHaveBeenCalled();
  });

  it.each([
    'https://evil.com/',
    'http://bachataluxlounge.bachatacalendar.co.uk/',
    'https://a@bachataluxlounge.bachatacalendar.co.uk/',
    'https://bachataluxlounge.bachatacalendar.co.uk:8443/',
    'https://www.bachatacalendar.co.uk/',
    'https://x.bachatacalendar.co.uk.evil.com/',
    '',
  ])('tampered to=%s: home, never assigned', async (bad) => {
    renderAt(`/event-return?to=${enc(bad)}`);
    expect(await landed()).toBe('/');
    expect(replace).not.toHaveBeenCalled();
  });

  it('missing to: home', async () => {
    renderAt('/event-return');
    expect(await landed()).toBe('/');
  });

  it('replace throws: home', async () => {
    replace.mockImplementation(() => { throw new Error('blocked'); });
    renderAt(BRIDGE);
    expect(await landed()).toBe('/');
  });

  it('switch off: home, never assigned', async () => {
    flagState.eventSignupQuestions = false;
    renderAt(BRIDGE);
    expect(await landed()).toBe('/');
    expect(replace).not.toHaveBeenCalled();
  });

  it('is a catchall client path (direct load is not a 404)', () => {
    expect(CATCHALL_CLIENT_PATHS).toContain('/event-return');
  });
});

describe('DancerAreaGate refusing /app/welcome', () => {
  it('switch on, bridge returnTo: goes to the bridge (then the event), not /account', async () => {
    area.v = { status: 'ready', allowed: false };
    renderAt(WELCOME);
    await waitFor(() => expect(replace).toHaveBeenCalledWith(LUX));
  });

  it('switch on, other returnTo: /account as today', async () => {
    area.v = { status: 'ready', allowed: false };
    renderAt(`/app/welcome?returnTo=${enc('/event/abc')}`);
    expect(await landed()).toBe('/account');
  });

  it('switch off, bridge returnTo: /account as today', async () => {
    flagState.eventSignupQuestions = false;
    area.v = { status: 'ready', allowed: false };
    renderAt(WELCOME);
    expect(await landed()).toBe('/account');
  });

  it('allowed: the questions render', async () => {
    renderAt(WELCOME);
    expect(await screen.findByTestId('questions')).toBeTruthy();
  });
});

describe('helpers: one builder, one recogniser', () => {
  it('round-trips the event URL', () => {
    expect(eventReturnBridgeHref(LUX)).toBe(BRIDGE);
    expect(eventReturnFromBridge(BRIDGE)).toBe(LUX);
    expect(eventReturnFromBridge('/Event-Return/?to=' + enc(LUX))).toBe(LUX);
  });

  it.each(['https://evil.com/', 'http://a.bachatacalendar.co.uk/', null])('builder refuses %s', (bad) => {
    expect(eventReturnBridgeHref(bad)).toBeNull();
  });

  it.each([
    '/event-return?to=' + enc('https://evil.com/'),
    '/event-returnx?to=' + enc(LUX),
    '//evil.com/event-return?to=' + enc(LUX),
    '/app/home',
  ])('recogniser refuses %s', (bad) => {
    expect(eventReturnFromBridge(bad)).toBeNull();
  });

  it('the bridge survives /app/welcome, the photo hand-off and a reload (it is the URL’s returnTo)', () => {
    expect(appWelcomeHref(BRIDGE)).toBe(WELCOME);
    expect(onwardReturnTo(BRIDGE)).toBe(BRIDGE);
    expect(onboardingEnd(new URLSearchParams(WELCOME.split('?')[1]).get('returnTo'))).toBe(BRIDGE);
    // An already wrapped href would lose it: why the callback never re-wraps.
    expect(appWelcomeHref(WELCOME)).toBe('/app/welcome');
  });

  it('end label: "Back to the event" on the bridge; switch off: today’s "Continue"', () => {
    expect(onboardingEndLabel(BRIDGE)).toBe('Back to the event');
    expect(onboardingEndLabel('/event/abc')).toBe('Continue');
    flagState.eventSignupQuestions = false;
    expect(onboardingEndLabel(BRIDGE)).toBe('Continue');
  });
});
