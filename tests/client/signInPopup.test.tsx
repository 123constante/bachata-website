// @vitest-environment jsdom
/** The sign-in popup with the real hook behind the drawn box: the brief's failure list. No network: supabase.auth is mocked. */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installJsdomPolyfills } from './jsdomPolyfills';

const h = vi.hoisted(() => ({
  user: null as null | Record<string, unknown>, listeners: new Set<() => void>(),
  send: vi.fn(), verify: vi.fn(), swap: vi.fn(), accept: vi.fn(), track: vi.fn(),
  flags: { severalEmails: false, signinHint: true, signinPopup: true },
}));
vi.mock('@/hooks/useAuth', async () => {
  const { useSyncExternalStore } = await import('react');
  return { useAuth: () => ({ user: useSyncExternalStore((fn) => { h.listeners.add(fn); return () => h.listeners.delete(fn); }, () => h.user) }) };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { signInWithOtp: h.send, verifyOtp: h.verify } } }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/lib/analytics', () => ({ trackAnalyticsEvent: h.track }));
vi.mock('@/lib/accountSwap', () => ({ sessionAfterSwap: h.swap }));
vi.mock('@/lib/termsConsent', async (orig) => ({ ...(await orig<object>()), acceptTerms: h.accept }));
vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));

import SignInPopup, { type SignInPopupProps } from '@/components/auth/SignInPopup';
import { nightCard } from '@/components/auth/signInNight';
import { readRaw, rememberCodeStep, write } from '@/lib/codeStep';

const EMAIL = 'ada@example.com';
const WRONG = { data: {}, error: { message: 'Token has expired or is invalid', code: 'otp_expired', status: 403 } };
const OFFLINE = { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 };
const KNOWN = { id: 'u1', email_confirmed_at: '2025-01-01T00:00:00Z', last_sign_in_at: '2026-12-24T00:00:00Z' };
const FRESH = { id: 'u2', email_confirmed_at: '2026-12-24T00:00:00Z', last_sign_in_at: '2026-12-24T00:00:01Z' };
const signIn = (user: Record<string, unknown> | null) => { h.user = user; h.listeners.forEach((fn) => fn()); };

const on = { onRemember: vi.fn(), onClose: vi.fn(), onSignedIn: vi.fn(), onSignedInElsewhere: vi.fn() };
const mount = (over: Partial<SignInPopupProps> = {}) => render(<SignInPopup door="going" returnTo="/event/x?d=1" {...on} {...over} />);
const field = () => screen.getByLabelText('Your email') as HTMLInputElement;
const type = (v = EMAIL) => fireEvent.change(field(), { target: { value: v } });
const submit = () => fireEvent.submit(field().closest('form') as HTMLFormElement);
const boxes = () => screen.getAllByLabelText(/^Digit /) as HTMLInputElement[];
/** Paste and iOS autofill put the whole code in the first box. */
const code = (c: string) => fireEvent.change(boxes()[0], { target: { value: c } });
const toCode = async (over: Partial<SignInPopupProps> = {}) => {
  const view = mount(over);
  type();
  submit();
  await screen.findByText('Check your email');
  return view;
};
const button = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement;
const says = async (t: string) => expect((await screen.findByRole('alert')).textContent).toBe(t);

beforeEach(() => {
  installJsdomPolyfills();
  vi.resetAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  h.user = null;
  Object.assign(h.flags, { severalEmails: false });
  h.send.mockResolvedValue({ error: null });
  h.verify.mockImplementation(async () => { signIn(KNOWN); return { data: { user: KNOWN }, error: null }; });
  h.accept.mockResolvedValue(true);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('email step', () => {
  it('sends with createUser, the return and the door, remembers the tap BEFORE the send, and drops an old role', async () => {
    localStorage.setItem('pending_profile_role', 'organiser');
    localStorage.setItem('pending_role_intent', '["organiser"]');
    h.send.mockImplementation(async () => { expect(on.onRemember).toHaveBeenCalledTimes(1); return { error: null }; });
    mount({ door: 'fest' });
    type(' Ada@Example.com ');
    submit();
    await screen.findByText('Check your email');
    const [{ email, options }] = h.send.mock.calls[0];
    expect([email, options.shouldCreateUser]).toEqual([EMAIL, true]);
    expect(new URL(options.emailRedirectTo).searchParams.get('returnTo')).toBe('/event/x?d=1');
    expect(h.track.mock.calls).toEqual([['auth_code_send_clicked', { source: 'popup_fest', route: 'unknown' }]]);
    expect(localStorage.getItem('pending_profile_role')).toBeNull();
    expect(localStorage.getItem('pending_role_intent')).toBeNull();
    expect(localStorage.getItem('auth_last_email')).toBe(EMAIL);
  });

  it('on an event address both the link and the typed code carry the FULL address', async () => {
    const origin = 'https://summerparty.bachatacalendar.co.uk';
    vi.stubGlobal('location', { ...window.location, origin });
    await toCode({ returnTo: '/?d=1' });
    code('12345678');
    await waitFor(() => expect(on.onSignedIn).toHaveBeenCalled());
    const back = (href: string) => new URL(href, origin).searchParams.get('returnTo');
    expect(back(h.send.mock.calls[0][0].options.emailRedirectTo)).toBe(`${origin}/?d=1`);
    expect(back(on.onSignedIn.mock.calls[0][0])).toBe(`${origin}/?d=1`);
  });

  it.each([
    ['send fails', { status: 500, message: 'boom' }, true, 'We couldn\u2019t send the email. Try again.'],
    ['offline', OFFLINE, false, 'No signal. Your email is kept. Try again when you\u2019re back online.'],
    ['rate limit', { status: 429, message: 'over_email_send_rate_limit' }, true, 'Too many emails. Wait a minute, then try again.'],
    ['refused provider', { status: 403, message: 'Sign-up with this email provider is not accepted. Please use another email.' }, true, 'Sign-up with this email provider is not accepted. Please use another email.'],
    ['not invited', { status: 403, message: 'Sign-up is limited to approved organisers.' }, true, 'We can\'t create an account for this email yet. New accounts are open to invited people for now. Message us and we\'ll add your email, then try again.'],
  ])('%s: says so, keeps the email, and can be sent again', async (_n, error, online, words) => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
    h.send.mockResolvedValueOnce({ error });
    mount();
    type();
    field().focus();
    submit();
    // Never disabled: that would drop the focus, and Enter would do nothing after the error.
    expect([field().disabled, field().readOnly]).toEqual([false, true]);
    await says(words);
    expect(document.activeElement).toBe(field());
    expect(field().value).toBe(EMAIL);
    submit();
    await screen.findByText('Check your email');
  });

  it('a bad address is refused here, and a double tap sends one email', async () => {
    mount();
    type('ada@');
    submit();
    await says('Enter a valid email, like name@example.com.');
    expect(h.send).not.toHaveBeenCalled();
    type();
    submit();
    submit();
    await screen.findByText('Check your email');
    expect(h.send).toHaveBeenCalledTimes(1);
  });

  it('closed while sending, then another door: the second waits, reuses that code, and never sends at once', async () => {
    let land = (_: unknown) => {};
    h.send.mockImplementationOnce(() => new Promise((r) => { land = r; }));
    const first = mount();
    type();
    submit();
    fireEvent.click(button('Close'));
    expect(on.onClose).toHaveBeenCalledTimes(1);
    first.unmount();
    mount({ door: 'level', answer: 'Strong' });
    screen.getByText('Your answer, Strong, is kept for you.');
    type();
    submit();
    expect(h.send).toHaveBeenCalledTimes(1);
    await act(async () => land({ error: null }));
    await screen.findByText('Check your email');
    expect(h.send).toHaveBeenCalledTimes(1);
  });

  it('after a reload the same email opens its code box: nothing re-sent, the lock and the wait are kept', async () => {
    write({ email: EMAIL, mode: 'signin', at: Date.now() - 20_000, wrong: 2 });
    localStorage.setItem('auth_last_email', EMAIL);
    mount();
    expect(field().value).toBe(EMAIL);
    submit();
    await screen.findByText('Check your email');
    expect(h.send).not.toHaveBeenCalled();
    expect(button(/^Send again in (39|40)s$/).disabled).toBe(true);
    h.verify.mockResolvedValue(WRONG);
    code('11111111');
    await says('Too many tries. Send a new code to carry on.');
  });

  it('a locked code stays locked through "Use a different email" and back', async () => {
    write({ email: EMAIL, mode: 'signin', at: Date.now(), wrong: 3 });
    await toCode();
    await says('Too many tries. Send a new code to carry on.');
    fireEvent.click(button('Use a different email'));
    submit();
    await says('Too many tries. Send a new code to carry on.');
    expect(boxes()[0].disabled).toBe(true);
  });
});

describe('code step', () => {
  it('a good code (autofill): terms, the finishing step, one hand-over, no code left to reopen', async () => {
    let done = (_: boolean) => {};
    h.accept.mockImplementation(() => new Promise<boolean>((r) => { done = r; }));
    await toCode();
    code('12345678');
    code('12345678');
    await screen.findByText('You\u2019re in');
    screen.getByText('Taking you back\u2026');
    expect(readRaw()).toBeNull();
    // A close now would strand a signed-in person half way.
    fireEvent.click(button('Close'));
    expect(on.onClose).not.toHaveBeenCalled();
    await act(async () => done(true));
    expect(h.verify).toHaveBeenCalledTimes(1);
    expect(on.onSignedIn.mock.calls).toEqual([['/auth/callback?mode=signin&returnTo=%2Fevent%2Fx%3Fd%3D1']]);
    expect(on.onSignedInElsewhere).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('terms_recorded_this_signup')).toBe('1');
    expect(h.track).toHaveBeenLastCalledWith('auth_code_verified', { source: 'popup_going', route: 'returning' });
  });

  it('a new account is counted as new and is told that questions come next', async () => {
    h.verify.mockResolvedValue({ data: { user: FRESH }, error: null });
    await toCode();
    code('12345678');
    await screen.findByText('A few quick questions next, then back to the event.');
    expect(h.track).toHaveBeenLastCalledWith('auth_code_verified', { source: 'popup_going', route: 'new' });
  });

  it('wrong, wrong, locked: counts down, keeps the digits, never checks the same code twice, then a new code opens it', async () => {
    h.verify.mockResolvedValue(WRONG);
    await toCode();
    code('11111111');
    await says('That code is not right. Check the latest email. 2 tries left.');
    await act(async () => code('11111111'));
    expect(h.verify).toHaveBeenCalledTimes(1);
    expect(boxes()[0].value).toBe('1');
    code('22222222');
    await says('That code is not right. Check the latest email. 1 try left.');
    code('33333333');
    await says('Too many tries. Send a new code to carry on.');
    expect(boxes()[0].disabled).toBe(true);
    // B44: the mail server refuses a second email inside the minute, so the button counts it down.
    expect((screen.getByRole('button', { name: /^Send a new code in \d+s$/ }) as HTMLButtonElement).disabled).toBe(true);
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 61_000);
    await screen.findByRole('button', { name: 'Send a new code' }, { timeout: 3000 });
    h.send.mockResolvedValueOnce({ error: { status: 500, message: 'boom' } });
    fireEvent.click(button('Send a new code'));
    await says('We couldn\u2019t send the email. Try again.');
    expect(boxes()[0].disabled).toBe(true);
    fireEvent.click(button('Send a new code'));
    await waitFor(() => expect(boxes()[0].disabled).toBe(false));
    expect(boxes()[0].value).toBe('');
  });

  it('a run-out code says so and can be replaced at once', async () => {
    rememberCodeStep(EMAIL, 'signin', Date.now() - 9 * 60_000);
    await toCode();
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60 * 60_000);
    h.verify.mockResolvedValue(WRONG);
    code('11111111');
    await says('This code has run out. Codes last a few minutes.');
    expect(button('Send it again').disabled).toBe(false);
  });

  it('no verdict (no signal): the code stays and Try again checks it', async () => {
    h.verify.mockResolvedValueOnce({ data: {}, error: OFFLINE });
    await toCode();
    code('12345678');
    await says('We could not check that code. Please try again.');
    expect(boxes().map((b) => b.value).join('')).toBe('12345678');
    fireEvent.click(button('Try again'));
    await waitFor(() => expect(on.onSignedIn).toHaveBeenCalledTimes(1));
  });

  it('inside 60 seconds a resend is not possible', async () => {
    await toCode();
    expect(button(/^Send again in \d+s$/).disabled).toBe(true);
  });

  it('closing forgets the tap; signing in with storage blocked still works', async () => {
    const blocked = () => { throw new Error('blocked'); };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked);
    await toCode();
    code('12345678');
    await waitFor(() => expect(on.onSignedIn).toHaveBeenCalledTimes(1));
  });
});

describe('sessions and account swaps', () => {
  it('signed in in another tab, or by the emailed link: the box goes, the tap is kept', async () => {
    await toCode();
    act(() => signIn(KNOWN));
    await waitFor(() => expect(on.onSignedInElsewhere).toHaveBeenCalledTimes(1));
    expect(on.onClose).not.toHaveBeenCalled();
    expect(on.onSignedIn).not.toHaveBeenCalled();
  });

  it('a second email waits for the swap, then keeps the tap again under the main account', async () => {
    h.flags.severalEmails = true;
    let swapped = (_: unknown) => {};
    h.swap.mockImplementation(() => new Promise((r) => { swapped = r; }));
    h.verify.mockImplementation(async () => { signIn(FRESH); return { data: { user: FRESH }, error: null }; });
    await toCode();
    code('12345678');
    await waitFor(() => expect(h.swap).toHaveBeenCalledTimes(1));
    expect(on.onSignedIn).not.toHaveBeenCalled();
    expect(on.onRemember).toHaveBeenCalledTimes(1);
    await act(async () => swapped({ user: KNOWN }));
    await screen.findByText('Taking you back\u2026');
    expect(on.onRemember).toHaveBeenCalledTimes(2);
    expect(on.onSignedIn).toHaveBeenCalledTimes(1);
  });

  it('a swap that fails closes the box and hands nothing over', async () => {
    h.flags.severalEmails = true;
    h.swap.mockResolvedValue(null);
    await toCode();
    code('12345678');
    await waitFor(() => expect(on.onClose).toHaveBeenCalledTimes(1));
    expect(on.onSignedIn).not.toHaveBeenCalled();
  });
});

describe('night card', () => {
  const N = { name: 'Friday Bachata Social', startsAt: '2027-01-08 20:00:00', endsAt: '2027-01-09T01:00:00+00:00', going: 12 };
  it.each([
    ['full', N, '8pm till 1am \u00b7 12 going'],
    ['nobody going', { ...N, going: 0 }, '8pm till 1am'],
    ['count not known', { ...N, going: null }, '8pm till 1am'],
    ['no end', { ...N, endsAt: null, startsAt: '2027-01-08 20:30:00' }, '8:30pm \u00b7 12 going'],
    ['festival', { ...N, going: null, lastDay: '2027-01-10' }, '8 to 10 January'],
    ['over a month end', { ...N, startsAt: '2027-01-30', lastDay: '2027-02-01' }, '30 January to 1 February \u00b7 12 going'],
    ['a weekend event with no last day given', { ...N, endsAt: '2027-01-10 15:00:00' }, '8 to 10 January \u00b7 12 going'],
    ['one-day festival', { ...N, lastDay: '2027-01-08' }, '8pm till 1am \u00b7 12 going'],
  ])('%s', (_n, night, line) => expect(nightCard(night)?.line).toBe(line));
  it('day and date as stored; no name or date, no card', () => {
    expect(nightCard(N)).toMatchObject({ day: 'Fri', date: 8, name: N.name });
    expect(nightCard({ ...N, name: null })).toBeUndefined();
    expect(nightCard({ ...N, startsAt: null })).toBeUndefined();
  });
});
