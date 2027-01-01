// @vitest-environment jsdom
/**
 * The email box on the card doors (docs/briefs/BRIEF-signin-doors-p2.md): every door x new / returning account x typed
 * code / emailed link, with the real box, hook and /auth/callback. No network: supabase is mocked.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installJsdomPolyfills } from './jsdomPolyfills';

type Account = { id: string; email: string; user_metadata: Record<string, unknown>; email_confirmed_at: string; last_sign_in_at: string };
const h = vi.hoisted(() => ({
  user: null as null | Record<string, unknown>, status: 'ready', listeners: new Set<() => void>(), version: 0,
  send: vi.fn(), verify: vi.fn(), rpc: vi.fn(),
  sw: { anyone: false },
  flags: { signinDoors: true, signinHint: true, dancerSignupPoster: false, organiserSelfServe: true, organiserDoor: true, severalEmails: false },
}));
const session = () => (h.user ? { user: h.user } : null);
const db = (fn: string, args?: unknown) => h.rpc(fn, args);
vi.mock('@/hooks/useAuth', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    useAuth: () => {
      useSyncExternalStore((fn) => { h.listeners.add(fn); return () => h.listeners.delete(fn); }, () => h.version);
      return { user: h.user, isLoading: h.status === 'resolving', authStatus: h.status };
    },
  };
});
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: (fn: string, args?: unknown) => db(fn, args),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'p1', first_name: null, based_city_id: null, dance_role: null }, error: null }) }) }) }),
    auth: {
      signInWithOtp: h.send, verifyOtp: h.verify,
      getSession: async () => ({ data: { session: session() } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
    },
  },
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (fn: string, args?: unknown) => db(fn, args) }));
vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));
vi.mock('@/modules/teacher-claim/claimAnyoneFlag', () => ({ get CLAIM_ANYONE_ENABLED() { return h.sw.anyone; } }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/lib/analytics', () => ({ trackAnalyticsEvent: vi.fn() }));
vi.mock('@/lib/termsConsent', async (orig) => ({ ...(await orig<object>()), acceptTerms: async () => true }));
vi.mock('@/lib/claimMyDancerProfile', () => ({ claimAtSignIn: async () => ({ status: 'no_match', profileId: null }), shouldArmFinishHop: () => false }));
vi.mock('@/lib/claimMyOrganisers', async (orig) => ({ ...(await orig<object>()), claimOrganisersAtSignIn: async () => [] }));
vi.mock('@/lib/myPersona', () => ({ fetchMyPersonaId: async () => 'p1' }));
vi.mock('@/lib/accountDeletion', () => ({ signInDeletionTarget: async () => null }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));

import AuthCallback from '@/pages/AuthCallback';
import ClassJoinPage from '@/modules/class-join/ClassJoinPage';
import TeacherClaimPage from '@/modules/class-join/TeacherClaimPage';
import TeacherLinkClaimPage from '@/modules/teacher-claim/TeacherLinkClaimPage';
import AmbassadorLinkPage from '@/modules/ambassador/link/AmbassadorLinkPage';
import DoorJoinPage from '@/modules/organiser/p3/door/join/DoorJoinPage';
import { readRaw } from '@/lib/codeStep';

const EMAIL = 'ada@example.com';
const SERIES = '11111111-1111-4111-8111-111111111111';
const account = (fresh: boolean, meta: Record<string, unknown> = {}): Account => ({
  id: 'u1', email: EMAIL, user_metadata: meta, last_sign_in_at: '2026-12-24T10:00:01Z',
  email_confirmed_at: fresh ? '2026-12-24T10:00:00Z' : '2025-01-01T00:00:00Z',
});
const signIn = (user: Account | null, status = 'ready') => act(() => { h.user = user; h.status = status; h.version += 1; h.listeners.forEach((fn) => fn()); });

type Door = {
  name: string; at: string; heading: string; says: RegExp; mode: string;
  /** What a new account signs up as (null: nothing stored, any older choice dropped). */
  roles: string[] | null;
  /** The door's own write, and the tap that runs it (null: it runs by itself once signed in). */
  write: string; tap: string | null; anyone?: boolean;
  /** Its one button comes before the email box: that tap is kept, and the write runs by itself once they are back signed in. */
  first?: true;
};
const DOORS: Door[] = [
  { name: 'class invite', at: '/join/class/tok', heading: 'Hi Ana', says: /You\u2019re teaching Bachata 1 at Friday Social/, mode: 'signup', roles: ['dancer'], write: 'redeem_class_invite_v1', tap: 'Show me on the class', first: true },
  { name: 'teacher claim', at: '/claim/teacher/tok', heading: 'Hi Ana', says: /This is your teacher profile on Bachata Calendar/, mode: 'signup', roles: ['dancer'], write: 'redeem_teacher_claim_link_v1', tap: 'Claim my profile', first: true },
  { name: 'teacher link', at: '/claim/teacher-link/tok', heading: 'Is this you?', says: /^Add your email\. We send you a code\. This link works once\.$/, mode: 'signup', roles: ['dancer', 'teacher'], write: 'redeem_teacher_admin_claim_link_v1', tap: 'This is me', first: true },
  { name: 'claim anyone', at: '/claim/teacher-link/tok', heading: 'Is this you?', says: /This link works once\.$/, mode: 'signup', roles: ['dancer', 'dj'], write: 'redeem_teacher_admin_claim_link_v1', tap: 'This is me', anyone: true, first: true },
  { name: 'ambassador link', at: '/join/a/KIKI', heading: 'Kiki invited you to London', says: /^Add your email, then join London\. You stay on this page\.$/, mode: 'signin', roles: ['dancer'], write: 'record_ambassador_link_join_v1', tap: 'Join London' },
  { name: 'door invite', at: `/door/join/${'a'.repeat(64)}`, heading: 'Door invite', says: /Add your email and you stay on this page\.$/, mode: 'signin', roles: null, write: 'ticket_door_seat_accept_v1', tap: null },
];
const [CLASS, CLAIM] = DOORS;
const DOOR = DOORS[5];
const AMBASSADOR = DOORS[4];

const ANSWERS: Record<string, unknown> = {
  peek_class_invite_v1: { valid: true, status: 'open', display_name: 'Ana Lopez', event_name: 'Friday Social', night_date: '2027-01-08', class_title: 'Bachata 1' },
  peek_teacher_claim_link_v1: { valid: true, status: 'open', display_name: 'Ana Lopez', event_name: 'Friday Social', night_date: '2027-01-08' },
  peek_teacher_admin_claim_link_v1: { valid: true, status: 'open', display_name: 'Ana Lopez', city: 'London', roles: ['djing'] },
  get_ambassador_link_public_v1: { status: 'ok', first_name: 'Kiki', city_name: 'London', city_slug: 'london', is_active: true },
  ensure_my_dancer_profile_v1: { id: 'p1' },
  redeem_class_invite_v1: { class_title: 'Bachata 1', event_name: 'Friday Social', first_date: '2027-01-08' },
  redeem_teacher_claim_link_v1: { status: 'linked', profile_id: 'p1' },
  redeem_teacher_admin_claim_link_v1: { status: 'redeemed', ok: true, roles: ['djing'] },
  record_ambassador_link_join_v1: { status: 'joined', city_slug: 'london', city_name: 'London' },
  ticket_door_seat_accept_v1: { result: 'ok', event_series_id: SERIES, expires_at: '2027-01-09T11:30:00Z' },
};
const calls = (fn: string) => h.rpc.mock.calls.filter((c) => c[0] === fn);

let go: ReturnType<typeof useNavigate>;
function Where() {
  const l = useLocation();
  const navigate = useNavigate();
  useEffect(() => { go = navigate; }, [navigate]);
  return <p data-testid="where">{`${useNavigationType()} ${l.pathname}${l.search}`}</p>;
}
const where = () => screen.getByTestId('where').textContent;
const open = (at: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[at]}>
      <Routes>
        <Route path="/join/class/:token" element={<ClassJoinPage />} />
        <Route path="/claim/teacher/:token" element={<TeacherClaimPage />} />
        <Route path="/claim/teacher-link/:token" element={<TeacherLinkClaimPage />} />
        <Route path="/join/a/:code" element={<AmbassadorLinkPage />} />
        <Route path="/door/join/:token" element={<DoorJoinPage />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="*" element={null} />
      </Routes>
      <Where />
    </MemoryRouter>
  </QueryClientProvider>,
);
const use = (d: Door) => { h.sw.anyone = d.anyone === true; };
const first = async (d: Door) => { if (d.first) fireEvent.click(await screen.findByRole('button', { name: d.tap! })); };
const fill = async () => fireEvent.change(await screen.findByLabelText('Your email'), { target: { value: EMAIL } });
const send = async (d: Door) => {
  await first(d);
  await fill();
  fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
  await screen.findByText('Check your email');
};
const type = (c: string) => fireEvent.change(screen.getByLabelText('Digit 1'), { target: { value: c } });
const stored = () => [localStorage.getItem('pending_profile_role'), localStorage.getItem('pending_role_intent')];
const link = () => { const u = new URL(h.send.mock.calls[0][0].options.emailRedirectTo); return `${u.pathname}${u.search}`; };
/** Back on the door, signed in: its own step still works, and its write runs once. */
const finishes = async (d: Door, tapped = d.first === true) => {
  if (d.tap && !tapped) {
    await waitFor(() => expect(where()).toBe(`REPLACE ${d.at}`));
    expect(calls(d.write)).toHaveLength(0);
    const button = await screen.findByRole('button', { name: d.tap });
    fireEvent.click(button);
    fireEvent.click(button);
  }
  await waitFor(() => expect(calls(d.write)).toHaveLength(1));
  if (!d.tap) await waitFor(() => expect(where()).toBe(`REPLACE /door/${SERIES}`));
  else if (tapped) expect(where()).toMatch(/^REPLACE \/(join|claim|account)\//);
  await act(async () => { await Promise.resolve(); });
  expect(calls(d.write)).toHaveLength(1);
};

beforeEach(() => {
  installJsdomPolyfills();
  vi.resetAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  h.user = null;
  h.status = 'ready';
  h.sw = { anyone: false };
  Object.assign(h.flags, { signinDoors: true, dancerSignupPoster: false });
  h.send.mockResolvedValue({ error: null });
  h.rpc.mockImplementation(async (fn: string) => ({ data: ANSWERS[fn] ?? null, error: null }));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe.each(DOORS)('$name', (d) => {
  beforeEach(() => use(d));

  it('signed out: its own information, then the one box, and no other way in', async () => {
    open(d.at);
    await screen.findByRole('heading', { name: d.heading });
    screen.getByText(d.says);
    expect(screen.queryByTestId('signin-panel') === null).toBe(d.first === true);
    await first(d);
    await screen.findByText('Enter your email');
    screen.getByText('Free, with no password. We email you a code.');
    screen.getByRole('button', { name: 'Send my code' });
    expect(document.body.textContent).not.toMatch(/sign in|already have an account|so we can match you/i);
    expect(document.querySelector('a[href^="/auth"]')).toBeNull();
    expect(calls(d.write)).toHaveLength(0);
  });

  it.each([['new', true], ['returning', false]] as const)('a %s account by the typed code: back on this link, its write runs once', async (_n, fresh) => {
    // The session arrives before the check settles, first as "resolving": the box must stay up through both.
    // Noted here and judged below: the hook catches whatever is thrown inside the check.
    const during: unknown[] = [];
    const look = () => during.push([Boolean(screen.queryByTestId('signin-panel')), calls(d.write).length]);
    h.verify.mockImplementation(async () => {
      await new Promise((r) => { setTimeout(r, 0); }); // out of the tap's own act(), or the page would not have re-rendered yet
      signIn(account(fresh, fresh ? {} : { user_type: 'organiser' }), 'resolving');
      look();
      signIn(account(fresh, fresh ? {} : { user_type: 'organiser' }));
      look();
      return { data: { user: h.user }, error: null };
    });
    localStorage.setItem('pending_profile_role', 'organiser');
    localStorage.setItem('pending_role_intent', '["organiser"]');
    open(d.at);
    await send(d);
    expect(h.send.mock.calls[0][0].options.shouldCreateUser).toBe(true);
    expect(h.send.mock.calls[0][0].options.data).toBeUndefined();
    expect(stored()).toEqual(d.roles ? ['dancer', JSON.stringify(d.roles)] : [null, null]);
    type('12345678');
    await finishes(d);
    expect(during).toEqual([[true, 0], [true, 0]]);
    expect(h.verify).toHaveBeenCalledTimes(1);
    // Only a new account records what it signed up as; a returning one keeps its roles.
    expect(calls('set_my_role_intent_v1').map((c) => c[1])).toEqual(fresh && d.mode === 'signup' ? [{ p_roles: d.roles }] : []);
  });

  it.each([['new', true, {}], ['returning organiser', false, { user_type: 'organiser' }]] as const)('a %s account by the emailed link in another browser: the same link', async (_n, fresh, meta) => {
    const view = open(d.at);
    await send(d);
    expect(link()).toBe(`/auth/callback?mode=${d.mode}&returnTo=${encodeURIComponent(d.at)}`);
    view.unmount();
    localStorage.clear();
    sessionStorage.clear();
    h.user = account(fresh, meta);
    open(link());
    await finishes(d, false); // another browser: no tap is kept there
    expect(calls('set_my_role_intent_v1')).toHaveLength(0);
  });

  it('a new account with the sign-up questions on answers them first, with this link as the way back', async () => {
    h.flags.dancerSignupPoster = true;
    h.rpc.mockImplementation(async (fn: string) => ({ data: fn === 'profile_completion_v1' || fn === 'my_profile_completion_v1' ? { complete: false, missing: ['first_name'] } : ANSWERS[fn] ?? null, error: null }));
    h.verify.mockImplementation(async () => { signIn(account(true)); return { data: { user: h.user }, error: null }; });
    open(d.at);
    await send(d);
    type('12345678');
    await waitFor(() => expect(where()).toMatch(/^REPLACE \/app\/welcome\?/));
    expect(new URL(`https://x${where()?.split(' ')[1]}`).searchParams.get('returnTo')).toBe(d.at);
    // The questions start from the same ticks as today's create button.
    expect(localStorage.getItem('pending_role_intent')).toBe(d.roles ? JSON.stringify(d.roles) : null);
    expect(calls(d.write)).toHaveLength(0);
  });

  it('a reload opens the code step again: nothing re-sent, no new history entry', async () => {
    const view = open(d.at);
    await send(d);
    view.unmount();
    open(d.at);
    await screen.findByText('Check your email');
    screen.getByText(EMAIL);
    expect(h.send).toHaveBeenCalledTimes(1);
    expect(where()).toBe(`POP ${d.at}`);
    // The link's own code is not kept with the step.
    expect(JSON.stringify(readRaw())).not.toMatch(/tok|KIKI|aaaa/);
  });

  it('a double tap sends one email', async () => {
    open(d.at);
    await first(d);
    await fill();
    const button = screen.getByRole('button', { name: 'Send my code' });
    fireEvent.click(button);
    fireEvent.click(button);
    await screen.findByText('Check your email');
    expect(h.send).toHaveBeenCalledTimes(1);
  });

  it('signed in: today\u2019s step, no box', async () => {
    h.user = account(false);
    open(d.at);
    if (d.tap) await screen.findByRole('button', { name: d.tap });
    else await waitFor(() => expect(calls(d.write)).toHaveLength(1));
    expect(screen.queryByTestId('signin-panel')).toBeNull();
  });

  it('switch off: today\u2019s way in', async () => {
    h.flags.signinDoors = false;
    open(d.at);
    await screen.findByRole('heading', { name: d.heading });
    await first(d);
    const hrefs = [...document.querySelectorAll('a[href^="/auth"]')].map((a) => a.getAttribute('href'));
    const to = encodeURIComponent(d.at);
    const [up, inn] = [`/auth?mode=signup&returnTo=${to}`, `/auth?mode=signin&returnTo=${to}`];
    expect(hrefs).toEqual(d === DOOR ? [inn] : [up, inn]);
    expect(document.body.textContent).not.toContain('Add your email');
    expect(screen.queryByTestId('signin-panel')).toBeNull();
  });
});

describe('two doors in one tab', () => {
  it('the second door asks for the email; the first one still has its code step', async () => {
    use(CLASS);
    open(CLASS.at);
    await send(CLASS);
    await act(async () => { await go(CLAIM.at); });
    await screen.findByText(CLAIM.says);
    await first(CLAIM);
    await screen.findByText('Enter your email');
    expect(screen.queryByText('Check your email')).toBeNull();
    await act(async () => { await go(-1); });
    await screen.findByText('Check your email');
    expect(h.send).toHaveBeenCalledTimes(1);
  });
});

describe('the box between the email and the way back', () => {
  it('no signal: says so, keeps the email, then the code', async () => {
    const offline = { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 };
    h.send.mockResolvedValueOnce({ error: offline });
    open(CLASS.at);
    await first(CLASS);
    await fill();
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    await screen.findByRole('alert');
    expect((screen.getByLabelText('Your email') as HTMLInputElement).value).toBe(EMAIL);
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    await screen.findByText('Check your email');
    h.verify.mockResolvedValueOnce({ data: {}, error: offline });
    type('12345678');
    await screen.findByRole('alert');
    expect(screen.getAllByLabelText(/^Digit /).map((b) => (b as HTMLInputElement).value).join('')).toBe('12345678');
    screen.getByRole('button', { name: 'Try again' });
  });

  it('a wrong code leaves the door as it was', async () => {
    h.verify.mockResolvedValue({ data: {}, error: { message: 'Token has expired or is invalid', code: 'otp_expired', status: 403 } });
    open(DOOR.at);
    await send(DOOR);
    type('12345678');
    await screen.findByRole('alert');
    screen.getByText('Open the door for this night.');
    expect(calls(DOOR.write)).toHaveLength(0);
    expect(where()).toBe(`POP ${DOOR.at}`);
  });

  it('signed in in another tab: the door carries on by itself, once', async () => {
    open(DOOR.at);
    await screen.findByText('Enter your email');
    signIn(account(false));
    await waitFor(() => expect(where()).toBe(`REPLACE /door/${SERIES}`));
    expect(calls(DOOR.write)).toHaveLength(1);
  });

  it('an invite-only refusal has the WhatsApp link its words point to', async () => {
    h.send.mockResolvedValue({ error: { status: 403, message: 'Sign-up is limited to approved organisers.' } });
    open(CLAIM.at);
    await first(CLAIM);
    await fill();
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    expect((await screen.findByRole('link', { name: 'Message us on WhatsApp' })).getAttribute('href')).toContain('wa.me');
  });

  it('a guest session on the ambassador link is asked for the email too', async () => {
    h.user = { id: 'g', is_anonymous: true };
    open(AMBASSADOR.at);
    await screen.findByText('You are browsing as a guest. Add your email to join London.');
    await screen.findByText('Enter your email');
  });
});
