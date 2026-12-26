// @vitest-environment jsdom
/**
 * Sign-up poster S2 (flags.dancerSignupPoster): /auth is the email, then the 8-digit code.
 * Flag OFF = today's screens (one test proves it). Flag ON = one send with shouldCreateUser for sign-up
 * and sign-in alike, consent recorded on code entry, and every failure keeps what was typed.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { installJsdomPolyfills } from '../../../tests/client/jsdomPolyfills';

const mocks = vi.hoisted(() => ({
  signInWithOtp: vi.fn(),
  verifyOtp: vi.fn(),
  rpc: vi.fn(),
  lookup: vi.fn(),
  flag: { on: true },
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { signInWithOtp: mocks.signInWithOtp, verifyOtp: mocks.verifyOtp }, rpc: mocks.rpc },
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const actual = await orig<typeof import('@/lib/featureFlags')>();
  const flags = Object.create(actual.flags, { dancerSignupPoster: { get: () => mocks.flag.on } });
  return { ...actual, flags };
});
vi.mock('@/lib/auth-intent', async (orig) => ({
  ...(await orig<typeof import('@/lib/auth-intent')>()),
  checkAccountExistsByEmail: mocks.lookup,
}));
vi.mock('@/lib/analytics', () => ({ trackAnalyticsEvent: vi.fn() }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/components/ui/city-picker', () => ({ CityPicker: () => <div /> }));

import Auth from '@/pages/Auth';
import { OTP_LIFETIME_SECONDS } from '@/lib/auth-otp-routing';
import { posterWrongCodeMessage } from '@/components/MagicLinkConfirmation';

const renderAuth = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/auth" element={<Auth />} />
        <Route path="/auth/callback" element={<p data-testid="callback">callback</p>} />
      </Routes>
    </MemoryRouter>,
  );

const sendButton = () => screen.getByRole('button', { name: /send my code|sending|still sending/i }) as HTMLButtonElement;
const box = () => screen.getByLabelText('8-digit code') as HTMLInputElement;

const typeEmail = async (user: ReturnType<typeof userEvent.setup>, value = 'ada@example.com') => {
  await user.type(await screen.findByLabelText('Email'), value);
};

const reachCode = async (url = '/auth?mode=signin') => {
  const user = userEvent.setup();
  renderAuth(url);
  await typeEmail(user);
  await user.click(sendButton());
  await screen.findByText('Check your email');
  return user;
};

/** The nth wrong code (1-based): a different full code each time. */
const typeWrong = async (nth: number) => {
  await waitFor(() => expect(box().readOnly).toBe(false));
  fireEvent.change(box(), { target: { value: String(nth).repeat(8) } });
  await waitFor(() => expect(mocks.verifyOtp).toHaveBeenCalledTimes(nth));
};

beforeEach(() => {
  installJsdomPolyfills();
  document.elementFromPoint = () => null;
  localStorage.clear();
  sessionStorage.clear();
  mocks.flag.on = true;
  mocks.signInWithOtp.mockReset().mockResolvedValue({ error: null });
  mocks.verifyOtp.mockReset().mockResolvedValue({ error: null });
  mocks.rpc.mockReset().mockResolvedValue({ data: null, error: null });
  mocks.lookup.mockReset().mockResolvedValue('unknown');
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('flag OFF is today', () => {
  it('sign-in keeps its own form, sends without creating a user, and looks the account up', async () => {
    mocks.flag.on = false;
    mocks.lookup.mockResolvedValue('existing');
    const user = userEvent.setup();
    renderAuth('/auth?mode=signin');
    expect(screen.queryByTestId('poster-frame')).toBeNull();
    await typeEmail(user);
    await user.click(screen.getByRole('button', { name: /email me a sign-in link/i }));
    await waitFor(() => expect(mocks.signInWithOtp).toHaveBeenCalledTimes(1));
    expect(mocks.signInWithOtp.mock.calls[0][0].options.shouldCreateUser).toBe(false);
    expect(mocks.lookup).toHaveBeenCalled();
    expect(screen.queryByTestId('poster-frame')).toBeNull();
  });
});

describe('flag ON: the email screen', () => {
  it('is email only, the send button waits for a valid email and says why', async () => {
    const user = userEvent.setup();
    renderAuth('/auth?mode=signup');
    expect(await screen.findByText('Enter your email')).toBeTruthy();
    expect(screen.queryByText(/what do you do/i)).toBeNull();
    expect(screen.getByText('Enter your email to continue.')).toBeTruthy();
    expect(sendButton().disabled).toBe(true);
    expect(screen.getByTestId('auth-consent').textContent).toBe('By continuing you accept our Terms and Privacy.');
    expect(screen.queryByRole('checkbox')).toBeNull();
    await typeEmail(user);
    expect(sendButton().disabled).toBe(false);
  });

  it.each(['/auth?mode=signup', '/auth?mode=signin'])('%s: one send, shouldCreateUser true, no profile data, no account lookup', async (url) => {
    await reachCode(url);
    expect(mocks.signInWithOtp).toHaveBeenCalledTimes(1);
    const { email, options } = mocks.signInWithOtp.mock.calls[0][0];
    expect(email).toBe('ada@example.com');
    expect(options.shouldCreateUser).toBe(true);
    expect(options.data).toBeUndefined();
    expect(mocks.lookup).not.toHaveBeenCalled();
    expect(screen.getByText('Already have an account? Use the email you signed up with.')).toBeTruthy();
  });

  it('a ?userType pre-tick still goes into localStorage as today (sign-up)', async () => {
    await reachCode('/auth?mode=signup&userType=organiser');
    expect(localStorage.getItem('pending_profile_role')).toBe('organiser');
    expect(JSON.parse(localStorage.getItem('pending_role_intent') ?? localStorage.getItem(Object.keys(localStorage).find((k) => k.includes('intent')) ?? '') ?? '[]')).toContain('organiser');
  });

  it('remembers the last used email', async () => {
    await reachCode();
    cleanup();
    sessionStorage.clear();
    renderAuth('/auth?mode=signin');
    expect(((await screen.findByLabelText('Email')) as HTMLInputElement).value).toBe('ada@example.com');
  });
});

describe('flag ON: send failures keep the email', () => {
  it('offline: keeps the email and the button retries', async () => {
    mocks.signInWithOtp.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const user = userEvent.setup();
    renderAuth('/auth?mode=signin');
    await typeEmail(user);
    await user.click(sendButton());
    expect(await screen.findByText(/couldn.t send your email/i)).toBeTruthy();
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('ada@example.com');
    expect(sendButton().disabled).toBe(false);
    await user.click(sendButton());
    await screen.findByText('Check your email');
    expect(mocks.signInWithOtp).toHaveBeenCalledTimes(2);
  });

  it('5xx: same, email kept, retry offered', async () => {
    mocks.signInWithOtp.mockResolvedValueOnce({ error: { status: 503, message: 'Service unavailable' } });
    const user = userEvent.setup();
    renderAuth('/auth?mode=signup');
    await typeEmail(user);
    await user.click(sendButton());
    expect(await screen.findByText(/couldn.t send your email/i)).toBeTruthy();
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('ada@example.com');
    expect(sendButton().disabled).toBe(false);
  });

  it('429: wait text, "Send my code" stays live (the mockup keeps it live; a resend gets the same answer)', async () => {
    mocks.signInWithOtp.mockResolvedValueOnce({ error: { status: 429, message: 'email rate limit exceeded' } });
    const user = userEvent.setup();
    renderAuth('/auth?mode=signin');
    await typeEmail(user);
    await user.click(sendButton());
    expect(await screen.findByText('Too many emails just now. Wait a few minutes, then try again.')).toBeTruthy();
    expect(sendButton().disabled).toBe(false);
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('ada@example.com');
  });

  it('403: invite only, with WhatsApp and Request access', async () => {
    mocks.signInWithOtp.mockResolvedValueOnce({ error: { status: 403, message: 'Sign-up is limited to approved organisers.' } });
    const user = userEvent.setup();
    renderAuth('/auth?mode=signin');
    await typeEmail(user);
    await user.click(sendButton());
    expect(await screen.findByText('Sign-up is by invite for this email.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Message us on WhatsApp' })).toBeTruthy();
    expect(screen.getByTestId('request-access-open')).toBeTruthy();
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('ada@example.com');
  });

  it('sign-ups disabled (422): says so, stays on the email screen, no switch to another tab', async () => {
    mocks.signInWithOtp.mockResolvedValueOnce({ error: { status: 422, code: 'otp_disabled', message: 'Signups not allowed for otp' } });
    const user = userEvent.setup();
    renderAuth('/auth?mode=signin');
    await typeEmail(user);
    await user.click(sendButton());
    expect(await screen.findByText(/can.t create new accounts right now/i)).toBeTruthy();
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('ada@example.com');
  });
});

/** The locked or run-out button, once the minute since the last email is over. */
const afterTheMinute = async () => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 61_000);
  return await screen.findByRole('button', { name: 'Send a new code' }, { timeout: 3000 }) as HTMLButtonElement;
};

describe('flag ON: the code screen', () => {
  it('the 8th digit submits by itself, records the consent, and hands over to the callback', async () => {
    await reachCode('/auth?mode=signup');
    expect(screen.getByText('Sign me in')).toBeTruthy();
    expect((screen.getByText('Sign me in') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Entering the code confirms you agree to our', { exact: false })).toBeTruthy();
    fireEvent.change(box(), { target: { value: '12345678' } });
    await screen.findByTestId('callback');
    expect(mocks.verifyOtp).toHaveBeenCalledWith({ email: 'ada@example.com', token: '12345678', type: 'email' });
    expect(mocks.rpc).toHaveBeenCalledWith('accept_terms_v1', expect.objectContaining({ p_kind: 'terms_privacy' }));
    expect(sessionStorage.getItem('terms_recorded_this_signup')).toBe('1');
  });

  it('sign-in records the acceptance too, with no card in the way', async () => {
    await reachCode('/auth?mode=signin');
    fireEvent.change(box(), { target: { value: '12345678' } });
    await screen.findByTestId('callback');
    expect(mocks.rpc).toHaveBeenCalledWith('accept_terms_v1', expect.anything());
  });

  it('a failed or throwing record never blocks sign-in and leaves no marker, so the callback retries', async () => {
    mocks.rpc.mockRejectedValue(new Error('network down'));
    await reachCode('/auth?mode=signup');
    fireEvent.change(box(), { target: { value: '12345678' } });
    await screen.findByTestId('callback');
    expect(sessionStorage.getItem('terms_recorded_this_signup')).toBeNull();
  });

  it('wrong codes count down from the live limit, then lock; a locked box never sends a fourth', async () => {
    mocks.verifyOtp.mockResolvedValue({ error: { message: 'Token has expired or is invalid' } });
    await reachCode();
    await typeWrong(1);
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(posterWrongCodeMessage(2)));
    expect(posterWrongCodeMessage(2)).toBe('That code is not right. 2 tries left.');
    // Mockup: "Sign me in" stays red (live) on the refused code and there is no hint line under it.
    expect((screen.getByRole('button', { name: 'Sign me in' }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.queryByText('Enter the code to continue.')).toBeNull();
    // Pressing it on the same refused code does not send that code again.
    fireEvent.click(screen.getByRole('button', { name: 'Sign me in' }));
    expect(mocks.verifyOtp).toHaveBeenCalledTimes(1);
    await typeWrong(2);
    await typeWrong(3);
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Too many tries. Send a new code to carry on.'));
    expect(box().readOnly).toBe(true);
    expect(mocks.verifyOtp).toHaveBeenCalledTimes(3);
    // B44: refused by the mail server inside the minute, so it counts down first.
    expect((screen.getByRole('button', { name: /^Send a new code in \d+s$/ }) as HTMLButtonElement).disabled).toBe(true);
    const again = await afterTheMinute();
    expect(again.disabled).toBe(false);
    expect(screen.getByRole('button', { name: 'Use a different email' })).toBeTruthy();
    fireEvent.click(again);
    await waitFor(() => expect(mocks.signInWithOtp).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(box().readOnly).toBe(false));
  });

  it('an old code says it has run out and offers a new one', async () => {
    mocks.verifyOtp.mockResolvedValue({ error: { message: 'Token has expired or is invalid', code: 'otp_expired' } });
    await reachCode();
    const t0 = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(t0 + (OTP_LIFETIME_SECONDS + 1) * 1000);
    fireEvent.change(box(), { target: { value: '12345678' } });
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('This code has run out. Codes last a few minutes.'));
    expect(screen.getByRole('button', { name: 'Send a new code' })).toBeTruthy();
    expect(box().readOnly).toBe(true);
  });

  it('a reload within 10 minutes restores the code step', async () => {
    await reachCode();
    cleanup();
    renderAuth('/auth?mode=signin');
    expect(await screen.findByText('Check your email')).toBeTruthy();
    expect(box()).toBeTruthy();
  });

  it('"Use a different email" returns to the email screen with the email kept', async () => {
    const user = await reachCode();
    await user.click(screen.getByRole('button', { name: 'Use a different email' }));
    expect(((await screen.findByLabelText('Email')) as HTMLInputElement).value).toBe('ada@example.com');
  });
});

describe('flag ON: S2 fix round 1', () => {
  it('the poster CSS is scoped to the /auth root, so the dancer app (data-look) is not restyled', () => {
    const css = readFileSync(resolve(__dirname, '../authPoster.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@import [^;]*;/g, ''); // the font @import is not a selector
    const selectors = css.split('{').slice(0, -1).map((chunk) => chunk.split('}').pop() ?? '');
    for (const group of selectors) {
      for (const sel of group.split(',')) {
        expect(sel.trim().startsWith('.ap[data-look="poster"]')).toBe(true);
      }
    }
    expect(css).toMatch(/\.ap-tc \{[^}]*margin: 6px 0;/);
    expect(css).toMatch(/\.ap-f \+ \.ap-tc \{[^}]*margin-bottom: 18px/);
    expect(css).toMatch(/\.ap-q \{[^}]*min-height: 38px;[^}]*padding: 1px 6px/);
  });

  it('a refused code is never sent again: the button stays live (mockup) but does nothing until the digits change', async () => {
    mocks.verifyOtp.mockResolvedValue({ error: { message: 'Token has expired or is invalid' } });
    await reachCode();
    await typeWrong(1);
    const go = () => screen.getByRole('button', { name: 'Sign me in' }) as HTMLButtonElement;
    await waitFor(() => expect(go().disabled).toBe(false));
    fireEvent.click(go());
    expect(mocks.verifyOtp).toHaveBeenCalledTimes(1);
    fireEvent.change(box(), { target: { value: '12345678' } });
    await waitFor(() => expect(mocks.verifyOtp).toHaveBeenCalledTimes(2));
  });

  it('a failed "Send a new code" is shown on a locked box', async () => {
    mocks.verifyOtp.mockResolvedValue({ error: { message: 'Token has expired or is invalid' } });
    await reachCode();
    await typeWrong(1);
    await typeWrong(2);
    await typeWrong(3);
    mocks.signInWithOtp.mockResolvedValue({ error: { message: 'Failed to fetch', status: 0 } });
    fireEvent.click(await afterTheMinute());
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/couldn.t send your email/i));
  });

  it('a 429 on "Send a new code" shows the reason and keeps the button off', async () => {
    mocks.verifyOtp.mockResolvedValue({ error: { message: 'Token has expired or is invalid' } });
    await reachCode();
    await typeWrong(1);
    await typeWrong(2);
    await typeWrong(3);
    mocks.signInWithOtp.mockResolvedValue({ error: { message: 'rate limit', status: 429, code: 'over_email_send_rate_limit' } });
    fireEvent.click(await afterTheMinute());
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/too many/i));
    expect((screen.getByRole('button', { name: /send a new code/i }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('a pasted "1234 5678" is read as 8 digits, and the box keeps focus after a wrong code', async () => {
    mocks.verifyOtp.mockResolvedValue({ error: { message: 'Token has expired or is invalid' } });
    await reachCode();
    expect(box().getAttribute('maxlength')).toBeNull();
    box().focus();
    fireEvent.change(box(), { target: { value: '1234 5678' } });
    await waitFor(() => expect(mocks.verifyOtp).toHaveBeenCalledTimes(1));
    expect(mocks.verifyOtp.mock.calls[0][0].token).toBe('12345678');
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(posterWrongCodeMessage(2)));
    expect(box().disabled).toBe(false);
    expect(document.activeElement).toBe(box());
  });

  it('a ?userType link keeps its role for a new account sent in sign-in mode', async () => {
    await reachCode('/auth?mode=signin&userType=organiser');
    expect(localStorage.getItem('pending_profile_role')).toBe('organiser');
  });

  it('no "sign in instead" wording when sign-ups are disabled', async () => {
    mocks.signInWithOtp.mockResolvedValue({ error: { message: 'Signups not allowed for otp', status: 422, code: 'otp_disabled' } });
    const user = userEvent.setup();
    renderAuth('/auth?mode=signin');
    await typeEmail(user);
    await user.click(sendButton());
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/can.t create new accounts/i));
    expect(screen.getByRole('alert').textContent).not.toMatch(/sign in instead/i);
  });
});
