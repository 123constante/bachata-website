// Shared sign-in helpers: the saved code step, the send/verify error classifiers, the
// connection check and withTimeout. No React, no component imports. Moved out of
// MagicLinkConfirmation / joinModel / termsConsent so the ticket picker can use them too.
import { isOtpRateLimitedError, isSignupAllowlistRefusal } from '@/lib/auth-otp-routing';

// ---- the code step over a reload --------------------------------------------------------
// sessionStorage (this tab only), cleared with every other person-scoped key at sign-out
// (lib/personScopedStorage) and on verify / "Use a different email".

export const CODE_STEP_KEY = 'auth_code_step_v1';
/** A reload this long after the send still reopens the code box. */
export const CODE_STEP_TTL_MS = 10 * 60 * 1000;

export type CodeStep = { email: string; mode: string; at: number; wrong: number };

export const readRaw = (): CodeStep | null => {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(CODE_STEP_KEY) ?? 'null') as Partial<CodeStep> | null;
    if (!parsed || typeof parsed.email !== 'string' || !parsed.email || typeof parsed.mode !== 'string' || typeof parsed.at !== 'number') return null;
    return { email: parsed.email, mode: parsed.mode, at: parsed.at, wrong: typeof parsed.wrong === 'number' ? parsed.wrong : 0 };
  } catch {
    return null;
  }
};

export const write = (step: CodeStep) => {
  try {
    sessionStorage.setItem(CODE_STEP_KEY, JSON.stringify(step));
  } catch {
    /* storage blocked: a reload goes back to the e-mail form, as before */
  }
};

/** The code step sent within the last 10 minutes for this /auth mode, else null. */
export const readCodeStep = (mode: string): CodeStep | null => {
  const step = readRaw();
  if (!step || step.mode !== mode) return null;
  const age = Date.now() - step.at;
  return age >= 0 && age <= CODE_STEP_TTL_MS ? step : null;
};

/** A code was just sent (first send or resend): a fresh 10 minutes and no wrong codes. */
export const rememberCodeStep = (email: string, mode: string, at: number = Date.now()) => write({ email, mode, at, wrong: 0 });

export const forgetCodeStep = () => {
  try {
    sessionStorage.removeItem(CODE_STEP_KEY);
  } catch {
    /* nothing stored */
  }
};

// ---- error classifiers ------------------------------------------------------------------

const status = (e: unknown): number | null => {
  const s = (e as { status?: unknown } | null)?.status;
  return typeof s === 'number' ? s : null;
};
const text = (e: unknown): string => String((e as { message?: unknown } | null)?.message ?? '').toLowerCase();

export type SendKind = 'invite_only' | 'blocked_domain' | 'rate_limited' | 'network';

/** signInWithOtp({ shouldCreateUser: true }) failed: which kind of failure? */
export function classifySendKind(error: unknown): SendKind {
  // hook_before_user_created_v2 (prod body read 2026-11-04): BOTH refusals are HTTP 403, told apart by the text.
  // v1 (dancer_area_open off): "Sign-up is limited to approved organisers." -> invite_only.
  // the domain blocklist: "Sign-up with this email provider is not accepted. ..." -> blocked_domain.
  const t = text(error);
  if (t.includes('limited to approved organisers')) return 'invite_only';
  if (t.includes('not accepted') || t.includes('email provider')) return 'blocked_domain';
  // A 403 with no text to tell them apart: the invite-only words, which name the invited email and blame no provider.
  if (isSignupAllowlistRefusal(error, true)) return 'invite_only';
  if (isOtpRateLimitedError(error) || status(error) === 429 || t.includes('rate limit')) return 'rate_limited';
  return 'network';
}

export type VerifyFailure = 'wrong_code' | 'rate_limited' | 'network';

/** verifyOtp failed: a wrong or expired code stays on the boxes; anything else is a stop. */
export function classifyVerifyError(error: unknown): VerifyFailure {
  const t = text(error);
  if (isOtpRateLimitedError(error) || status(error) === 429) return 'rate_limited';
  if (t.includes('invalid') || t.includes('expired') || t.includes('otp') || status(error) === 403 || status(error) === 400) return 'wrong_code';
  return 'network';
}

/** True when the failure is the connection, not the server: offline, a retryable fetch error, or status 0 / none with fetch or network wording. */
export function isConnectionError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  const name = (error as { name?: unknown } | null)?.name;
  const s = status(error);
  // supabase-js also names a server 5xx AuthRetryableFetchError (with that status): only status 0 / none is the connection.
  if (s !== null && s !== 0) return false;
  if (name === 'AuthRetryableFetchError') return true;
  return /fetch|network/.test(text(error));
}

// ---- withTimeout ------------------------------------------------------------------------

/** Resolves `fallback` if `work` has not settled in `ms` (or throws). Never rejects. */
export const withTimeout = <T>(work: () => PromiseLike<T>, fallback: T, ms: number): Promise<T> =>
  new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    try {
      Promise.resolve(work()).then(
        (v) => { clearTimeout(timer); resolve(v); },
        () => { clearTimeout(timer); resolve(fallback); },
      );
    } catch {
      clearTimeout(timer);
      resolve(fallback);
    }
  });
