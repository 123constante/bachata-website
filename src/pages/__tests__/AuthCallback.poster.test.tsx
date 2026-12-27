// @vitest-environment jsdom
/**
 * Sign-up poster S3: at /auth/callback, a FIRST sign-in with an unfinished dancer profile goes to the
 * questions (/app/welcome) carrying the destination today's rules chose. Flag OFF = today's landing.
 * Paths are literals on purpose: the test must not share the code's constants.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({
  poster: true,
  completion: 'incomplete' as 'incomplete' | 'complete' | 'throw' | 'hang',
  restore: null as string | null,
  arm: false,
  hint: false,
  terms: vi.fn(),
}));
const getSession = vi.hoisted(() => vi.fn());
const maybeSingle = vi.hoisted(() => vi.fn());
const rpcLoose = vi.hoisted(() => vi.fn());
const NEW_ACCOUNT = { email_confirmed_at: '2026-12-16T09:00:00Z', last_sign_in_at: '2026-12-16T09:00:05Z' };
const OLD_ACCOUNT = { email_confirmed_at: '2026-01-01T09:00:00Z', last_sign_in_at: '2026-12-16T09:00:05Z' };
const user = vi.hoisted(() => ({ id: 'u1', user_metadata: {} as Record<string, unknown>, email_confirmed_at: '', last_sign_in_at: '' }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: vi.fn(async () => ({ data: { organisers: [] }, error: null })),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
    auth: { getSession, onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) },
  },
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose }));
vi.mock('@/lib/claimMyDancerProfile', () => ({
  claimAtSignIn: async () => ({ status: 'no_match', profileId: null }),
  shouldArmFinishHop: () => h.arm,
}));
vi.mock('@/lib/claimMyOrganisers', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/claimMyOrganisers')>()),
  claimOrganisersAtSignIn: async () => [],
}));
vi.mock('@/lib/myPersona', () => ({ fetchMyPersonaId: async () => 'p1' }));
vi.mock('@/lib/accountDeletion', () => ({ signInDeletionTarget: async () => h.restore }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/lib/termsConsent', () => ({ acceptTerms: h.terms }));
vi.mock('@/hooks/useProfileCompletion', () => ({
  fetchProfileCompletion: async () => {
    if (h.completion === 'throw') throw new Error('boom');
    if (h.completion === 'hang') return new Promise(() => {});
    return { status: h.completion, missing: [], profileId: 'p1' };
  },
}));
vi.mock('@/lib/featureFlags', () => ({ flags: { organiserSelfServe: true, get dancerSignupPoster() { return h.poster; }, signinDoors: false, get signinHint() { return h.hint; } } }));
vi.mock('@/modules/teacher-claim/claimSignupFlag', () => ({ TEACHER_CLAIM_SIGNUP_ENABLED: false }));
vi.mock('@/modules/teacher-claim/claimAnyoneFlag', () => ({ CLAIM_ANYONE_ENABLED: false }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));

import AuthCallback from '../AuthCallback';
import { isPostLoginPromptArmed } from '@/lib/auth-otp-routing';
import { eventExit } from '@/lib/authRouting';
import { ticketEmailRedirect } from '@/modules/tickets/pickerModel';

const COMPLETE_ROW = { id: 'p1', first_name: 'Ana', based_city_id: 'c1', dance_role: 'Follower' };

function Landed() {
  const l = useLocation();
  return <div data-testid="landed">{l.pathname + l.search}</div>;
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
const landed = async () => (await waitFor(() => screen.getByTestId('landed'))).textContent;

beforeEach(() => {
  h.poster = true; h.completion = 'incomplete'; h.restore = null; h.arm = false; h.hint = false; h.terms.mockReset().mockResolvedValue(true);
  Object.assign(user, NEW_ACCOUNT, { user_metadata: {} });
  localStorage.clear(); sessionStorage.clear();
  getSession.mockResolvedValue({ data: { session: { user } } });
  maybeSingle.mockResolvedValue({ data: COMPLETE_ROW, error: null });
  rpcLoose.mockResolvedValue({ data: { roles: [], declined: [], changed: true }, error: null });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('AuthCallback, sign-up poster S3', () => {
  it('first sign-in, unfinished: the questions carry returnTo', async () => {
    mount('/auth/callback?returnTo=%2Fevent%2Fe1');
    expect(await landed()).toBe('/app/welcome?returnTo=%2Fevent%2Fe1');
  });
  it('first sign-in, unfinished, no returnTo: the questions carry today\'s landing', async () => {
    mount('/auth/callback');
    expect(await landed()).toMatch(/^\/app\/welcome\?returnTo=%2Faccount%2Fcontinue/);
  });
  it('a stashed path rides along', async () => {
    localStorage.setItem('auth_pending_return_to', '/event/e9');
    mount('/auth/callback');
    expect(await landed()).toBe('/app/welcome?returnTo=%2Fevent%2Fe9');
  });
  it('hop really armed: the questions keep the destination and no armed hop remains', async () => {
    h.arm = true;
    mount('/auth/callback?returnTo=%2Fevent%2Fe1');
    expect(await landed()).toBe('/app/welcome?returnTo=%2Fevent%2Fe1');
    expect(isPostLoginPromptArmed()).toBe(false);
  });
  it('hop really armed, no returnTo: no armed hop remains', async () => {
    h.arm = true;
    mount('/auth/callback');
    expect(await landed()).toMatch(/^\/app\/welcome\?returnTo=%2Faccount%2Fcontinue/);
    expect(isPostLoginPromptArmed()).toBe(false);
  });
  it('flag OFF, hop armed: the hop stays armed (today)', async () => {
    h.poster = false; h.arm = true;
    mount('/auth/callback?returnTo=%2Fevent%2Fe1');
    expect(await landed()).toBe('/event/e1');
    expect(isPostLoginPromptArmed()).toBe(true);
  });
  it('not the first sign-in: today\'s landing, no questions', async () => {
    Object.assign(user, OLD_ACCOUNT);
    mount('/auth/callback?returnTo=%2Fevent%2Fe1');
    expect(await landed()).toBe('/event/e1');
  });
  it('profile complete: today\'s landing', async () => {
    h.completion = 'complete';
    mount('/auth/callback?returnTo=%2Fevent%2Fe1');
    expect(await landed()).toBe('/event/e1');
  });
  it('completeness read throws: today\'s landing, sign-in not blocked', async () => {
    h.completion = 'throw';
    mount('/auth/callback?returnTo=%2Fevent%2Fe1');
    expect(await landed()).toBe('/event/e1');
  });
  it('completeness read times out: today\'s landing', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    h.completion = 'hang';
    mount('/auth/callback?returnTo=%2Fevent%2Fe1');
    await vi.advanceTimersByTimeAsync(4100);
    expect(await landed()).toBe('/event/e1');
  });
  it('hostile or external returnTo is sanitised as today, never carried', async () => {
    mount('/auth/callback?returnTo=https%3A%2F%2Fevil.example%2Fx');
    const where = (await landed()) ?? '';
    expect(where).toMatch(/^\/app\/welcome\?returnTo=%2Faccount%2Fcontinue/);
    expect(where).not.toContain('evil');
    expect(where).not.toContain('https');
  });
  it('account restore still comes first', async () => {
    h.restore = '/account/restore';
    mount('/auth/callback?returnTo=%2Fevent%2Fe1');
    expect(await landed()).toBe('/account/restore');
  });
  it('no role intent recorded, pending ticks kept', async () => {
    localStorage.setItem('pending_role_intent', 'teacher');
    mount('/auth/callback?mode=signup');
    await landed();
    expect(rpcLoose).not.toHaveBeenCalledWith('set_my_role_intent_v1', expect.anything());
    expect(localStorage.getItem('pending_role_intent')).toBe('teacher');
  });
  it('opened twice: lands once', async () => {
    const first = mount('/auth/callback?returnTo=%2Fevent%2Fe1');
    expect(await landed()).toBe('/app/welcome?returnTo=%2Fevent%2Fe1');
    first.unmount();
    const second = mount('/auth/callback?returnTo=%2Fevent%2Fe1');
    expect(await landed()).toBe('/app/welcome?returnTo=%2Fevent%2Fe1');
    expect(second.container.querySelectorAll('[data-testid="landed"]').length).toBe(1);
  });
  it('signed out mid-way: no session, nothing lands before the sign-in bounce', async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    mount('/auth/callback');
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByTestId('landed')).toBeNull();
  });
  it('incomplete old account with returnTo: today\'s landing', async () => {
    Object.assign(user, OLD_ACCOUNT);
    mount('/auth/callback?returnTo=%2Fevent%2Fe1');
    expect(await landed()).toBe('/event/e1');
  });
  it('flag OFF: first sign-in unfinished lands exactly as today', async () => {
    h.poster = false;
    mount('/auth/callback?returnTo=%2Fevent%2Fe1');
    expect(await landed()).toBe('/event/e1');
  });
  it('flag OFF, no returnTo: lands on today\'s landing, not the questions', async () => {
    h.poster = false;
    mount('/auth/callback');
    expect(await landed()).toMatch(/^\/account\/continue/);
  });
  it('flag OFF, role intent: ticks are consumed as today', async () => {
    h.poster = false;
    localStorage.setItem('pending_role_intent', 'teacher');
    mount('/auth/callback?mode=signup');
    await landed();
    expect(localStorage.getItem('pending_role_intent')).toBeNull();
  });
});

import { oldDancerHomeRedirect } from '@/lib/accountRouting';
describe('/finish-profile, sign-up poster S3', () => {
  const base = { view: 'finish' as const, allowed: true, legacyParams: false, organiserCount: 2, openRequestCount: 0, profile: 'incomplete' as const };
  it('flag ON: incomplete goes to the questions with returnTo carried, even for an organiser', () => {
    expect(oldDancerHomeRedirect({ ...base, returnTo: '/event/e1', poster: true })).toBe('/app/welcome?returnTo=%2Fevent%2Fe1');
    expect(oldDancerHomeRedirect({ ...base, poster: true })).toBe('/app/welcome');
  });
  it('flag OFF: an organiser with no returnTo stays (today)', () => {
    expect(oldDancerHomeRedirect({ ...base, poster: false })).toBeNull();
  });
  it('signed out (profile signed_out): stays, the sign-in bounce is today\'s', () => {
    expect(oldDancerHomeRedirect({ ...base, profile: 'signed_out', poster: true })).toBeNull();
  });
});

describe('AuthCallback, the link in a ticket buyer\u2019s email (B46)', () => {
  const link = (origin: string, night: string | null = 'n1') => { const u = new URL(ticketEmailRedirect(origin, '/event/e1', '?ref=x', night)); return { origin: u.origin, entry: u.pathname + u.search }; };
  const TICKETS = '/event/e1?ref=x&occurrenceId=n1&tickets=signed-in';
  // A brand-new account with an empty profile is the one the questions and the finish-profile hop go after.
  it.each([[true, 'complete row', COMPLETE_ROW], [true, 'empty row', { id: 'p1', first_name: null, based_city_id: null, dance_role: null }], [false, 'complete row', COMPLETE_ROW], [false, 'empty row', { id: 'p1', first_name: null, based_city_id: null, dance_role: null }]])(
    'poster %s, %s: the tickets, no questions, the terms recorded once', async (poster, _n, row) => {
      h.poster = poster; h.arm = true; maybeSingle.mockResolvedValue({ data: row, error: null });
      const { origin, entry } = link('https://www.bachatacalendar.co.uk');
      expect(origin).toBe('https://www.bachatacalendar.co.uk');
      mount(entry);
      expect(await landed()).toBe(TICKETS);
      expect(h.terms).toHaveBeenCalledTimes(1); expect(isPostLoginPromptArmed()).toBe(false);
    });
  it('a mark or role left by another sign-up in this browser changes neither', async () => {
    sessionStorage.setItem('terms_recorded_this_signup', '1'); localStorage.setItem('pending_profile_role', 'organiser');
    mount(link('https://www.bachatacalendar.co.uk').entry);
    expect(await landed()).toBe(TICKETS); expect(h.terms).toHaveBeenCalledTimes(1);
  });
  it('a refused record still lands on the tickets', async () => { h.terms.mockResolvedValue(false); mount(link('https://www.bachatacalendar.co.uk').entry); expect(await landed()).toBe(TICKETS); });
  it.each([true, false])('an event\u2019s own address: signs in on www, saves the terms, then leaves for that address (signinHint %s)', async (hint) => {
    h.hint = hint; let saved: (v: boolean) => void = () => undefined;
    h.terms.mockImplementation(() => new Promise((r) => { saved = r; }));
    const assign = vi.spyOn(eventExit, 'assign').mockImplementation(() => {});
    try {
      const { origin, entry } = link('https://salsanight.bachatacalendar.co.uk');
      expect(origin).toBe('https://www.bachatacalendar.co.uk');
      mount(entry);
      await waitFor(() => expect(h.terms).toHaveBeenCalledTimes(1));
      await new Promise((r) => setTimeout(r, 50)); expect(assign).not.toHaveBeenCalled();
      saved(true);
      await waitFor(() => expect(assign.mock.calls).toEqual([[`https://salsanight.bachatacalendar.co.uk${TICKETS}`]]));
    } finally { assign.mockRestore(); }
  });
});
