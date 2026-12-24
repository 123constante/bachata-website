// @vitest-environment jsdom
/** /auth and My tickets with the sign-in doors switch on and off (docs/briefs/BRIEF-signin-doors-p1.md). No network. */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installJsdomPolyfills } from './jsdomPolyfills';

const h = vi.hoisted(() => ({
  user: null as null | Record<string, unknown>, listeners: new Set<() => void>(),
  send: vi.fn(), verify: vi.fn(), tickets: vi.fn(), track: vi.fn(),
  flags: { signinDoors: true, signinHint: true, dancerSignupPoster: true, organiserSelfServe: true, severalEmails: false },
}));
vi.mock('@/hooks/useAuth', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    useAuth: () => ({
      user: useSyncExternalStore((fn) => { h.listeners.add(fn); return () => h.listeners.delete(fn); }, () => h.user),
      isLoading: false, authStatus: 'ready',
    }),
  };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(), auth: { signInWithOtp: h.send, verifyOtp: h.verify } } }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/modules/admin-organisers/inviteRedeemApi', () => ({ requestSignupAccess: async () => ({ data: { ok: true }, error: null }) }));
vi.mock('@/lib/analytics', () => ({ trackAnalyticsEvent: h.track }));
vi.mock('@/lib/termsConsent', async (orig) => ({ ...(await orig<object>()), acceptTerms: async () => true }));
vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/ui/city-picker', () => ({ CityPicker: () => <div /> }));
vi.mock('@/modules/tickets/myTicketsApi', () => ({ fetchMyTickets: h.tickets }));
vi.mock('@/modules/dancer-app/screens/tickets/serverToday', () => ({ useServerToday: () => '2026-12-24' }));
vi.mock('@/modules/dancer-app/screens/tickets/TicketsScreen', () => ({ ProfileBox: () => null }));

import Auth from '@/pages/Auth';
import MyTicketsPage from '@/modules/tickets/MyTicketsPage';
import { readRaw, rememberCodeStep } from '@/lib/codeStep';
import { signInDoorTitle } from '@/lib/signInDoorTitle';

const EMAIL = 'ada@example.com';
const USER = { id: 'u1', email_confirmed_at: '2025-01-01T00:00:00Z', last_sign_in_at: '2026-12-24T00:00:00Z' };
const signIn = (user: Record<string, unknown> | null) => { h.user = user; h.listeners.forEach((fn) => fn()); };
function Where() {
  const l = useLocation();
  return <p data-testid="where">{`${l.pathname}${l.search}`}</p>;
}
const open = (at: string) => render(
  <MemoryRouter initialEntries={[at]}>
    <Routes>
      <Route path="/auth" element={<Auth />} />
      <Route path="/account/my-tickets" element={<MyTicketsPage />} />
      <Route path="*" element={null} />
    </Routes>
    <Where />
  </MemoryRouter>,
);
const where = () => screen.getByTestId('where').textContent;
const auth = (returnTo: string, rest = '') => `/auth?mode=signin&returnTo=${encodeURIComponent(returnTo)}${rest}`;
const send = async () => {
  fireEvent.change(await screen.findByLabelText('Your email'), { target: { value: EMAIL } });
  fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
};
const linkReturn = () => new URL(h.send.mock.calls[0][0].options.emailRedirectTo).searchParams.get('returnTo');
const type = (c: string) => fireEvent.change(screen.getByLabelText('Digit 1'), { target: { value: c } });

beforeEach(() => {
  installJsdomPolyfills();
  vi.resetAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  h.user = null;
  Object.assign(h.flags, { signinDoors: true, dancerSignupPoster: true });
  h.send.mockResolvedValue({ error: null });
  h.tickets.mockResolvedValue({ kind: 'ok', reply: { tickets: [], truncated: false } });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('titles', () => {
  it.each([
    [null, 'Enter your email'], ['/', 'Enter your email'], ['/event/e1', 'Enter your email'], ['/raffle/win/t', 'Enter your email'],
    ['/account/my-tickets', 'See your tickets'], ['/app/tickets?x=1', 'See your tickets'],
    ['/account', 'Open your account'], ['/account/settings', 'Open your account'], ['/app/me', 'Open your account'],
    ['/account/o', 'Organiser pages'], ['/account/o/events', 'Organiser pages'], ['/account/p3/start', 'Organiser pages'], ['/add-events', 'Organiser pages'],
    ['/accounting', 'Enter your email'], ['/apple', 'Enter your email'],
  ])('%s -> %s', (to, title) => expect(signInDoorTitle(to)).toBe(title));
});

describe('/auth, switch on', () => {
  it.each([true, false])('one box for every entry, no sign-in / sign-up choice (poster %s)', async (poster) => {
    h.flags.dancerSignupPoster = poster;
    for (const at of ['/auth', '/auth?mode=signup', auth('/raffle/win/abc'), auth('/account/o')]) {
      const view = open(at);
      expect((await screen.findByTestId('signin-panel')).textContent).not.toMatch(/sign[ -]?(in|up)|create account/i);
      screen.getByRole('button', { name: 'Send my code' });
      expect(screen.getAllByRole('heading')).toHaveLength(1);
      view.unmount();
    }
  });

  it('shows the emailed-link message and carries the return', async () => {
    open(auth('/account/my-tickets', '&callbackError=expired'));
    expect((await screen.findByRole('alert')).textContent).toBe('That sign-in link has run out. Enter your email and we will send a new one.');
    await send();
    await screen.findByText('Check your email');
    expect(linkReturn()).toBe('/account/my-tickets');
    expect(h.track).toHaveBeenCalledWith('auth_viewed', { mode: 'signin', source: 'magic_link_sent' });
  });

  it('drops an off-site return', async () => {
    open(auth('https://evil.example/x'));
    await send();
    await screen.findByText('Check your email');
    expect(linkReturn()).toBeNull();
  });

  it.each([
    ['a plain visit stores no role and drops an old one', '/auth', null, null],
    ['a sign-up address stores Dancer', '/auth?mode=signup', 'dancer', '["dancer"]'],
    ['a ?userType= link stores that role', '/auth?userType=organiser', 'organiser', '["dancer","organiser"]'],
  ])('%s', async (_n, at, role, roles) => {
    localStorage.setItem('pending_profile_role', 'teacher');
    open(at);
    await send();
    await screen.findByText('Check your email');
    expect([localStorage.getItem('pending_profile_role'), localStorage.getItem('pending_role_intent')]).toEqual([role, roles]);
    expect(h.send.mock.calls[0][0].options.shouldCreateUser).toBe(true);
  });

  it('an invite-only refusal keeps its words and both ways to get in touch', async () => {
    h.send.mockResolvedValue({ error: { status: 403, message: 'Sign-up is limited to approved organisers.' } });
    open('/auth');
    await send();
    expect((await screen.findByRole('alert')).textContent).toContain('New accounts are open to invited people for now.');
    screen.getByRole('link', { name: 'Message us on WhatsApp' });
    screen.getByRole('button', { name: 'Request access' });
  });

  // The request form is portaled, but React still bubbles its submit to the box's own email form.
  it('sending the access request does not send the sign-in email again', async () => {
    h.send.mockResolvedValue({ error: { status: 403, message: 'Sign-up is limited to approved organisers.' } });
    open('/auth');
    await send();
    fireEvent.click(await screen.findByRole('button', { name: 'Request access' }));
    fireEvent.submit(screen.getByTestId('request-access-form'));
    await screen.findByText('Request sent');
    expect(h.send).toHaveBeenCalledTimes(1);
  });

  it('passes a signed-in person through, also from the code step (another tab, the emailed link)', async () => {
    h.user = USER;
    const view = open(auth('/account/settings'));
    await waitFor(() => expect(where()).toBe('/account/settings'));
    view.unmount();
    h.user = null;
    rememberCodeStep(EMAIL, 'signin');
    open(auth('/account/settings'));
    await screen.findByText('Check your email');
    act(() => signIn(USER));
    await waitFor(() => expect(where()).toBe('/account/settings'));
    expect(readRaw()).toBeNull();
  });

  it('its own good code goes through /auth/callback, not straight to the return', async () => {
    h.verify.mockImplementation(async () => { act(() => signIn(USER)); return { data: { user: USER }, error: null }; });
    open(auth('/account/settings'));
    await send();
    await screen.findByText('Check your email');
    type('12345678');
    await waitFor(() => expect(where()).toBe('/auth/callback?mode=signin&returnTo=%2Faccount%2Fsettings'));
  });
});

describe('My tickets, switch on', () => {
  it('signed out: page heading, then the box; a good code keeps it up and hands over with the return', async () => {
    h.verify.mockImplementation(async () => { act(() => signIn(USER)); return { data: { user: USER }, error: null }; });
    open('/account/my-tickets');
    await send();
    await screen.findByText('Check your email');
    expect(screen.getAllByRole('heading').map((x) => x.textContent)).toEqual(['My tickets', 'Check your email']);
    type('12345678');
    await screen.findByText('Taking you back\u2026');
    await waitFor(() => expect(where()).toBe('/auth/callback?mode=signin&returnTo=%2Faccount%2Fmy-tickets'));
  });

  it('signed in in another tab: the tickets take over', async () => {
    open('/account/my-tickets');
    screen.getByTestId('my-tickets');
    await screen.findByText('See your tickets');
    act(() => signIn(USER));
    await screen.findByText('No tickets yet');
    expect(screen.queryByTestId('signin-panel')).toBeNull();
  });

  it('signed in: no box, also when the server says signed out', async () => {
    h.user = USER;
    h.tickets.mockResolvedValue({ kind: 'signed_out' });
    open('/account/my-tickets');
    await screen.findByText('Sign in to see your tickets');
    expect(screen.queryByTestId('signin-panel')).toBeNull();
  });
});

describe('switch off', () => {
  it('both pages are today\u2019s', async () => {
    h.flags.signinDoors = false;
    h.flags.dancerSignupPoster = false;
    const view = open('/auth');
    screen.getByRole('button', { name: 'Create account' });
    view.unmount();
    open('/account/my-tickets');
    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/auth?mode=signin&returnTo=%2Faccount%2Fmy-tickets');
    expect(screen.queryByTestId('signin-panel')).toBeNull();
  });
});
