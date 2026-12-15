// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CODE_STEP_TTL_MS,
  classifySendKind,
  classifyVerifyError,
  forgetCodeStep,
  isConnectionError,
  readCodeStep,
  rememberCodeStep,
  withTimeout,
} from '../codeStep';

describe('saved code step', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-14T12:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('roundtrips', () => {
    rememberCodeStep('a@b.co', 'signin');
    expect(readCodeStep('signin')).toMatchObject({ email: 'a@b.co', mode: 'signin', wrong: 0 });
  });
  it('is null for another mode', () => {
    rememberCodeStep('a@b.co', 'signin');
    expect(readCodeStep('signup')).toBeNull();
  });
  it('expires at 10 min + 1 ms, not before', () => {
    rememberCodeStep('a@b.co', 'signin');
    vi.advanceTimersByTime(CODE_STEP_TTL_MS);
    expect(readCodeStep('signin')).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(readCodeStep('signin')).toBeNull();
  });
  it('ignores a step stamped in the future', () => {
    rememberCodeStep('a@b.co', 'signin', Date.now() + 5000);
    expect(readCodeStep('signin')).toBeNull();
  });
  it('accepts an explicit past `at`', () => {
    rememberCodeStep('a@b.co', 'signin', Date.now() - 1000);
    expect(readCodeStep('signin')).not.toBeNull();
  });
  it('forget clears it', () => {
    rememberCodeStep('a@b.co', 'signin');
    forgetCodeStep();
    expect(readCodeStep('signin')).toBeNull();
  });
  it('never throws when storage throws', () => {
    const boom = () => { throw new Error('blocked'); };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(boom);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(boom);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(boom);
    expect(() => rememberCodeStep('a@b.co', 'signin')).not.toThrow();
    expect(readCodeStep('signin')).toBeNull();
    expect(() => forgetCodeStep()).not.toThrow();
  });
});

describe('classifiers', () => {
  const send: Array<[string, unknown, string]> = [
    ['403 invite only text', { status: 403, message: 'Sign-up is limited to approved organisers.' }, 'invite_only'],
    ['403 blocked domain', { status: 403, message: 'Sign-up with this email provider is not accepted.' }, 'blocked_domain'],
    ['bare 403', { status: 403, message: '' }, 'invite_only'],
    ['429', { status: 429, message: 'Too many requests' }, 'rate_limited'],
    ['rate limit text', { message: 'email rate limit exceeded' }, 'rate_limited'],
    ['fetch failure', { message: 'Failed to fetch' }, 'network'],
    ['500', { status: 500, message: 'boom' }, 'network'],
  ];
  it.each(send)('send: %s', (_n, err, kind) => expect(classifySendKind(err)).toBe(kind));

  const verify: Array<[string, unknown, string]> = [
    ['otp_expired code', { status: 403, code: 'otp_expired', message: 'x' }, 'wrong_code'],
    ['token expired text', { message: 'Token has expired or is invalid' }, 'wrong_code'],
    ['429', { status: 429, message: 'x' }, 'rate_limited'],
    ['fetch failure', { message: 'Failed to fetch' }, 'network'],
    ['500', { status: 500, message: 'boom' }, 'network'],
  ];
  it.each(verify)('verify: %s', (_n, err, kind) => expect(classifyVerifyError(err)).toBe(kind));
});

describe('isConnectionError', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  it('true for retryable fetch error', () => expect(isConnectionError({ name: 'AuthRetryableFetchError', status: 0, message: 'x' })).toBe(true));
  it('true for fetch wording with no status', () => expect(isConnectionError(new TypeError('Failed to fetch'))).toBe(true));
  it('true for network wording at status 0', () => expect(isConnectionError({ status: 0, message: 'Network request failed' })).toBe(true));
  it('false for a server 500 that supabase-js names retryable', () => expect(isConnectionError({ name: 'AuthRetryableFetchError', status: 500, message: 'Internal' })).toBe(false));
  it('false for 500', () => expect(isConnectionError({ status: 500, message: 'fetch failed upstream' })).toBe(false));
  it('false for other plain errors', () => expect(isConnectionError({ message: 'nope' })).toBe(false));
  it('true when offline', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    expect(isConnectionError({ status: 500, message: 'x' })).toBe(true);
  });
});

describe('withTimeout', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  it('resolves the work', async () => {
    await expect(withTimeout(() => Promise.resolve('ok'), 'fb', 100)).resolves.toBe('ok');
  });
  it('falls back on timeout', async () => {
    const p = withTimeout(() => new Promise<string>(() => {}), 'fb', 100);
    vi.advanceTimersByTime(100);
    await expect(p).resolves.toBe('fb');
  });
  it('falls back on rejection', async () => {
    await expect(withTimeout(() => Promise.reject(new Error('x')), 'fb', 100)).resolves.toBe('fb');
  });
});
