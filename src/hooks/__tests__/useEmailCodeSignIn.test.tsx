// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  signInWithOtp: vi.fn(), verifyOtp: vi.fn(), step: vi.fn(), analytics: vi.fn(), swap: vi.fn(),
  flags: { severalEmails: false, signinHint: true },
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { signInWithOtp: m.signInWithOtp, verifyOtp: m.verifyOtp } },
}));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: m.step }));
vi.mock('@/lib/analytics', () => ({ trackAnalyticsEvent: m.analytics }));
vi.mock('@/lib/accountSwap', () => ({ sessionAfterSwap: m.swap }));
vi.mock('@/lib/featureFlags', () => ({ flags: m.flags }));

import { useEmailCodeSignIn } from '@/hooks/useEmailCodeSignIn';
import { OTP_LIFETIME_SECONDS, OTP_RESEND_COOLDOWN_SECONDS } from '@/lib/auth-otp-routing';
import { readRaw, rememberCodeStep } from '@/lib/codeStep';

const EMAIL = 'ada@example.com';
const EVENT = 'https://summerparty.bachatacalendar.co.uk/?d=1';
const WRONG = { message: 'Token has expired or is invalid', code: 'otp_expired' };
const OFFLINE = { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 };
const RATE = { status: 429, message: 'For security purposes, you can only request this after 60 seconds.' };

type Opts = Parameters<typeof useEmailCodeSignIn>[0];
const setup = (over: Partial<Opts> = {}) =>
  renderHook((props: Opts) => useEmailCodeSignIn(props), {
    initialProps: { surface: 'auth_page', codeEmail: EMAIL, ...over },
  }).result;
type Hook = ReturnType<typeof setup>;

/** Types a code, then checks it, as the screen does. */
const tryCode = async (hook: Hook, code: string) => {
  act(() => hook.current.setCode(code));
  await act(() => hook.current.verify(code));
};
const send = async (hook: Hook, createUser = false) => {
  let result = '';
  await act(async () => { result = await hook.current.send({ email: EMAIL, createUser }); });
  return result;
};
const wait = (seconds: number) => {
  for (let i = 0; i < seconds; i += 1) act(() => { vi.advanceTimersByTime(1000); });
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  Object.assign(m.flags, { severalEmails: false, signinHint: true });
  m.signInWithOtp.mockResolvedValue({ error: null });
  m.verifyOtp.mockResolvedValue({ error: null });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('send', () => {
  it('passes the send options through, counts code_sent ok and remembers the step', async () => {
    const hook = setup({ mode: 'signup', returnTo: '/parties?x=1' });
    await act(() => hook.current.send({ email: EMAIL, createUser: true, data: { first_name: 'Ada' } }));
    expect(m.signInWithOtp).toHaveBeenCalledWith({
      email: EMAIL,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: `${window.location.origin}/auth/callback?mode=signup&returnTo=%2Fparties%3Fx%3D1`,
        data: { first_name: 'Ada' },
      },
    });
    expect(m.step.mock.calls).toEqual([[{ step: 'code_sent', outcome: 'ok' }]]);
    expect(readRaw()).toMatchObject({ email: EMAIL, mode: 'signup', wrong: 0 });
    expect(localStorage.getItem('auth_last_email')).toBe(EMAIL);
  });

  it.each([
    ['unknown email, sign-in', { code: 'otp_disabled' }, false, 'no_account', 'fallback'],
    ['sign-ups off', { code: 'otp_disabled' }, true, 'signup_disabled', 'refused'],
    ['not on the list', { status: 403, message: 'Sign-up is limited to approved organisers.' }, true, 'invite_only', 'refused'],
    ['rate limit', RATE, true, 'rate_limited', 'error'],
    ['offline', OFFLINE, false, 'error', 'error'],
    ['server error', { status: 500, message: 'boom' }, false, 'error', 'error'],
  ])('%s: says why, counts it once, remembers no step', async (_name, error, createUser, result, outcome) => {
    m.signInWithOtp.mockResolvedValue({ error });
    expect(await send(setup(), createUser)).toBe(result);
    expect(m.step.mock.calls).toEqual([[{ step: 'code_sent', outcome }]]);
    expect(readRaw()).toBeNull();
  });

  it('a send that throws is an error result, never a rejection, and can be tried again', async () => {
    m.signInWithOtp.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const hook = setup();
    expect(await send(hook)).toBe('error');
    expect(await send(hook)).toBe('sent');
  });

  it('a double call sends one email and both callers hear the result', async () => {
    const hook = setup();
    let results: string[] = [];
    await act(async () => {
      results = await Promise.all([1, 2].map(() => hook.current.send({ email: EMAIL, createUser: false })));
    });
    expect(results).toEqual(['sent', 'sent']);
    expect(m.signInWithOtp).toHaveBeenCalledTimes(1);
    expect(m.step).toHaveBeenCalledTimes(1);
  });
});

describe('returnTo', () => {
  const emailed = async (hook: Hook) => {
    await send(hook);
    return new URL(m.signInWithOtp.mock.calls[0][0].options.emailRedirectTo).searchParams.get('returnTo');
  };
  const typed = (hook: Hook) => new URL(hook.current.callbackHref, 'https://x.test').searchParams.get('returnTo');

  it.each([
    ['a full event address is kept', EVENT, true, EVENT],
    ['a full event address, hint switch off', EVENT, false, null],
    ['another site is dropped', 'https://evil.example/', true, null],
    ['none', null, true, null],
    ['a path off an event address is unchanged', '/parties', true, '/parties'],
  ])('%s, for the link and the typed code alike', async (_name, returnTo, signinHint, expected) => {
    m.flags.signinHint = signinHint;
    const hook = setup({ returnTo });
    expect(typed(hook)).toBe(expected);
    expect(await emailed(hook)).toBe(expected);
  });

  it('on an event address a path becomes the full address, unless the caller turns that off (/auth)', async () => {
    const origin = new URL(EVENT).origin;
    vi.stubGlobal('location', { ...window.location, origin });
    const hook = setup({ returnTo: '/?d=1' });
    expect(typed(hook)).toBe(EVENT);
    expect(await emailed(hook)).toBe(EVENT);
    expect(typed(setup({ returnTo: '/?d=1', fullReturnOnEventHost: false }))).toBe('/?d=1');
  });
});

describe('verify', () => {
  it('a good code: checked as an email code, counted with the surface, then handed to the caller', async () => {
    const onVerified = vi.fn();
    const hook = setup({ surface: 'popup_going', onVerified });
    await tryCode(hook, '12345678');
    expect(m.verifyOtp).toHaveBeenCalledWith({ email: EMAIL, token: '12345678', type: 'email' });
    expect(m.analytics.mock.calls).toEqual([['auth_code_verified', { source: 'popup_going', route: 'returning' }]]);
    expect(m.step.mock.calls).toEqual([[{ step: 'code_ok', outcome: 'ok' }]]);
    expect(onVerified).toHaveBeenCalledTimes(1);
  });

  it('wrong codes keep the digits and count down; the third locks, also after a reload', async () => {
    m.verifyOtp.mockResolvedValue({ error: WRONG });
    rememberCodeStep(EMAIL, 'signin');
    const hook = setup();
    await tryCode(hook, '11111111');
    expect(hook.current.codeFault).toEqual({ kind: 'wrong', triesLeft: 2 });
    expect(hook.current.code).toBe('11111111');
    await tryCode(hook, '22222222');
    expect(hook.current.codeFault).toEqual({ kind: 'wrong', triesLeft: 1 });
    await tryCode(hook, '33333333');
    expect(hook.current.codeFault).toEqual({ kind: 'locked' });
    expect(hook.current.locked).toBe(true);
    await tryCode(hook, '44444444');
    expect(m.verifyOtp).toHaveBeenCalledTimes(3);
    expect(m.step.mock.calls).toEqual(Array(3).fill([{ step: 'code_fail', outcome: 'wrong' }]));
    expect(setup().current.locked).toBe(true);
  });

  it('a run-out code is not a wrong try: box cleared, new code asked for', async () => {
    m.verifyOtp.mockResolvedValue({ error: WRONG });
    rememberCodeStep(EMAIL, 'signin', Date.now() - OTP_LIFETIME_SECONDS * 1000);
    const hook = setup();
    await tryCode(hook, '11111111');
    expect(hook.current).toMatchObject({ codeFault: { kind: 'expired' }, expired: true, locked: false, code: '', resting: false });
    expect(m.step.mock.calls).toEqual([[{ step: 'code_fail', outcome: 'expired' }]]);
    expect(readRaw()?.wrong).toBe(0);
  });

  it.each([['offline', OFFLINE, 'unchecked'], ['rate limit', RATE, 'wait']] as const)('%s: code kept, no try used, the same code may go again', async (_name, error, kind) => {
    m.verifyOtp.mockResolvedValue({ error });
    const hook = setup({ skipRefusedCode: true });
    for (let i = 0; i < 4; i += 1) await tryCode(hook, '12345678');
    expect(m.verifyOtp).toHaveBeenCalledTimes(4);
    expect(hook.current).toMatchObject({ codeFault: { kind }, code: '12345678', locked: false });
    expect(hook.current.lastTried.current).toBe('');
    expect(m.step).toHaveBeenLastCalledWith({ step: 'code_fail', outcome: 'error' });
  });

  it('a double call checks once', async () => {
    const onVerified = vi.fn();
    const hook = setup({ onVerified });
    await act(async () => { await Promise.all([hook.current.verify('12345678'), hook.current.verify('12345678')]); });
    expect(m.verifyOtp).toHaveBeenCalledTimes(1);
    expect(onVerified).toHaveBeenCalledTimes(1);
  });

  it('skipRefusedCode never repeats a refused code; clearCodeOnFault empties the box', async () => {
    m.verifyOtp.mockResolvedValue({ error: WRONG });
    const poster = setup({ skipRefusedCode: true });
    await tryCode(poster, '11111111');
    await tryCode(poster, '11111111');
    expect(m.verifyOtp).toHaveBeenCalledTimes(1);
    const raffle = setup({ clearCodeOnFault: true });
    await tryCode(raffle, '11111111');
    expect(raffle.current.code).toBe('');
  });

  it('a failing hand-over is never a wrong code', async () => {
    const hook = setup({ onVerified: () => Promise.reject(new Error('caller')) });
    await tryCode(hook, '12345678');
    expect(hook.current).toMatchObject({ codeFault: null, isVerifying: false });
    expect(m.step.mock.calls).toEqual([[{ step: 'code_ok', outcome: 'ok' }]]);
  });

  it.each([[true, { user: {} }, 1, 1], [true, null, 1, 0], [false, null, 0, 1]])(
    'account swap: switch %s, session %o', async (severalEmails, session, swaps, handOvers) => {
      m.flags.severalEmails = severalEmails;
      m.swap.mockResolvedValue(session);
      const onVerified = vi.fn();
      await tryCode(setup({ onVerified }), '12345678');
      expect(m.swap).toHaveBeenCalledTimes(swaps);
      expect(onVerified).toHaveBeenCalledTimes(handOvers);
    });
});

describe('resend', () => {
  it('does nothing inside the wait; after it, one send and a fresh wait', async () => {
    const again = vi.fn(async () => 'sent' as const);
    const hook = setup();
    wait(OTP_RESEND_COOLDOWN_SECONDS - 1);
    await act(() => hook.current.resend(again));
    expect(again).not.toHaveBeenCalled();
    wait(1);
    act(() => hook.current.setCode('123'));
    await act(async () => { await Promise.all([hook.current.resend(again), hook.current.resend(again)]); });
    expect(again).toHaveBeenCalledTimes(1);
    expect(hook.current).toMatchObject({ countdown: OTP_RESEND_COOLDOWN_SECONDS, resting: true, code: '', isResending: false });
  });

  // B44: this used to say "may ask at once"; the mail server refuses that, so a locked box waits like any other.
  it('hunt_w3_b44_fixed: a locked box waits out the minute; then "failed" keeps everything, "wait" starts a new wait, "sent" unlocks', async () => {
    const again = vi.fn(async () => 'failed' as const);
    m.verifyOtp.mockResolvedValue({ error: WRONG });
    rememberCodeStep(EMAIL, 'signin');
    const hook = setup();
    for (const code of ['11111111', '22222222', '33333333']) await tryCode(hook, code);
    wait(10);
    await act(() => hook.current.resend(again));
    expect(again).not.toHaveBeenCalled();
    expect(hook.current).toMatchObject({ locked: true, resting: true, countdown: 50 });
    wait(51);
    expect(hook.current).toMatchObject({ locked: true, resting: false, countdown: 0 });
    await act(() => hook.current.resend(again));
    expect(again).toHaveBeenCalledTimes(1);
    expect(hook.current).toMatchObject({ locked: true, code: '33333333', resting: false });
    await act(() => hook.current.resend(async () => 'wait'));
    expect(hook.current).toMatchObject({ locked: true, code: '33333333', countdown: 60, resting: true });
    wait(60);
    expect(hook.current.resting).toBe(false);
    await act(() => hook.current.resend(async () => { rememberCodeStep(EMAIL, 'signin'); return 'sent'; }));
    expect(hook.current).toMatchObject({ locked: false, codeFault: null, code: '', resting: true });
  });

  it('hunt_w3_b44_fixed: a phone that slept stops the ticks, not the wait; a reload keeps the wait it had', () => {
    rememberCodeStep(EMAIL, 'signin', Date.now() - 20_000);
    const hook = setup();
    expect(hook.current.countdown).toBe(40);
    vi.setSystemTime(Date.now() + 60_000);
    wait(1);
    expect(hook.current).toMatchObject({ countdown: 0, resting: false });
  });

  it('an instance with no code box does not tick', () => {
    const hook = setup({ codeEmail: undefined });
    wait(5);
    expect(hook.current.countdown).toBe(OTP_RESEND_COOLDOWN_SECONDS);
  });
});

describe('verify: refused for a reason that is not a wrong code', () => {
  it('a 429 says wait, keeps the digits and costs no try', async () => {
    const hook = setup({ clearCodeOnFault: true });
    m.verifyOtp.mockResolvedValue({ error: RATE });
    await tryCode(hook, '123456');
    expect(hook.current.codeFault).toEqual({ kind: 'wait' });
    expect(hook.current.code).toBe('123456');
  });
  it('a lost reply, then the spent code refused: not called wrong, digits kept, no try lost', async () => {
    const hook = setup({ clearCodeOnFault: true });
    m.verifyOtp.mockResolvedValueOnce({ error: OFFLINE }).mockResolvedValue({ error: WRONG });
    await tryCode(hook, '123456');
    await tryCode(hook, '123456');
    expect(hook.current.codeFault).toEqual({ kind: 'used' });
    expect(hook.current.code).toBe('123456');
    await tryCode(hook, '654321');
    expect(hook.current.codeFault).toEqual({ kind: 'wrong', triesLeft: 2 });
  });
  it('a check made while offline never left, so a later refusal is a wrong code', async () => {
    const hook = setup();
    vi.stubGlobal('navigator', { onLine: false });
    m.verifyOtp.mockResolvedValueOnce({ error: OFFLINE }).mockResolvedValue({ error: WRONG });
    await tryCode(hook, '123456');
    vi.unstubAllGlobals();
    await tryCode(hook, '123456');
    expect(hook.current.codeFault?.kind).toBe('wrong');
  });
});
