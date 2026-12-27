// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';

// Flag ticketCodeStep (docs/briefs/ticket-code-step-w2.md): saved code step over a reload, plain fault
// lines, kept digits + Try again, 20 s timeouts, late replies ignored, phone Back to the tickets.
const auth = vi.hoisted(() => ({ user: null as null | { email: string }, status: 'ready', signOut: vi.fn() }));
const sb = vi.hoisted(() => ({ signInWithOtp: vi.fn(), verifyOtp: vi.fn(), getSession: vi.fn() }));
vi.mock('@/lib/buyerOnboardingFlag', () => ({ BUYER_ONBOARDING_ENABLED: true }));
const terms = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: sb, rpc: terms.rpc } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: auth.user, signOut: auth.signOut, authStatus: auth.status }) }));
const api = vi.hoisted(() => ({ fetchPublicTicketTypes: vi.fn(), postTicketCheckout: vi.fn() }));
vi.mock('../ticketCheckoutApi', async (orig) => ({ ...(await orig<typeof import('../ticketCheckoutApi')>()), ...api }));

import { TicketPickerB1 } from '../TicketPickerB1';
import { CODE_STEP_KEY } from '@/lib/codeStep';
import { useCheckoutReturn } from '@/hooks/useCheckoutReturn';
import { flags } from '@/lib/featureFlags';
import { CODE_LENGTH, codeSendLine, codeVerifyLine, resendSecsLeft } from '../pickerModel';
import type { PublicTicketType } from '../ticketCheckoutModel';

const NOW = new Date('2026-11-04T12:00:00Z');
const PAID: PublicTicketType = { id: 'a', occurrenceId: null, name: 'Party', pricePence: 1000, status: 'on_sale', remaining: 30, salesOpenAt: null, salesCloseAt: null };
const EMAIL = 'sam@example.com';
const CODE = '12345678'.slice(0, CODE_LENGTH);
const NO_SIGNAL = 'No connection. Check your signal and try again.';
const ok = { data: {}, error: null };
const offline = { data: {}, error: { name: 'AuthRetryableFetchError', status: 0, message: 'Failed to fetch' } };
const never = () => new Promise(() => {});

let onClose = vi.fn();
function mount(codeStep = true) {
  api.fetchPublicTicketTypes.mockResolvedValue([PAID]);
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/event/e1']}>
        <TicketPickerB1 seriesId="e1" occurrenceId={null} title="Coco Loco" dateLine="Wed 18 Nov, 9pm" onClose={onClose} now={NOW} codeStep={codeStep} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
async function toEmail() {
  fireEvent.click(await screen.findByLabelText('Add one Party'));
  fireEvent.click(screen.getByTestId('picker-continue'));
}
async function send(email = EMAIL) {
  fireEvent.change(await screen.findByLabelText('Email address'), { target: { value: email } });
  fireEvent.click(screen.getByText('Continue', { selector: 'button[type="submit"]' }));
}
// The code card for a code sent 61 s ago: "Send a new code" is a button straight away.
async function toStaleCard() {
  sessionStorage.setItem(CODE_STEP_KEY, JSON.stringify({ email: EMAIL, mode: 'tickets', at: Date.now() - 61_000, wrong: 0 }));
  mount(); await toEmail();
  await screen.findByText(`We sent it to ${EMAIL}.`);
}
const typeCode = (code = CODE) => fireEvent.change(screen.getByLabelText('Digit 1'), { target: { value: code } });
const digitsOnScreen = () => Array.from({ length: CODE_LENGTH }, (_, i) => (screen.getByLabelText(`Digit ${i + 1}`) as HTMLInputElement).value).join('');
const pop = () => act(() => { window.dispatchEvent(new PopStateEvent('popstate')); });

beforeEach(() => {
  vi.stubGlobal('location', { ...window.location, origin: 'https://bachatacalendar.co.uk', assign: vi.fn() });
  sessionStorage.clear(); localStorage.clear();
  window.history.replaceState(null, '');
  auth.user = null; auth.status = 'ready';
  onClose = vi.fn();
  sb.signInWithOtp.mockResolvedValue(ok);
  sb.verifyOtp.mockResolvedValue(ok);
  sb.getSession.mockResolvedValue({ data: { session: null } });
  terms.rpc.mockReset().mockResolvedValue({ data: {}, error: null });
  api.postTicketCheckout.mockResolvedValue({ kind: 'redirect', url: 'https://checkout.stripe.com/x', orderId: 'o1' });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); sb.signInWithOtp.mockReset(); sb.verifyOtp.mockReset(); sb.getSession.mockReset(); api.postTicketCheckout.mockReset(); });

describe('pure lines (pickerModel)', () => {
  it.each([
    ['timeout', null, NO_SIGNAL],
    ['offline', offline.error, NO_SIGNAL],
    ['blocked provider', { status: 403, message: 'Sign-up with this email provider is not accepted. Please use another email.' }, 'This email provider is not accepted. Please use another email address.'],
    ['invite only', { status: 403, message: 'Sign-up is limited to approved organisers.' }, 'Sign-up is invite only right now. Use the email you were invited with.'],
    ['rate limited', { status: 429, code: 'over_email_send_rate_limit', message: 'x' }, 'Too many codes were asked for. Wait a minute, then try again.'],
    ['invalid address', { status: 400, code: 'email_address_invalid', message: 'Email address is invalid' }, 'We could not send the code. Check the address and try again.'],
    ['500', { status: 500, message: 'Internal' }, 'We could not send the code. Please try again.'],
  ])('send: %s', (_n, e, line) => { expect(codeSendLine(e)).toBe(line); });
  it.each([
    ['wrong', { status: 403, code: 'otp_expired', message: 'Token has expired or is invalid' }, 'wrong', 'That code is wrong or expired.'],
    ['rate limited', { status: 429, message: 'x' }, 'wait', 'Too many tries. Wait a minute, then try again.'],
    ['offline', offline.error, 'retry', NO_SIGNAL],
    ['timeout', null, 'retry', NO_SIGNAL],
    ['500', { status: 500, message: 'Internal' }, 'retry', 'Something went wrong. Please try again.'],
    ['503 saying otp invalid', { status: 503, message: 'otp invalid or expired' }, 'retry', 'Something went wrong. Please try again.'],
  ])('verify: %s', (_n, e, kind, line) => { expect(codeVerifyLine(e)).toEqual({ kind, line }); });
  it('countdown carries on, never below 0, never restarted', () => {
    expect(resendSecsLeft(0, 37_400)).toBe(23);
    expect(resendSecsLeft(0, 120_000)).toBe(0);
    expect(resendSecsLeft(0, 0)).toBe(60);
  });
});

describe('back from the email link (?tickets=signed-in)', () => {
  it.each([['?ref=x&occurrenceId=n1&tickets=signed-in', 1, '?ref=x&occurrenceId=n1'], ['?ref=x', 0, '?ref=x'], ['?tickets=1', 0, '?tickets=1']])('%s', async (search, opens, left) => {
    const open = vi.fn(); let at = ''; sessionStorage.setItem('bc.ticketOrderId', 'o1');
    const Page = () => { useCheckoutReturn(open, true); at = useLocation().search; return null; };
    render(<MemoryRouter initialEntries={[`/event/e1${search}`]}><Page /></MemoryRouter>);
    await waitFor(() => expect(at).toBe(left));
    expect(open).toHaveBeenCalledTimes(opens as number);
    expect(sessionStorage.getItem('bc.ticketOrderId')).toBe('o1');
  });
});

describe('picker with the code step on', () => {
  it('reload lands on the code card with one email in total; the real code starts payment', async () => {
    const first = mount();
    await toEmail(); await send();
    await screen.findByText(`We sent it to ${EMAIL}.`);
    const saved = JSON.parse(sessionStorage.getItem(CODE_STEP_KEY) ?? 'null');
    expect(saved).toMatchObject({ email: EMAIL, mode: 'tickets' });
    expect(JSON.stringify(saved)).not.toContain(CODE);
    first.unmount();
    mount();
    await waitFor(() => expect(screen.getByLabelText('Party count').textContent).toBe('1'));
    fireEvent.click(screen.getByTestId('picker-continue'));
    await screen.findByText(`We sent it to ${EMAIL}.`);
    expect(screen.getByText(/Send a new code in \d+s/)).toBeTruthy();
    expect(sb.signInWithOtp).toHaveBeenCalledTimes(1);
    typeCode();
    await waitFor(() => expect(api.postTicketCheckout).toHaveBeenCalledTimes(1));
    expect(sessionStorage.getItem(CODE_STEP_KEY)).toBeNull();
  });

  it('auth not resolved: no restore over the confirm card', async () => {
    sessionStorage.setItem(CODE_STEP_KEY, JSON.stringify({ email: EMAIL, mode: 'tickets', at: Date.now(), wrong: 0 }));
    auth.status = 'resolving';
    mount();
    await toEmail();
    expect(await screen.findByLabelText('Email address')).toBeTruthy();
  });

  it('signed in forgets the saved step', async () => {
    sessionStorage.setItem(CODE_STEP_KEY, JSON.stringify({ email: EMAIL, mode: 'tickets', at: Date.now(), wrong: 0 }));
    auth.user = { email: EMAIL }; auth.status = 'ready';
    mount();
    await screen.findByLabelText('Add one Party');
    expect(sessionStorage.getItem(CODE_STEP_KEY)).toBeNull();
  });

  it('B46: the terms line is on the email card and on the code card', async () => {
    const LINE = 'By continuing you agree to our Terms and Privacy Policy.';
    mount(); await toEmail();
    await screen.findByLabelText('Email address');
    expect(screen.getByTestId('auth-consent').textContent).toBe(LINE);
    expect(screen.getByTestId('picker-terms-link').textContent).toBe('Terms of sale');
    await send();
    await screen.findByText(`We sent it to ${EMAIL}.`);
    expect(screen.getByTestId('auth-consent').textContent).toBe(LINE);
  });

  const accepted = () => terms.rpc.mock.calls.filter(([fn]) => fn === 'accept_terms_v1');
  it.each([
    [true, 'saved', () => Promise.resolve({ data: {}, error: null })], [true, 'refused', () => Promise.resolve({ data: null, error: { message: 'dancer_area_closed' } })], [true, 'hangs', never],
    [false, 'saved', () => Promise.resolve({ data: {}, error: null })], [false, 'refused', () => Promise.resolve({ data: null, error: { message: 'dancer_area_closed' } })], [false, 'hangs', never],
  ])('B46: a typed code records the terms once and payment starts (code step %s, record %s)', async (codeStep, _n, answer) => {
    terms.rpc.mockImplementation(answer);
    mount(codeStep); await toEmail(); await send();
    await screen.findByText(`We sent it to ${EMAIL}.`);
    expect(accepted()).toHaveLength(0);
    typeCode();
    await waitFor(() => expect(api.postTicketCheckout).toHaveBeenCalledTimes(1));
    expect(accepted()).toHaveLength(1);
  });
  it.each([true, false])('B46: a wrong code records nothing; the email link comes back to these tickets (code step %s)', async (codeStep) => {
    sb.verifyOtp.mockResolvedValue({ data: {}, error: { status: 403, code: 'otp_expired', message: 'Token has expired or is invalid' } });
    mount(codeStep); await toEmail(); await send();
    await screen.findByText(`We sent it to ${EMAIL}.`);
    const to = new URL(sb.signInWithOtp.mock.calls[0][0].options.emailRedirectTo);
    expect([to.origin + to.pathname, to.searchParams.get('mode'), to.searchParams.get('returnTo')]).toEqual(['https://bachatacalendar.co.uk/auth/callback', 'tickets', '/event/e1?tickets=signed-in']);
    typeCode(); await screen.findByText('That code is wrong or expired.');
    expect(accepted()).toHaveLength(0);
  });

  it('offline send: connection line, email kept', async () => {
    sb.signInWithOtp.mockResolvedValue(offline);
    mount(); await toEmail(); await send();
    expect(await screen.findByText(NO_SIGNAL)).toBeTruthy();
    expect((screen.getByLabelText('Email address') as HTMLInputElement).value).toBe(EMAIL);
    expect(sessionStorage.getItem(CODE_STEP_KEY)).toBeNull();
  });

  it('blocked provider', async () => {
    sb.signInWithOtp.mockResolvedValue({ data: {}, error: { status: 403, message: 'Sign-up with this email provider is not accepted.' } });
    mount(); await toEmail(); await send('a@mailinator.com');
    expect(await screen.findByText('This email provider is not accepted. Please use another email address.')).toBeTruthy();
  });

  it('wrong code: red, cleared', async () => {
    sb.verifyOtp.mockResolvedValue({ data: {}, error: { status: 403, code: 'otp_expired', message: 'Token has expired or is invalid' } });
    mount(); await toEmail(); await send();
    await screen.findByText(`We sent it to ${EMAIL}.`);
    typeCode();
    expect(await screen.findByText('That code is wrong or expired.')).toBeTruthy();
    expect(digitsOnScreen()).toBe('');
    expect(screen.queryByTestId('code-try-again')).toBeNull();
  });

  it('500 keeps the digits, never says wrong; Try again re-sends them', async () => {
    // supabase-js reads a 500 as AuthRetryableFetchError with status 500 (checked 2026-12-15): still the other-fault line.
    sb.verifyOtp.mockResolvedValueOnce({ data: {}, error: { name: 'AuthRetryableFetchError', status: 500, message: 'Internal' } });
    mount(); await toEmail(); await send();
    await screen.findByText(`We sent it to ${EMAIL}.`);
    typeCode();
    expect(await screen.findByText('Something went wrong. Please try again.')).toBeTruthy();
    expect(screen.queryByText(/wrong or expired/)).toBeNull();
    expect(digitsOnScreen()).toBe(CODE);
    fireEvent.click(screen.getByTestId('code-try-again'));
    await waitFor(() => expect(api.postTicketCheckout).toHaveBeenCalledTimes(1));
    expect(sb.verifyOtp).toHaveBeenLastCalledWith({ email: EMAIL, token: CODE, type: 'email' });
  });

  it('offline verify: connection line, digits kept, Try again', async () => {
    sb.verifyOtp.mockResolvedValue(offline);
    mount(); await toEmail(); await send();
    await screen.findByText(`We sent it to ${EMAIL}.`);
    typeCode();
    expect(await screen.findByText(NO_SIGNAL)).toBeTruthy();
    expect(digitsOnScreen()).toBe(CODE);
    expect(screen.getByTestId('code-try-again')).toBeTruthy();
  });

  it('rate-limited verify: digits kept, not red, no Try again', async () => {
    sb.verifyOtp.mockResolvedValue({ data: {}, error: { status: 429, message: 'x' } });
    mount(); await toEmail(); await send();
    await screen.findByText(`We sent it to ${EMAIL}.`);
    typeCode();
    expect(await screen.findByText('Too many tries. Wait a minute, then try again.')).toBeTruthy();
    expect(digitsOnScreen()).toBe(CODE);
    expect(screen.queryByTestId('code-try-again')).toBeNull();
  });

  it('late send success after Back: no screen change, but remembered; Continue opens the code card', async () => {
    let resolve!: (v: unknown) => void;
    sb.signInWithOtp.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    mount(); await toEmail(); await send();
    fireEvent.click(screen.getByText('Back to tickets'));
    await act(async () => { resolve(ok); });
    expect(screen.queryByText(`We sent it to ${EMAIL}.`)).toBeNull();
    expect(api.postTicketCheckout).not.toHaveBeenCalled();
    expect(JSON.parse(sessionStorage.getItem(CODE_STEP_KEY) ?? 'null')).toMatchObject({ email: EMAIL, mode: 'tickets' });
    fireEvent.click(screen.getByTestId('picker-continue'));
    await screen.findByText(`We sent it to ${EMAIL}.`);
    expect(sb.signInWithOtp).toHaveBeenCalledTimes(1);
  });

  it('late send success after phone Back is remembered too', async () => {
    let resolve!: (v: unknown) => void;
    sb.signInWithOtp.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    mount(); await toEmail(); await send();
    pop();
    await act(async () => { resolve(ok); });
    expect(JSON.parse(sessionStorage.getItem(CODE_STEP_KEY) ?? 'null')).toMatchObject({ email: EMAIL });
  });

  it('late resend success after Change email is not remembered', async () => {
    await toStaleCard();
    let resolve!: (v: unknown) => void;
    sb.signInWithOtp.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    fireEvent.click(screen.getByText('Send a new code'));
    fireEvent.click(screen.getByText('Change email'));
    await act(async () => { resolve(ok); });
    expect(sessionStorage.getItem(CODE_STEP_KEY)).toBeNull();
    expect(screen.getByLabelText('Email address')).toBeTruthy();
  });

  it('a failed "Send a new code" shows its own line and Try again goes', async () => {
    sb.verifyOtp.mockResolvedValueOnce({ data: {}, error: { status: 500, message: 'Internal' } });
    await toStaleCard();
    typeCode();
    expect(await screen.findByText('Something went wrong. Please try again.')).toBeTruthy();
    sb.signInWithOtp.mockResolvedValueOnce(offline);
    fireEvent.click(screen.getByText('Send a new code'));
    await waitFor(() => expect(screen.getByTestId('code-error').textContent).toBe(NO_SIGNAL));
    expect(screen.queryByTestId('code-try-again')).toBeNull();
  });

  it('"Send a new code" is disabled while a send is running', async () => {
    await toStaleCard();
    sb.signInWithOtp.mockReturnValueOnce(never());
    const btn = screen.getByText('Send a new code') as HTMLButtonElement;
    fireEvent.click(btn);
    expect(btn.disabled).toBe(true);
    fireEvent.click(btn);
    expect(sb.signInWithOtp).toHaveBeenCalledTimes(1);
  });

  it('late verify reply ignored after a timeout; payment started once', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let resolve!: (v: unknown) => void;
    sb.verifyOtp.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    mount(); await toEmail(); await send();
    await screen.findByText(`We sent it to ${EMAIL}.`);
    typeCode();
    await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
    expect(await screen.findByText(NO_SIGNAL)).toBeTruthy();
    fireEvent.click(screen.getByTestId('code-try-again'));
    await waitFor(() => expect(api.postTicketCheckout).toHaveBeenCalledTimes(1));
    await act(async () => { resolve(ok); });
    expect(api.postTicketCheckout).toHaveBeenCalledTimes(1);
  });

  it('send timeout then 429 to the same address opens the code card', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    sb.signInWithOtp.mockReturnValueOnce(never()).mockResolvedValueOnce({ data: {}, error: { status: 429, code: 'over_email_send_rate_limit', message: 'x' } });
    mount(); await toEmail(); await send();
    await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
    expect(await screen.findByText(NO_SIGNAL)).toBeTruthy();
    fireEvent.click(screen.getByText('Continue', { selector: 'button[type="submit"]' }));
    await screen.findByText(`We sent it to ${EMAIL}.`);
    expect(JSON.parse(sessionStorage.getItem(CODE_STEP_KEY) ?? 'null')).toMatchObject({ email: EMAIL });
  });

  it('timed-out send counts for 60 s only: a 429 later stays on the email card', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    sb.signInWithOtp.mockReturnValueOnce(never()).mockResolvedValueOnce({ data: {}, error: { status: 429, code: 'over_email_send_rate_limit', message: 'x' } });
    mount(); await toEmail(); await send();
    await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
    expect(await screen.findByText(NO_SIGNAL)).toBeTruthy();
    await act(async () => { await vi.advanceTimersByTimeAsync(41_000); });
    fireEvent.click(screen.getByText('Continue', { selector: 'button[type="submit"]' }));
    expect(await screen.findByText('Too many codes were asked for. Wait a minute, then try again.')).toBeTruthy();
    expect(screen.queryByText(`We sent it to ${EMAIL}.`)).toBeNull();
    expect(sessionStorage.getItem(CODE_STEP_KEY)).toBeNull();
  });

  it('phone Back while payment is opening is ignored and the card entry is put back', async () => {
    api.postTicketCheckout.mockReturnValue(never());
    mount(); await toEmail(); await send();
    await screen.findByText(`We sent it to ${EMAIL}.`);
    typeCode();
    await screen.findByTestId('picker-opening');
    const push = vi.spyOn(window.history, 'pushState');
    pop();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId('picker-opening')).toBeTruthy();
    expect(push).toHaveBeenCalledWith({ eventTicketsCard: true }, '');
  });

  it('lost verify reply with a session for the typed email goes to payment', async () => {
    sb.verifyOtp.mockResolvedValue(offline);
    sb.getSession.mockResolvedValue({ data: { session: { user: { email: 'Sam@Example.com' } } } });
    mount(); await toEmail(); await send();
    await screen.findByText(`We sent it to ${EMAIL}.`);
    typeCode();
    await waitFor(() => expect(api.postTicketCheckout).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(NO_SIGNAL)).toBeNull();
  });

  it('phone Back from email, from code, then Back again closes', async () => {
    mount(); await toEmail();
    await screen.findByLabelText('Email address');
    pop();
    expect(screen.queryByLabelText('Email address')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('picker-continue'));
    await send();
    await screen.findByText(`We sent it to ${EMAIL}.`);
    pop();
    expect(screen.queryByText(`We sent it to ${EMAIL}.`)).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    pop();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Back link consumes the card entry and does not close', async () => {
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    mount(); await toEmail(); await send();
    await screen.findByText(`We sent it to ${EMAIL}.`);
    fireEvent.click(screen.getByTestId('code-back-to-tickets'));
    expect(back).toHaveBeenCalledTimes(1);
    pop(); // the consumed entry
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId('picker-continue')).toBeTruthy();
    pop(); // a real Back from pick
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Change email leaves no saved step', async () => {
    mount(); await toEmail(); await send();
    await screen.findByText(`We sent it to ${EMAIL}.`);
    fireEvent.click(screen.getByText('Change email'));
    expect(sessionStorage.getItem(CODE_STEP_KEY)).toBeNull();
    expect((screen.getByLabelText('Email address') as HTMLInputElement).value).toBe(EMAIL);
  });

  it('Not you? leaves no saved step', async () => {
    sessionStorage.setItem(CODE_STEP_KEY, JSON.stringify({ email: 'old@example.com', mode: 'tickets', at: Date.now(), wrong: 0 }));
    auth.user = { email: EMAIL }; auth.status = 'ready';
    auth.signOut.mockResolvedValue('signed-out');
    mount();
    fireEvent.click(await screen.findByLabelText('Add one Party'));
    fireEvent.click(screen.getByTestId('picker-not-you-btn'));
    await screen.findByLabelText('Email address');
    expect(sessionStorage.getItem(CODE_STEP_KEY)).toBeNull();
  });
});

describe.each([false, true])('reopen after a reload reuses the history entries (sheet %s)', (sheetOn) => {
  beforeEach(() => { (flags as { eventSheetBar: boolean }).eventSheetBar = sheetOn; });
  afterEach(() => { (flags as { eventSheetBar: boolean }).eventSheetBar = false; });
  it('on the card entry: no push; the card entry is consumed once', async () => {
    window.history.replaceState({ eventTicketsCard: true }, '');
    const push = vi.spyOn(window.history, 'pushState');
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    mount();
    await screen.findByLabelText('Add one Party');
    expect(push).not.toHaveBeenCalled();
    expect(back).toHaveBeenCalledTimes(1);
    pop(); // our own back
    expect(onClose).not.toHaveBeenCalled();
    pop(); // a real Back from the tickets
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('on the tickets entry: no push', async () => {
    window.history.replaceState({ eventTickets: true }, '');
    const push = vi.spyOn(window.history, 'pushState');
    mount();
    await screen.findByLabelText('Add one Party');
    expect(push).not.toHaveBeenCalled();
  });
  it('switch off: still pushes as on main', async () => {
    window.history.replaceState({ eventTicketsCard: true }, '');
    const push = vi.spyOn(window.history, 'pushState');
    mount(false);
    await screen.findByLabelText('Add one Party');
    expect(push).toHaveBeenCalledWith({ eventTickets: true }, '');
  });
});

describe('switch off', () => {
  it('saved step never read or written; Back closes from the email card', async () => {
    const get = vi.spyOn(Storage.prototype, 'getItem');
    const set = vi.spyOn(Storage.prototype, 'setItem');
    sessionStorage.setItem(CODE_STEP_KEY, JSON.stringify({ email: EMAIL, mode: 'tickets', at: Date.now(), wrong: 0 }));
    set.mockClear();
    mount(false); await toEmail(); await send('new@example.com');
    await screen.findByText('We sent it to new@example.com.');
    expect(get.mock.calls.some(([k]) => k === CODE_STEP_KEY)).toBe(false);
    expect(set.mock.calls.some(([k]) => k === CODE_STEP_KEY)).toBe(false);
    expect(screen.queryByTestId('code-back-to-tickets')).toBeNull();
    pop();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
