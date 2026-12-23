// @vitest-environment jsdom
/**
 * The organiser front door's emailed link: a new and a returning account both land on /add-events, with no dancer
 * questions first. Every other address lands exactly as before. Paths are literals on purpose.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({ door: false, poster: true, selfServe: true, row: null as null | Record<string, unknown> }));
const NEW_ACCOUNT = { email_confirmed_at: '2026-12-23T09:00:00Z', last_sign_in_at: '2026-12-23T09:00:05Z' };
const OLD_ACCOUNT = { email_confirmed_at: '2026-01-01T09:00:00Z', last_sign_in_at: '2026-12-23T09:00:05Z' };
const user = vi.hoisted(() => ({ id: 'u1', user_metadata: {} as Record<string, unknown>, email_confirmed_at: '', last_sign_in_at: '' }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: vi.fn(async () => ({ data: { organisers: [] }, error: null })),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: h.row, error: null }) }) }) }),
    auth: { getSession: async () => ({ data: { session: { user } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) },
  },
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: async () => ({ data: { roles: [], declined: [], changed: true }, error: null }) }));
vi.mock('@/lib/claimMyDancerProfile', () => ({
  claimAtSignIn: async () => ({ status: 'no_match', profileId: null }),
  shouldArmFinishHop: (i: { firstSignIn: boolean }) => i.firstSignIn,
}));
vi.mock('@/lib/claimMyOrganisers', async (orig) => ({ ...(await orig<typeof import('@/lib/claimMyOrganisers')>()), claimOrganisersAtSignIn: async () => [] }));
vi.mock('@/lib/myPersona', () => ({ fetchMyPersonaId: async () => 'p1' }));
vi.mock('@/lib/termsConsent', () => ({ acceptTerms: async () => true }));
vi.mock('@/lib/accountDeletion', () => ({ signInDeletionTarget: async () => null }));
vi.mock('@/hooks/useProfileCompletion', async (orig) => ({
  ...(await orig<typeof import('@/hooks/useProfileCompletion')>()),
  fetchProfileCompletion: async () => ({ status: 'incomplete', missing: [], profileId: 'p1' }),
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }), toast: vi.fn() }));
vi.mock('@/components/PageLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: { ...m.flags, get dancerSignupPoster() { return h.poster; }, get organiserSelfServe() { return h.selfServe; }, get organiserDoor() { return h.door; }, signinHint: true } };
});

import AuthCallback from '../AuthCallback';
import { isPostLoginPromptArmed } from '@/lib/profileCompletion';
import { isTaskReturnTo, shouldHonorReturnTo } from '@/lib/auth-otp-routing';
import { isDancerGatedTarget, isOrganiserDoorReturnTo } from '@/lib/accountRouting';

function Landed() { const l = useLocation(); return <div data-testid="landed">{l.pathname + l.search}</div>; }
const land = async (entry: string) => {
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[entry]}><Routes><Route path="/auth/callback" element={<AuthCallback />} /><Route path="*" element={<Landed />} /></Routes></MemoryRouter></QueryClientProvider>);
  return (await waitFor(() => screen.getByTestId('landed'))).textContent;
};
const DOOR = '/auth/callback?returnTo=%2Fadd-events';
const DANCER = { id: 'p1', first_name: 'Ana', based_city_id: 'c1', dance_role: 'Follower' };

beforeEach(() => {
  h.door = false; h.poster = true; h.selfServe = true; h.row = null;
  Object.assign(user, NEW_ACCOUNT, { user_metadata: { role_intent: ['organiser'], user_type: 'organiser' } });
  localStorage.clear(); sessionStorage.clear();
});
afterEach(cleanup);

describe('the emailed link comes back to the front door', () => {
  it.each([[true, null], [false, null], [true, DANCER], [false, DANCER]])('a new account (poster %s, dancer row %j): the door, no hop armed', async (poster, row) => {
    h.poster = poster as boolean; h.row = row as typeof h.row;
    expect(await land(DOOR)).toBe('/add-events');
    expect(isPostLoginPromptArmed()).toBe(false);
  });
  it.each([true, false])('a returning account with a role left from an old sign-up (self-serve %s): the door', async (on) => {
    h.selfServe = on; h.row = DANCER;
    Object.assign(user, OLD_ACCOUNT);
    localStorage.setItem('pending_profile_role', 'organiser');
    expect(await land(DOOR)).toBe('/add-events');
  });
  it('a stashed door address counts too', async () => {
    localStorage.setItem('auth_pending_return_to', '/add-events');
    expect(await land('/auth/callback')).toBe('/add-events');
    expect(isPostLoginPromptArmed()).toBe(false);
  });
});

describe('a sent page link and a page to claim', () => {
  const LINK = `/claim/${'a'.repeat(64)}`;
  const CARD = '/organisers/ritmo?claim=1';
  it.each([[LINK, true], [LINK, false], [CARD, true], [CARD, false]])('switch on, %s, a new account (poster %s): back to it, no questions, no hop armed', async (to, poster) => {
    h.door = true; h.poster = poster;
    expect(await land(`/auth/callback?returnTo=${encodeURIComponent(to)}`)).toBe(to);
    expect(isPostLoginPromptArmed()).toBe(false);
  });
  it('switch on: self-serve off does not lose them; ?claim=1 needs no dancer profile', async () => {
    h.door = true; h.selfServe = false;
    expect(await land(`/auth/callback?returnTo=${encodeURIComponent(LINK)}`)).toBe(LINK);
    expect(isDancerGatedTarget(CARD)).toBe(false);
    expect(isDancerGatedTarget('/account/o')).toBe(true);
  });
  it.each([LINK, CARD])('switch off, %s: the questions first, as before', async (to) => {
    expect(await land(`/auth/callback?returnTo=${encodeURIComponent(to)}`)).toBe(`/app/welcome?returnTo=${encodeURIComponent(to)}`);
    expect(isDancerGatedTarget(CARD)).toBe(true);
  });
});

describe('an organiser sign-up', () => {
  const LAUNCH = '/auth/callback?mode=signup&returnTo=%2Faccount%2Fo';
  it.each([[true, null], [false, null], [true, DANCER]])('switch on (poster %s, dancer row %j): the door, no dancer questions, no hop armed', async (poster, row) => {
    h.door = true; h.poster = poster as boolean; h.row = row as typeof h.row;
    expect(await land('/auth/callback?mode=signup')).toBe('/add-events');
    expect(isPostLoginPromptArmed()).toBe(false);
  });
  it('switch on, the choice only in this browser: the door', async () => {
    h.door = true; user.user_metadata = {};
    localStorage.setItem('pending_profile_role', 'organiser');
    expect(await land('/auth/callback?mode=signup')).toBe('/add-events');
    expect(isPostLoginPromptArmed()).toBe(false);
  });
  it.each([[true, '/account/continue'], [false, '/']])('a returning organiser account with no dancer details (switch %s)', async (door, to) => {
    h.door = door as boolean; Object.assign(user, OLD_ACCOUNT);
    expect(await land('/auth/callback?mode=signin')).toBe(to);
  });
  it('switch on, the launch link: straight to the organiser home, which hands on to the door', async () => {
    h.door = true;
    expect(await land(LAUNCH)).toBe('/account/o');
    expect(isPostLoginPromptArmed()).toBe(false);
  });
  it.each([null, DANCER])('switch on, signing up from a plain page (dancer row %j): the door, not that page', async (row) => {
    h.door = true; h.row = row as typeof h.row;
    expect(await land('/auth/callback?mode=signup&returnTo=%2Fparties')).toBe('/add-events');
  });
  it.each([true, false])('a first sign-in back to a plain page (switch %s): that page, with the finish-profile hop still armed', async (door) => {
    h.door = door; h.poster = false;
    expect(await land('/auth/callback?mode=signin&returnTo=%2Fparties')).toBe('/parties');
    expect(isPostLoginPromptArmed()).toBe(true);
  });
  it('switch on, an invite in hand: the questions first, as before', async () => {
    h.door = true;
    expect(await land('/auth/callback?mode=signup&returnTo=%2Finvite%2Fabc')).toBe('/app/welcome?returnTo=%2Finvite%2Fabc');
  });
  it('switch off: the questions first, as before', async () => {
    expect(await land(LAUNCH)).toBe('/app/welcome?returnTo=%2Faccount%2Fo');
    cleanup();
    expect(await land('/auth/callback?mode=signup')).toMatch(/^\/app\/welcome\?returnTo=/);
  });
});

describe('every other address lands as before', () => {
  it.each(['/event/e1', '/start-organiser', '/add-events-guide', '/add-events/more'])('%s: a new account still gets the questions first', async (to) => {
    user.user_metadata = {};
    expect(await land(`/auth/callback?returnTo=${encodeURIComponent(to)}`)).toBe(`/app/welcome?returnTo=${encodeURIComponent(to)}`);
  });
  it('a returning account with a role left from an old sign-up still loses a plain page', async () => {
    h.row = DANCER;
    Object.assign(user, OLD_ACCOUNT);
    localStorage.setItem('pending_profile_role', 'organiser');
    expect(await land('/auth/callback?returnTo=%2Fparties')).not.toBe('/parties');
  });
  it('questions off: the finish-profile hop is still armed', async () => {
    h.poster = false;
    expect(await land('/auth/callback?returnTo=%2Fevent%2Fe1')).toBe('/event/e1');
    expect(isPostLoginPromptArmed()).toBe(true);
  });
  it('only the door address was added to the task paths', () => {
    for (const p of ['/add-events', '/add-events/', '/add-events?x=1#y']) expect([isOrganiserDoorReturnTo(p), isTaskReturnTo(p)]).toEqual([true, true]);
    for (const p of ['/start-organiser', '/parties', '/event/e1', '/organisers', '/add-events-guide', '/add-events/more', '/']) {
      expect([isOrganiserDoorReturnTo(p), isTaskReturnTo(p)]).toEqual([false, false]);
      expect(shouldHonorReturnTo({ returnTo: p, isSignupFlow: true, organiserSelfServe: true, organiserSignup: true })).toBe(false);
      expect(shouldHonorReturnTo({ returnTo: p, isSignupFlow: true, organiserSelfServe: false })).toBe(false);
    }
  });
});
