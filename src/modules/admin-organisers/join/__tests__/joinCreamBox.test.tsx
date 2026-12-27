// @vitest-environment jsdom
/** /invite/:token with the cream box on (flag signinDoors): email and code steps against mocked RPCs. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const TOKEN = 'ab'.repeat(32);
const ME = { id: 'u1', email: 'ana@example.com' };
const h = vi.hoisted(() => ({ user: null as null | { id: string; email: string }, doors: true, claimFirst: false, rpc: vi.fn(), otp: vi.fn(), verify: vi.fn(), claim: vi.fn(), order: [] as string[] }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, authStatus: 'ready', signOut: vi.fn() }) }));
vi.mock('@/hooks/useProfileCompletion', () => ({
  useProfileCompletion: (o: { paused?: boolean } = {}) => ({ status: o.paused ? 'loading' : h.user ? 'complete' : 'signed_out', missing: [], profileId: 'p1', refetch: vi.fn() }),
  profileCompletionQueryKey: (id: string | null) => ['profile-completion', id],
}));
vi.mock('@/lib/featureFlags', async (orig) => { const m = await orig<typeof import('@/lib/featureFlags')>(); return { ...m, flags: { ...m.flags, severalEmails: false, get claimFirstInvite() { return h.claimFirst; }, get signinDoors() { return h.doors; } } }; });
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/lib/claimMyDancerProfile', () => ({ claimAtSignIn: h.claim }));
vi.mock('@/lib/reportClientErrorLazy', () => ({ reportClientErrorLazy: vi.fn() }));
vi.mock('@/modules/organiser/shared/selfServeApi', () => ({ ORGANISER_HOME_KEY: ['organiser-home'], organiserHomeQueryKey: (id: string) => ['organiser-home', id], fetchOrganiserHome: async () => ({ organisers: [] }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc, from: vi.fn(), auth: { signInWithOtp: h.otp, verifyOtp: h.verify, getSession: async () => ({ data: { session: null } }) } } }));

import InviteRedeemPage from '../../InviteRedeemPage';

function Where() { const l = useLocation(); return <p data-testid="where">{l.pathname}{l.search}</p>; }
const mount = (query = '') => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={[`/invite/${TOKEN}${query}`]}><Where /><Routes><Route path="/invite/:token" element={<InviteRedeemPage />} /></Routes></MemoryRouter></QueryClientProvider>);
const field = () => screen.findByLabelText<HTMLInputElement>('Your email', undefined, { timeout: 4000 });
const digit = () => screen.findByLabelText<HTMLInputElement>('Digit 1', undefined, { timeout: 4000 });
const toCode = async () => { fireEvent.change(await field(), { target: { value: ME.email } }); const b = screen.getByRole('button', { name: 'Send my code' }); fireEvent.click(b); fireEvent.click(b); return digit(); };
const fill = (el: HTMLElement) => fireEvent.change(el, { target: { value: '12345678' } });
const NO_SIGNAL = { data: null, error: { message: 'Failed to fetch', name: 'AuthRetryableFetchError', status: 0 } };

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear(); h.user = null; h.doors = true; h.claimFirst = false; h.order = [];
  h.rpc.mockReset().mockImplementation(async (fn: string) => {
    h.order.push(fn);
    if (fn === 'organiser_invite_preview_v1') return { data: { status: 'open', organiser_name: 'Sensual Vibes', inviter_first_name: 'Ricky', email_hint: null }, error: null };
    return { data: fn === 'bind_organiser_invite_email_v1' ? { status: 'bound' } : { ok: true }, error: null };
  });
  h.otp.mockReset().mockImplementation(async () => { h.order.push('otp'); return { data: {}, error: null }; });
  h.verify.mockReset().mockImplementation(async () => { h.user = ME; return { data: { user: ME }, error: null }; });
  h.claim.mockReset().mockResolvedValue({ status: 'not_applicable', profileId: null });
  window.history.replaceState(null, '', `/invite/${TOKEN}`);
});
afterEach(cleanup);

it('its own words, the terms line on both steps; a double tap binds then sends once; the 8th digit checks and claims once', async () => {
  mount(); await field();
  expect(screen.getByRole('heading', { name: 'Your email' })).toBeTruthy();
  expect(screen.getByText('We\u2019ll send you an 8-digit code. No password needed.')).toBeTruthy();
  expect((await screen.findByTestId('auth-consent')).textContent).toBe('By continuing you agree to our Terms and Privacy Policy.');
  const first = await toCode();
  expect(screen.getAllByTestId('auth-consent')).toHaveLength(1);
  expect(h.order.filter((x) => x === 'otp' || x.startsWith('bind'))).toEqual(['bind_organiser_invite_email_v1', 'otp']);
  expect(h.otp.mock.calls[0][0].options.shouldCreateUser).toBe(true);
  expect(screen.getAllByLabelText(/^Digit /)).toHaveLength(8);
  fill(first); fill(first);
  await screen.findByTestId('invite-join', undefined, { timeout: 4000 });
  expect([h.verify.mock.calls.length, h.claim.mock.calls.length]).toEqual([1, 1]);
  expect(h.order.filter((x) => x === 'accept_terms_v1')).toHaveLength(1);
  expect(screen.getByTestId('where').textContent).toContain(`/invite/${TOKEN}`);
});
it.each(['refused', 'no answer'])('the terms record is %s: the person still gets to the Join step', async (how) => {
  const answer = h.rpc.getMockImplementation()!;
  h.rpc.mockImplementation((fn: string) => (fn !== 'accept_terms_v1' ? answer(fn) : how === 'refused' ? Promise.resolve({ data: null, error: { message: 'dancer_area_closed' } }) : new Promise(() => undefined)));
  mount(); fill(await toCode()); await screen.findByTestId('invite-join', undefined, { timeout: 2000 });
  expect(h.rpc.mock.calls.filter(([fn]) => fn === 'accept_terms_v1')).toHaveLength(1);
});
it('a bad email says so and sends nothing; a refused bind never sends', async () => {
  mount(); fireEvent.change(await field(), { target: { value: 'nope' } }); fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Use an email like name@example.com.');
  expect(h.order.filter((x) => x === 'otp' || x.startsWith('bind'))).toEqual([]);
});
it('no signal on the send: the stop screen, then the email box with the address still typed', async () => {
  h.otp.mockResolvedValueOnce(NO_SIGNAL); mount();
  fireEvent.change(await field(), { target: { value: ME.email } }); fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
  fireEvent.click(await screen.findByRole('button', { name: /try again/i })); expect((await field()).value).toBe(ME.email);
});
it('a wrong code empties the boxes; no signal keeps the code, which can be sent again', async () => {
  mount(); const first = await toCode();
  h.verify.mockResolvedValueOnce({ data: null, error: { message: 'Token has expired or is invalid', status: 403 } }); fill(first);
  expect((await screen.findByRole('alert')).textContent).toBe('That code is not right. Check the latest email.');
  await waitFor(async () => expect((await digit()).value).toBe(''));
  h.verify.mockResolvedValueOnce(NO_SIGNAL); fill(await digit());
  await waitFor(() => expect(screen.getByTestId('join-step').getAttribute('data-stop')).toBe('network'));
  fireEvent.click(screen.getByRole('button', { name: /try again/i }));
  expect((await digit()).value).toBe('1'); expect(h.claim).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' })); await waitFor(() => expect(h.claim).toHaveBeenCalledTimes(1));
});
it('a code refused an hour after it was sent has run out; after a reload the time is not known, so it is only wrong', async () => {
  const refused = { data: null, error: { message: 'Token has expired or is invalid', status: 403 } }; h.verify.mockResolvedValue(refused);
  mount(); const first = await toCode();
  const later = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 61 * 60_000);
  try { fill(first); expect((await screen.findByRole('alert')).textContent).toBe('This code has run out. Codes last a few minutes.'); } finally { later.mockRestore(); }
  cleanup(); mount(`?step=code&email=${encodeURIComponent(ME.email)}`); fill(await digit());
  expect((await screen.findByRole('alert')).textContent).toBe('That code is not right. Check the latest email.');
});
it.each([true, false])('"Yes, that\u2019s mine" opens the email step at the top of the page (switch on: %s)', async (doors) => {
  h.claimFirst = true; h.doors = doors; const top = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  try {
    mount(); const yes = await screen.findByTestId('join-claim-confirm', undefined, { timeout: 4000 }); expect(top).not.toHaveBeenCalled();
    fireEvent.click(yes); if (doors) await field(); else await screen.findByTestId('join-email-input');
    expect(top.mock.calls).toEqual([[0, 0]]);
  } finally { top.mockRestore(); }
});
it('reload mid-code: the boxes, nothing re-sent; Send it again sends one, says so, and starts the wait', async () => {
  mount(`?step=code&email=${encodeURIComponent(ME.email)}`); await digit(); expect(h.otp).not.toHaveBeenCalled();
  const again = screen.getByRole('button', { name: 'Send it again' }); fireEvent.click(again); fireEvent.click(again);
  await screen.findByText('New code sent. Check your email.'); expect(h.otp).toHaveBeenCalledTimes(1);
  expect((screen.getByRole('button', { name: /^Send again in \d+s$/ }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Use a different email' })); expect((await field()).value).toBe(ME.email);
});
it('while a code is being checked there is no way to another email, so nobody is signed in as the one they left', async () => {
  let answer: (v: unknown) => void = () => undefined;
  h.verify.mockImplementationOnce(() => new Promise((r) => { answer = r; }));
  mount(`?step=code&email=${encodeURIComponent(ME.email)}`); fill(await digit());
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Use a different email' })).toBeNull());
  answer(NO_SIGNAL); await waitFor(() => expect(screen.getByTestId('join-step').getAttribute('data-stop')).toBe('network'));
});
it('switch off: today\'s email step', async () => {
  h.doors = false; mount(); expect(await screen.findByTestId('join-email-input', undefined, { timeout: 4000 })).toBeTruthy(); expect(screen.queryByTestId('signin-panel')).toBeNull();
});
it('switch off: a wrong code says what it says today', async () => {
  h.doors = false; h.verify.mockResolvedValueOnce({ data: null, error: { message: 'Token has expired or is invalid', status: 403 } });
  mount(`?step=code&email=${encodeURIComponent(ME.email)}`); fireEvent.change(await screen.findByLabelText('8-digit code', undefined, { timeout: 4000 }), { target: { value: '12345678' } });
  await screen.findByText('That code is wrong or has run out. Check the email, or get a new code.');
  expect(h.order).not.toContain('accept_terms_v1');
});
