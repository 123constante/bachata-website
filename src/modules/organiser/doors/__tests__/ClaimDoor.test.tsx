// @vitest-environment jsdom
/** The sent link /claim/:token with the front door on: cases 35 to 40 and everything the server can answer. Fakes only at the network. */
import { useSyncExternalStore } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

type U = { id: string; email: string };
const h = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  return {
    user: null as null | { id: string; email: string }, listeners,
    signIn(u: null | { id: string; email: string }) { this.user = u; listeners.forEach((l) => l()); },
    flags: { organiserDoor: true, organiserTicketing: true } as Record<string, boolean>, out: vi.fn(), rpc: vi.fn(), otp: vi.fn(), verify: vi.fn(), terms: vi.fn(), stripe: vi.fn(),
  };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc, functions: { invoke: vi.fn() }, auth: { signInWithOtp: h.otp, verifyOtp: h.verify }, from: vi.fn() } }));
vi.mock('@/lib/featureFlags', async (orig) => { const m = await orig<typeof import('@/lib/featureFlags')>(); return { ...m, flags: new Proxy(m.flags, { get: (t, k) => h.flags[k as string] ?? t[k as keyof typeof t] }) }; });
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: useSyncExternalStore((l) => { h.listeners.add(l); return () => h.listeners.delete(l); }, () => h.user), session: null, authStatus: 'ready', signOut: h.out }) }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/lib/termsConsent', async (orig) => ({ ...(await orig<typeof import('@/lib/termsConsent')>()), acceptTerms: h.terms }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/pages/NotFound', () => ({ default: () => <div data-testid="not-found" /> }));
vi.mock('../../claim-link/AboutYouScreen', () => ({ default: (p: { onSkip: () => void }) => <button type="button" onClick={p.onSkip}>about-skip</button> }));
vi.mock('../../p3/tickets/data', () => ({ useStartOnboarding: (id: string) => ({ go: () => h.stripe(id), busy: false, note: null, switchedOff: false }) }));

import ClaimLinkPage from '../../claim-link/ClaimLinkPage';

const TOKEN = 'a'.repeat(64);
const ANA: U = { id: 'u1', email: 'ana@example.com' };
const ok = (data: unknown) => ({ data, error: null, status: 200 });
const no = (reason: string) => ok({ ok: false, reason });
const raise = (message: string, status = 400, code = 'P0001') => ({ data: null, error: { message, code }, status });
const YES = ok({ ok: true, status: 'redeemed', organiser_id: 'o1', member_role: 'owner', about_you_needed: false });
let reply: unknown;
/** What the look answers. The default is a server that does not have it yet. */
const NO_PEEK = raise('Could not find the function public.peek_organiser_claim_link_v1', 404, 'PGRST202');
let look: unknown;
function Landed() { return <div data-testid="landed">{useLocation().pathname}</div>; }
const open = (token = TOKEN) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[`/claim/${token}`]}><Routes><Route path="/claim/:token" element={<ClaimLinkPage />} /><Route path="*" element={<Landed />} /></Routes></MemoryRouter></QueryClientProvider>);
const title = (t: string | RegExp) => screen.findByRole('heading', { name: t }, { timeout: 4000 });
const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const redeems = () => h.rpc.mock.calls.filter(([fn]) => fn === 'redeem_organiser_claim_link_v1');
const enterCode = async () => { fireEvent.change(await screen.findByTestId('email-code-input'), { target: { value: '123456' } }); fireEvent.click(screen.getByTestId('email-code-verify')); };

beforeEach(() => {
  sessionStorage.clear(); localStorage.clear(); h.user = null; reply = YES; look = NO_PEEK; h.flags = { organiserDoor: true, organiserTicketing: true };
  for (const f of [h.rpc, h.otp, h.verify, h.terms, h.stripe, h.out]) f.mockReset();
  h.out.mockImplementation(async () => { act(() => h.signIn(null)); return 'signed-out'; });
  h.rpc.mockImplementation(async (fn: string) => (fn === 'redeem_organiser_claim_link_v1' ? reply : fn === 'peek_organiser_claim_link_v1' ? look : ok({ organisers: [] })));
  h.otp.mockResolvedValue({ error: null }); h.stripe.mockResolvedValue(undefined);
  h.verify.mockImplementation(async () => { act(() => h.signIn(ANA)); return { error: null }; });
});
afterEach(cleanup);

describe('signed out', () => {
  it('35, 36, 38: email, ONE code across a reload, consent, one redeem, get paid', async () => {
    open(); await title('Your page is ready');
    expect(screen.getByText('We set up your page for you.')).toBeTruthy();
    tap('Email me a code'); expect(screen.getByRole('alert').textContent).toBe('Enter a valid email, like name@example.com.');
    fireEvent.change(screen.getByLabelText('Your email'), { target: { value: 'ana@example.com' } });
    tap('Email me a code'); await title('Check your email'); await screen.findByTestId('email-code-input');
    expect(h.otp.mock.calls[0][0].options.emailRedirectTo).toContain(`/auth/callback?returnTo=${encodeURIComponent(`/claim/${TOKEN}`)}`);
    cleanup(); open(); await title('Check your email'); await enterCode();
    await title('Get paid for your tickets');
    expect([h.otp.mock.calls.length, redeems().length, h.terms.mock.calls.length]).toEqual([1, 1, 1]);
    expect(redeems()[0][1]).toEqual({ p_token: TOKEN });
    tap('Connect Stripe'); tap('Connect Stripe'); expect(h.stripe.mock.calls).toEqual([['o1']]);
    tap('Not now'); expect((await screen.findByTestId('landed')).textContent).toBe('/account/p3');
  });
  it('37: already looked after, under the code box', async () => {
    sessionStorage.setItem('bc.claim-door.v1', JSON.stringify({ email: 'ana@example.com', sentTo: 'ana@example.com' })); reply = no('already_owned');
    open(); await enterCode();
    expect((await screen.findByRole('alert')).textContent).toBe('Someone already looks after this page. Message us on WhatsApp.');
    expect(screen.getByRole('heading', { name: 'Check your email' })).toBeTruthy();
    expect(h.otp).not.toHaveBeenCalled();
  });
  it('37: the resend countdown runs on when the code box is drawn again', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const wait = async (seconds: number) => { for (let i = 0; i < seconds; i++) await act(async () => { await vi.advanceTimersByTimeAsync(1000); }); };
    try {
      reply = no('already_owned'); open(); await title('Your page is ready');
      fireEvent.change(screen.getByLabelText('Your email'), { target: { value: 'ana@example.com' } });
      tap('Email me a code'); await screen.findByTestId('email-code-input');
      await wait(5); await enterCode(); await screen.findByText(/Someone already looks after this page/);
      const resend = screen.getByTestId('email-code-resend') as HTMLButtonElement;
      expect(resend.disabled).toBe(true);
      expect(resend.textContent).toMatch(/^Resend in 5[3-5]s$/);
      await wait(56);
      expect([resend.disabled, resend.textContent, h.otp.mock.calls.length]).toEqual([false, 'Resend', 1]);
    } finally { vi.useRealTimers(); }
  });
});

/** Open, then the one tap a signed-in person gives (B93). */
const take = async () => { open(); await title('Is this you?'); tap('Make this mine'); };

describe('signed in: nothing is used until the tap (B93)', () => {
  beforeEach(() => { h.user = ANA; });
  it('asks first, again after a reload, and redeems once however many taps', async () => {
    open(); await title('Is this you?');
    expect(screen.getByText('this page')).toBeTruthy();
    expect(screen.getByText('ana@example.com')).toBeTruthy();
    cleanup(); open(); await title('Is this you?'); expect(redeems()).toHaveLength(0);
    const mine = screen.getByRole('button', { name: 'Make this mine' }); fireEvent.click(mine); fireEvent.click(mine);
    await title('Get paid for your tickets'); expect(redeems()).toHaveLength(1);
  });
  it('Use a different email signs out and shows the empty email step, link unused', async () => {
    open(); await title('Is this you?'); tap('Use a different email'); await title('Your page is ready');
    expect((screen.getByLabelText('Your email') as HTMLInputElement).value).toBe('');
    expect([h.out.mock.calls.length, redeems().length]).toEqual([1, 0]);
  });
  it('a failed sign-out says so and stays', async () => {
    h.out.mockResolvedValue('failed'); open(); await title('Is this you?'); tap('Use a different email');
    expect((await screen.findByRole('alert')).textContent).toBe('We could not sign you out. Try again.');
    expect(screen.getByRole('heading', { name: 'Is this you?' })).toBeTruthy();
  });
});

describe('the look before the link is used (B93)', () => {
  beforeEach(() => { h.user = ANA; });
  const live = (name: unknown) => ok({ state: 'live', name });
  it('live: names the page, uses nothing', async () => {
    look = live('Sensual Vibes'); open(); await title('Is this you?');
    expect(screen.getByText('Sensual Vibes')).toBeTruthy(); expect(screen.queryByText('this page')).toBeNull();
    expect(h.rpc.mock.calls.filter(([fn]) => fn === 'peek_organiser_claim_link_v1')).toEqual([['peek_organiser_claim_link_v1', { p_token: TOKEN }]]);
    expect(redeems()).toHaveLength(0);
  });
  it.each([
    ['used', 'This link has been used or has run out'], ['revoked', 'This link has been used or has run out'], ['expired', 'This link has been used or has run out'],
    ['invalid', /This link isn.t right/], ['owned', 'Someone already looks after this page'],
  ])('%s: its screen at once, no question', async (state, heading) => {
    look = ok({ state, name: null }); open(); await title(heading);
    expect(screen.queryByText('Make this mine')).toBeNull(); expect(redeems()).toHaveLength(0);
  });
  it('off: not found', async () => { look = ok({ state: 'off', name: null }); open(); await screen.findByTestId('not-found'); expect(redeems()).toHaveLength(0); });
  it.each([
    ['one page: get paid for it', { organisers: [{ id: 'o1' }] }, null], ['several pages: their home', { organisers: [{ id: 'o1' }, { id: 'o2' }] }, '/account/p3'], ['no list: their home', null, '/account/p3'],
  ])('mine, %s', async (_n, home, path) => {
    h.rpc.mockImplementation(async (fn: string) => (fn === 'peek_organiser_claim_link_v1' ? ok({ state: 'mine', name: null }) : ok(home)));
    open();
    if (path) expect((await screen.findByTestId('landed', {}, { timeout: 4000 })).textContent).toBe(path); else await title('Get paid for your tickets');
    expect(redeems()).toHaveLength(0);
  });
  it.each([['missing', NO_PEEK], ['no signal', raise('TypeError: Failed to fetch', 0)], ['a state this page does not know', ok({ state: 'brand_new', name: 'X' })], ['no name', live(null)], ['nothing', ok(null)]])(
    '%s: asks about "this page"', async (_n, answer) => { look = answer; open(); await title('Is this you?'); expect(screen.getByText('this page')).toBeTruthy(); expect(redeems()).toHaveLength(0); });
  it('no answer in 2.5 seconds: asks about "this page"; a late answer changes nothing', async () => {
    let late: (v: unknown) => void = () => undefined;
    look = new Promise((r) => { late = r; }); const from = Date.now(); open(); await title('Is this you?');
    expect(Date.now() - from).toBeGreaterThan(2300); expect(screen.getByText('this page')).toBeTruthy();
    await act(async () => { late(ok({ state: 'used', name: null })); });
    expect(screen.getByRole('heading', { name: 'Is this you?' })).toBeTruthy();
  });
  it('a sign-out that throws says so and can be tried again', async () => {
    h.out.mockRejectedValueOnce(new Error('network')); open(); await title('Is this you?'); tap('Use a different email');
    await screen.findByRole('alert'); tap('Use a different email'); await title('Your page is ready'); expect(redeems()).toHaveLength(0);
  });
});

describe('signed in: after the tap, every answer has its screen', () => {
  beforeEach(() => { h.user = ANA; });
  it.each([
    ['used', 'This link has been used or has run out', 'Ask us for a new one.'], ['revoked', 'This link has been used or has run out', 'Ask us for a new one.'], ['expired', 'This link has been used or has run out', 'Ask us for a new one.'],
    ['invalid', /This link isn.t right/, 'Check you copied all of it.'], ['already_owned', 'Someone already looks after this page', 'Message us on WhatsApp.'],
  ])('%s', async (reason, heading, body) => {
    reply = no(reason); await take(); await title(heading); expect(screen.getAllByText(body).length).toBeGreaterThan(0);
    const wa = vi.spyOn(window, 'open').mockReturnValue(null); tap('Message us on WhatsApp'); expect(wa).toHaveBeenCalledTimes(1); wa.mockRestore();
  });
  it('rate_limited, feature_off, unknown and a joined second email', async () => {
    reply = no('rate_limited'); await take(); await title('Too many tries'); expect(screen.getByText('Too many tries. Wait a little and try again.')).toBeTruthy(); cleanup();
    reply = no('feature_off'); await take(); await screen.findByTestId('not-found'); cleanup();
    reply = raise('signin_doorway_read_only', 403, '42501'); await take(); expect((await screen.findByRole('alert')).textContent).toBe('You signed in with a second email. Sign in with your main email, then try again.'); cleanup();
    for (const odd of [no('brand_new'), raise('boom'), raise('TypeError: Failed to fetch', 0)]) {
      reply = odd; await take(); await title('Something went wrong'); reply = YES; tap('Try again'); await title('Get paid for your tickets'); cleanup();
    }
  });
  it('email_unproven: Try again sends a code to this account, then the page is taken', async () => {
    reply = no('email_unproven'); await take(); await title('One more step'); tap('Try again'); await title('Check your email');
    await waitFor(() => expect(h.otp.mock.calls[0][0]).toMatchObject({ email: 'ana@example.com', options: { shouldCreateUser: false } }));
    reply = YES; await enterCode(); await title('Get paid for your tickets');
  });
  it('signed out after all (401 with 42501): the email step with the email kept, no loop', async () => {
    reply = raise('permission denied for function redeem_organiser_claim_link_v1', 401, '42501'); await take(); await title('Your page is ready');
    expect((screen.getByLabelText('Your email') as HTMLInputElement).value).toBe('ana@example.com');
    expect(redeems()).toHaveLength(1);
  });
  it('the own used link again (already_member) goes to get paid', async () => { reply = ok({ ok: true, status: 'already_member', organiser_id: 'o1', member_role: 'owner' }); await take(); await title('Get paid for your tickets'); });
  it('about you comes first when it is needed', async () => {
    reply = ok({ ok: true, status: 'redeemed', organiser_id: 'o1', about_you_needed: true }); await take();
    fireEvent.click(await screen.findByText('about-skip', {}, { timeout: 4000 })); await title('Get paid for your tickets');
  });
  it('ticketing off: straight to the organiser home', async () => { h.flags.organiserTicketing = false; await take(); expect((await screen.findByTestId('landed', {}, { timeout: 4000 })).textContent).toBe('/account/p3'); });
});
it('a token that is not 64 hex: case 40, nothing sent', async () => { open('nope'); await title(/This link isn.t right/); expect(h.rpc).not.toHaveBeenCalled(); });
