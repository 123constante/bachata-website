// @vitest-environment jsdom
/** The on-page sign-in box with the real hook behind it: the brief's failure list. No network: supabase.auth is mocked. */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigationType } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installJsdomPolyfills } from './jsdomPolyfills';

const h = vi.hoisted(() => ({
  send: vi.fn(), verify: vi.fn(), swap: vi.fn(), accept: vi.fn(), track: vi.fn(), step: vi.fn(),
  flags: { severalEmails: false, signinHint: true, signinDoors: true },
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { signInWithOtp: h.send, verifyOtp: h.verify } } }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: h.step }));
vi.mock('@/lib/analytics', () => ({ trackAnalyticsEvent: h.track }));
vi.mock('@/lib/accountSwap', () => ({ sessionAfterSwap: h.swap }));
vi.mock('@/lib/termsConsent', async (orig) => ({ ...(await orig<object>()), acceptTerms: h.accept }));
vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));

import SignInDoor, { type SignInDoorProps } from '@/components/auth/SignInDoor';
import { readRaw, rememberCodeStep, write } from '@/lib/codeStep';

const EMAIL = 'ada@example.com';
const WRONG = { data: {}, error: { message: 'Token has expired or is invalid', code: 'otp_expired', status: 403 } };
const OFFLINE = { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 };
const KNOWN = { id: 'u1', email_confirmed_at: '2025-01-01T00:00:00Z', last_sign_in_at: '2026-12-24T00:00:00Z' };
const FRESH = { id: 'u2', email_confirmed_at: '2026-12-24T00:00:00Z', last_sign_in_at: '2026-12-24T00:00:01Z' };

const onChecking = vi.fn();
const onSent = vi.fn();
function Where() {
  const l = useLocation();
  return <p data-testid="where">{`${useNavigationType()} ${l.pathname}${l.search}`}</p>;
}
const ui = (over: Partial<SignInDoorProps> = {}) => (
  <MemoryRouter initialEntries={['/here']}>
    <SignInDoor place="page" title="Enter your email" returnTo="/account/my-tickets" surface="auth_page" onChecking={onChecking} onSent={onSent} {...over} />
    <Where />
  </MemoryRouter>
);
const mount = (over: Partial<SignInDoorProps> = {}) => render(ui(over));
const where = () => screen.getByTestId('where').textContent;
const field = () => screen.getByLabelText('Your email') as HTMLInputElement;
const type = (v = EMAIL) => fireEvent.change(field(), { target: { value: v } });
const submit = () => fireEvent.submit(field().closest('form') as HTMLFormElement);
const boxes = () => screen.getAllByLabelText(/^Digit /) as HTMLInputElement[];
/** Paste and iOS autofill put the whole code in the first box. */
const code = (c: string) => fireEvent.change(boxes()[0], { target: { value: c } });
const typed = () => boxes().map((b) => b.value).join('');
const button = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement;
const says = async (t: string) => waitFor(() => expect(screen.getByRole('alert').textContent).toBe(t));
const toCode = async (over: Partial<SignInDoorProps> = {}) => {
  const view = mount(over);
  type();
  submit();
  await screen.findByText('Check your email');
  return view;
};
const lock = async () => {
  h.verify.mockResolvedValue(WRONG);
  for (const c of ['11111111', '22222222', '33333333']) {
    code(c);
    await waitFor(() => expect(h.verify).toHaveBeenLastCalledWith(expect.objectContaining({ token: c })));
    await screen.findByRole('alert');
  }
};

beforeEach(() => {
  installJsdomPolyfills();
  vi.resetAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  h.flags.severalEmails = false;
  h.send.mockResolvedValue({ error: null });
  h.verify.mockResolvedValue({ data: { user: KNOWN }, error: null });
  h.accept.mockResolvedValue(true);
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('the email step', () => {
  it('sends once for a cleaned address, creating the account when there is none, with the return in the link', async () => {
    mount();
    type(' Ada@Example.com ');
    submit();
    submit();
    await screen.findByText('Check your email');
    expect(h.send).toHaveBeenCalledTimes(1);
    const [{ email, options }] = h.send.mock.calls[0];
    expect([email, options.shouldCreateUser, options.data]).toEqual([EMAIL, true, undefined]);
    expect(options.emailRedirectTo).toContain('/auth/callback?mode=signin&returnTo=%2Faccount%2Fmy-tickets');
    expect(onSent).toHaveBeenCalledTimes(1);
    expect(where()).toBe('POP /here');
  });

  it.each([
    ['an address that is not one', 'ada@', null, 'Enter a valid email, like name@example.com.'],
    ['a failed send', EMAIL, { status: 500, message: 'boom' }, 'We couldn\u2019t send the email. Try again.'],
    ['a rate limit', EMAIL, { status: 429, message: 'email rate limit exceeded' }, 'Too many emails. Wait a minute, then try again.'],
    ['a refused provider', EMAIL, { status: 403, message: 'Sign-up with this email provider is not accepted. Please use another email.' }, 'Sign-up with this email provider is not accepted. Please use another email.'],
    ['an invite-only refusal', EMAIL, { status: 403, message: 'Sign-up is limited to approved organisers.' }, 'We can\'t create an account for this email yet. New accounts are open to invited people for now. Message us and we\'ll add your email, then try again.'],
  ])('says what is wrong and keeps the email: %s', async (_n, address, error, words) => {
    h.send.mockResolvedValue({ error });
    mount({ inviteHelp: (e) => <p>{`help ${e}`}</p> });
    type(address);
    submit();
    await says(words);
    expect(field().value).toBe(address);
    expect(Boolean(screen.queryByText(`help ${EMAIL}`))).toBe(/limited to approved/.test(error?.message ?? ''));
    type(`${address}x`);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says there is no signal when the device is offline', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    h.send.mockResolvedValue({ error: OFFLINE });
    mount();
    type();
    submit();
    await says('No signal. Your email is kept. Try again when you\u2019re back online.');
    expect(field().value).toBe(EMAIL);
  });

  it('stores the role the caller names, and drops an old one when it names none', async () => {
    const first = await toCode({ mode: 'signup', signUpRole: { role: 'organiser', roles: ['dancer', 'organiser'] } });
    expect([localStorage.getItem('pending_profile_role'), localStorage.getItem('pending_role_intent')]).toEqual(['organiser', '["dancer","organiser"]']);
    first.unmount();
    sessionStorage.clear();
    await toCode();
    expect([localStorage.getItem('pending_profile_role'), localStorage.getItem('pending_role_intent')]).toEqual([null, null]);
  });

  it('a tap while the roles load waits, then sends once with the loaded roles', async () => {
    const view = mount({ hold: true, signUpRole: { role: 'dancer', roles: ['dancer'] } });
    type();
    submit();
    expect(button(/Sending/).disabled).toBe(true);
    expect(h.send).not.toHaveBeenCalled();
    view.rerender(ui({ hold: false, signUpRole: { role: 'dancer', roles: ['dancer', 'dj'] } }));
    await screen.findByText('Check your email');
    expect(h.send).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('pending_role_intent')).toBe('["dancer","dj"]');
  });

  it('starts with the last email, except where told not to; shows the notice and the caller\u2019s words', () => {
    localStorage.setItem('auth_last_email', EMAIL);
    const view = mount({ notice: 'That link has run out.', hint: 'A hint', button: 'Go on', reason: 'Why', consent: false });
    expect(field().value).toBe(EMAIL);
    ['That link has run out.', 'A hint', 'Go on', 'Why'].forEach((t) => screen.getByText(t));
    expect(screen.queryByTestId('auth-consent')).toBeNull();
    view.unmount();
    mount({ prefill: false });
    expect(field().value).toBe('');
    screen.getByText('Free, with no password. We email you a code.');
    screen.getByTestId('auth-consent');
  });
});

describe('the code step', () => {
  it.each([['returning', KNOWN, 'Taking you back\u2026'], ['new', FRESH, 'A few quick questions next.']])(
    'a good code (%s) checks once, records the terms, forgets the step and replaces this page', async (route, user, line) => {
      h.verify.mockResolvedValue({ data: { user }, error: null });
      let release = (_: boolean) => {};
      h.accept.mockReturnValue(new Promise<boolean>((r) => { release = r; }));
      await toCode();
      code('12345678');
      code('12345678');
      await screen.findByText(line);
      expect(h.verify).toHaveBeenCalledTimes(1);
      expect(readRaw()).toBeNull();
      expect(h.track).toHaveBeenCalledWith('auth_code_verified', { source: 'auth_page', route });
      await act(async () => release(true));
      await waitFor(() => expect(where()).toBe('REPLACE /auth/callback?mode=signin&returnTo=%2Faccount%2Fmy-tickets'));
      expect(sessionStorage.getItem('terms_recorded_this_signup')).toBe('1');
      expect(onChecking.mock.calls).toEqual([[true]]);
    });

  it('records no terms where no Terms line was shown', async () => {
    await toCode({ consent: false });
    code('12345678');
    await waitFor(() => expect(where()).toContain('/auth/callback'));
    expect(h.accept).not.toHaveBeenCalled();
  });

  it('counts wrong codes down, keeps the digits, then locks until a new code is sent', async () => {
    h.verify.mockResolvedValue(WRONG);
    await toCode();
    code('11111111');
    await says('That code is not right. Check the latest email. 2 tries left.');
    expect(typed()).toBe('11111111');
    expect(onChecking).toHaveBeenLastCalledWith(false);
    code('22222222');
    await says('That code is not right. Check the latest email. 1 try left.');
    code('33333333');
    await says('Too many tries. Send a new code to carry on.');
    expect(boxes()[0].disabled).toBe(true);
    // B44: the mail server refuses a second email inside the minute, so the button counts it down.
    expect((screen.getByRole('button', { name: /^Send a new code in \d+s$/ }) as HTMLButtonElement).disabled).toBe(true);
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 61_000);
    await screen.findByRole('button', { name: 'Send a new code' }, { timeout: 3000 });
    fireEvent.click(button('Send a new code'));
    await waitFor(() => expect(h.send).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(boxes()[0].disabled).toBe(false));
    expect(typed()).toBe('');
  });

  it('a reload opens the code step for the same email, nothing re-sent, and the lock holds', async () => {
    const view = await toCode();
    await lock();
    view.unmount();
    mount();
    screen.getByText(EMAIL);
    await says('Too many tries. Send a new code to carry on.');
    expect(h.send).toHaveBeenCalledTimes(1);
  });

  it('"Use a different email" forgets the step; the same address again reopens it, lock and all', async () => {
    await toCode();
    await lock();
    fireEvent.click(button('Use a different email'));
    expect(readRaw()).toBeNull();
    type();
    submit();
    await says('Too many tries. Send a new code to carry on.');
    expect(h.send).toHaveBeenCalledTimes(1);
  });

  it('says when the code has run out', async () => {
    h.verify.mockResolvedValue(WRONG);
    await toCode();
    const step = readRaw()!;
    cleanup();
    write({ ...step, at: Date.now() - 9 * 60_000 });
    vi.spyOn(Date, 'now').mockReturnValue(step.at + 60_000);
    mount();
    vi.spyOn(Date, 'now').mockReturnValue(step.at + 3_600_001);
    code('12345678');
    await says('This code has run out. Codes last a few minutes.');
  });

  it('a check that got no answer keeps the code and can be tried again', async () => {
    h.verify.mockResolvedValueOnce({ data: {}, error: OFFLINE });
    await toCode();
    code('12345678');
    await says('We could not check that code. Please try again.');
    expect(typed()).toBe('12345678');
    fireEvent.click(button('Try again'));
    await waitFor(() => expect(where()).toContain('/auth/callback'));
  });

  it('cannot send again inside 60 seconds; a refused resend says so', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await toCode();
    expect(button(/^Send again in \d+s$/).disabled).toBe(true);
    for (let i = 0; i < 61; i += 1) act(() => { vi.advanceTimersByTime(1000); });
    h.send.mockResolvedValue({ error: { status: 429, message: 'email rate limit exceeded' } });
    fireEvent.click(button('Send it again'));
    fireEvent.click(button(/Send/));
    await says('Too many emails. Wait a minute, then try again.');
    expect(h.send).toHaveBeenCalledTimes(2);
    expect(button(/^Send again in \d+s$/).disabled).toBe(true);
  });

  it('a good code whose account move failed goes back to the email and never leaves', async () => {
    h.flags.severalEmails = true;
    h.swap.mockResolvedValue(null);
    await toCode();
    code('12345678');
    await screen.findByLabelText('Your email');
    expect([where(), readRaw()]).toEqual(['POP /here', null]);
    expect(onChecking).toHaveBeenLastCalledWith(false);
  });

  it('works with storage blocked', async () => {
    const blocked = () => { throw new Error('blocked'); };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked);
    await toCode();
    code('12345678');
    await waitFor(() => expect(where()).toContain('/auth/callback'));
  });

  it('a saved step of the other mode is not reopened', () => {
    rememberCodeStep(EMAIL, 'signup');
    mount();
    field();
  });
});
