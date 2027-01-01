// The one copy of "send the sign-in code" and "check the code" (sign-in popups, PR 1 of 2).
// It owns: the send, the code check, the 3-wrong-codes lock, run-out, the resend wait, the account
// swap and the funnel counts. It never navigates, never decides what follows a good code
// (`onVerified`) and holds no words and no markup: the screen maps `codeFault` to its own text.
import { useContext, useEffect, useRef, useState } from 'react';
import { QueryClientContext } from '@tanstack/react-query';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { trackAnalyticsEvent } from '@/lib/analytics';
import {
  OTP_LIFETIME_SECONDS,
  OTP_RESEND_COOLDOWN_SECONDS,
  isOtpRateLimitedError,
  isOtpSignupDisabledError,
  isSignupAllowlistRefusal,
} from '@/lib/auth-otp-routing';
import { buildSignInHref, sanitizeEventReturnUrl, sanitizeReturnTo } from '@/lib/authRouting';
import { classifySendKind, readRaw, rememberCodeStep, write } from '@/lib/codeStep';
import { flags } from '@/lib/featureFlags';
import { trackAuthStep } from '@/lib/trackAuthStep';
import { carryJoinSource } from '@/lib/joinAsk';
import { signupDoorData, type SignupDoor } from '@/lib/signupDoor';

/** Wrong codes accepted before the box stops and asks for a new code. */
const MAX_WRONG_CODES = 3;

/** What a resend did: sent, refused as too soon (wait out a fresh cooldown), or failed. */
export type ResendOutcome = 'sent' | 'wait' | 'failed';

/**
 * What a send did. `no_account`: a sign-in (createUser false) for an unknown email.
 * `signup_disabled`: the same refusal when the send may create the account.
 * `blocked_domain`: a refused email provider, told apart only when the caller asks (`tellBlockedDomain`).
 */
export type SendResult = 'sent' | 'no_account' | 'invite_only' | 'blocked_domain' | 'rate_limited' | 'signup_disabled' | 'error';

interface SendArgs {
  /** Already normalised and checked by the caller, which also keeps the typed text. */
  email: string;
  createUser: boolean;
  /** Metadata for a new account; left out on a resend. */
  data?: Record<string, unknown>;
}

/** Why the last code was not accepted. `unchecked`: no verdict (no signal, rate limit), so no try is used up. */
type CodeFault = { kind: 'wrong'; triesLeft: number } | { kind: 'locked' | 'expired' | 'unchecked' | 'wait' | 'used' };

interface Options {
  /** Where the sign-in happens, for analytics. /auth is "auth_page". Also the way-in label of a new account. */
  surface: SignupDoor;
  /** The way-in label, only where it differs from `surface`. */
  door?: SignupDoor;
  mode?: 'signin' | 'signup';
  /** Where the person goes after signing in: a path on this site, or an event's own full address. */
  returnTo?: string | null;
  /**
   * On an event's own address a path becomes that event's full address (authRouting's P590 rule), or the
   * sign-in ends on the same path on www. /auth turns this off: it is handed the final value already.
   */
  fullReturnOnEventHost?: boolean;
  /** The address the code box on screen is for. Left out by a caller that only sends. */
  codeEmail?: string;
  /**
   * Runs once a session exists, with the account that is signed in after any swap. The box stays busy
   * until it settles; its failures are its own. A caller that moves the person does it through `handOver`:
   * someone who left the page meanwhile is not moved, and their claims run in the background instead.
   */
  onVerified?: (user: User | null, handOver: (go: () => void) => void) => void | Promise<void>;
  /** The route counted for a good code; left out = "returning". */
  verifiedRoute?: (user: User | null) => 'returning' | 'new';
  /** Answer `blocked_domain` for a refused email provider. Off = `invite_only`, as /auth shows it. */
  tellBlockedDomain?: boolean;
  /** Never send a code again that the server judged wrong (poster look). */
  skipRefusedCode?: boolean;
  /** Empty the box after any failed check (raffle look). Otherwise only a run-out code is cleared. */
  clearCodeOnFault?: boolean;
}

const storedWrongCodes = (email?: string): number => {
  const step = readRaw();
  return step && step.email === email ? step.wrong : 0;
};

/** When the code on screen was sent: the stored step for this address, else now (it has just been sent). */
const storedSentAt = (email?: string): number => {
  const step = readRaw();
  return step && step.email === email ? step.at : Date.now();
};

/** Whole seconds left before the mail server takes another send, counted from the last one. */
const restLeft = (from: number): number =>
  Math.min(OTP_RESEND_COOLDOWN_SECONDS, Math.max(0, OTP_RESEND_COOLDOWN_SECONDS - Math.floor((Date.now() - from) / 1000)));

const storeWrongCodes = (email: string, wrong: number) => {
  const step = readRaw();
  if (step && step.email === email) write({ ...step, wrong });
};

/**
 * F5: wrong vs run out, decided by the CLIENT clock against the code lifetime. The server's
 * error shape cannot tell them apart (a wrong code is also "Token has expired or is invalid",
 * often with code otp_expired), so inside the lifetime every refused code counts as a wrong try.
 */
const isCodeRunOut = (sentAt: number): boolean => Date.now() - sentAt >= OTP_LIFETIME_SECONDS * 1000;

const safeReturn = (returnTo: string | null | undefined, fullOnEventHost: boolean): string | null => {
  const path = sanitizeReturnTo(returnTo ?? null);
  if (!path) return flags.signinHint ? sanitizeEventReturnUrl(returnTo ?? null) : null;
  // buildSignInHref holds the one copy of the event-host rule.
  return fullOnEventHost ? new URLSearchParams(buildSignInHref(path).split('?')[1]).get('returnTo') : path;
};

export function useEmailCodeSignIn({
  surface,
  door = surface,
  mode = 'signin',
  returnTo,
  fullReturnOnEventHost = true,
  codeEmail,
  onVerified,
  verifiedRoute,
  tellBlockedDomain = false,
  skipRefusedCode = false,
  clearCodeOnFault = false,
}: Options) {
  const [code, setCode] = useState('');
  const [codeFault, setCodeFault] = useState<CodeFault | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [wrongCodes, setWrongCodes] = useState(() => storedWrongCodes(codeEmail));
  const [expired, setExpired] = useState(false);
  // The last code the server judged wrong.
  const [refusedCode, setRefusedCode] = useState('');
  const [isResending, setIsResending] = useState(false);
  const queryClient = useContext(QueryClientContext);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => { gone.current = true; };
  }, []);
  const verifying = useRef(false);
  /** The email and digits of a check that got no answer. */
  const unanswered = useRef('');
  const resending = useRef(false);
  const sending = useRef<{ email: string; result: Promise<SendResult> } | null>(null);
  // The last code sent for checking: a kept wrong code is never sent again unchanged.
  const lastTried = useRef('');
  const [firstSentAt] = useState(() => storedSentAt(codeEmail));
  const sentAt = useRef(firstSentAt);
  // The wait is read off the clock, never counted in ticks: a phone asleep in a pocket stops the ticks, not the wait.
  const restFrom = useRef(firstSentAt);
  const [countdown, setCountdown] = useState(() => restLeft(firstSentAt));
  const startRest = (from: number) => {
    restFrom.current = from;
    setCountdown(restLeft(from));
  };

  const locked = wrongCodes >= MAX_WRONG_CODES;
  /** The mail server refuses a second email to an address inside this wait, whatever state the old code is in. */
  const resting = countdown > 0;

  // The box now shows another address (a popup goes from the email to the code in one instance): take the
  // tries, the send time and the wait of THAT address's saved step, so reopening it never resets the lock.
  const shownFor = useRef(codeEmail);
  useEffect(() => {
    if (shownFor.current === codeEmail) return;
    shownFor.current = codeEmail;
    sentAt.current = storedSentAt(codeEmail);
    startRest(sentAt.current);
    setWrongCodes(storedWrongCodes(codeEmail));
    setRefusedCode('');
    setCode('');
    setCodeFault(null);
    setExpired(false);
  }, [codeEmail]);

  // Only the instance that shows a code box counts down.
  const boxOpen = codeEmail !== undefined;
  useEffect(() => {
    if (!boxOpen || countdown <= 0) return;
    const id = setInterval(() => setCountdown(restLeft(restFrom.current)), 1000);
    return () => clearInterval(id);
  }, [boxOpen, countdown]);

  // One address for both ways in: the emailed link opens it, and the caller goes to it after a typed code.
  const callbackParams = new URLSearchParams({ mode });
  const carried = safeReturn(returnTo, fullReturnOnEventHost);
  if (carried) callbackParams.set('returnTo', carried);
  // A join link's source rides the emailed link too: it opens in a new tab.
  if (typeof window !== 'undefined') carryJoinSource(callbackParams, window.location.search);
  const callbackHref = `/auth/callback?${callbackParams.toString()}`;

  /** A new code is on its way: forget everything about the old one. */
  const startFreshCode = () => {
    sentAt.current = Date.now();
    startRest(sentAt.current);
    setRefusedCode('');
    setCode('');
    setCodeFault(null);
    setExpired(false);
    setWrongCodes(0);
  };

  const sendOnce = async ({ email, createUser, data }: SendArgs): Promise<SendResult> => {
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: createUser,
          emailRedirectTo: new URL(callbackHref, window.location.origin).toString(),
          data: createUser ? { ...data, ...signupDoorData(door) } : data,
        },
      });
      if (error) throw error;
    } catch (error) {
      const signupDisabled = isOtpSignupDisabledError(error);
      const noAccount = signupDisabled && !createUser;
      const inviteOnly = isSignupAllowlistRefusal(error, createUser);
      // A sign-in for an email with no account is not a refusal (it moves on to "Create account"): "fallback".
      trackAuthStep({ step: 'code_sent', outcome: noAccount ? 'fallback' : signupDisabled || inviteOnly ? 'refused' : 'error' });
      if (noAccount) return 'no_account';
      if (inviteOnly) return tellBlockedDomain && classifySendKind(error) === 'blocked_domain' ? 'blocked_domain' : 'invite_only';
      if (isOtpRateLimitedError(error)) return 'rate_limited';
      return signupDisabled ? 'signup_disabled' : 'error';
    }
    trackAuthStep({ step: 'code_sent', outcome: 'ok' });
    rememberCodeStep(email, mode);
    try { localStorage.setItem('auth_last_email', email); } catch { /* the code is sent: a full store must not say otherwise */ }
    startFreshCode();
    return 'sent';
  };

  /** Never rejects. A second call for the same address while one is running joins it: one email. */
  const send = (args: SendArgs): Promise<SendResult> => {
    if (sending.current?.email === args.email) return sending.current.result;
    const run = { email: args.email, result: sendOnce(args) };
    sending.current = run;
    void run.result.then(() => { if (sending.current === run) sending.current = null; });
    return run.result;
  };

  /** `sendAgain` is the caller's own send (it owns the email and the words for a failure). */
  const resend = async (sendAgain: () => Promise<ResendOutcome>): Promise<void> => {
    if (resending.current || resting) return;
    resending.current = true;
    setIsResending(true);
    try {
      const outcome = await sendAgain();
      // H7: only a send that landed, or a "too soon" refusal (wait it out), restarts the wait;
      // a plain failure can be retried at once.
      if (outcome === 'sent') startFreshCode();
      // Neither refusal touches the wrong-code count (also when storage is blocked).
      if (outcome === 'wait') startRest(Date.now());
    } finally {
      resending.current = false;
      setIsResending(false);
    }
  };

  /** Resolves `stopped` when the code was good but the sign-in ended there (a failed account swap). */
  const verify = async (token: string): Promise<'stopped' | void> => {
    if (!codeEmail || verifying.current || locked) return;
    if (skipRefusedCode && token === refusedCode) return;
    verifying.current = true;
    const { pathname, search } = window.location;
    // B48: never "unmounted = left". A page may take its sign-in box down BECAUSE the sign-in worked, and still needs the move.
    const handOver = (go: () => void) => {
      const left = window.location.pathname !== pathname || (gone.current && window.location.search !== search);
      if (!left) return go();
      if (queryClient) void import('@/lib/finishSignIn').then((m) => m.finishInPageSignIn(queryClient)).catch(() => { /* the next sign-in tries again */ });
    };
    lastTried.current = token;
    setIsVerifying(true);
    setCodeFault(null);
    try {
      const { data, error } = await supabase.auth.verifyOtp({ email: codeEmail, token, type: 'email' });
      if (error) throw error;
      let user = data?.user ?? null;
      trackAnalyticsEvent('auth_code_verified', { source: surface, route: verifiedRoute?.(user) ?? 'returning' });
      trackAuthStep({ step: 'code_ok', outcome: 'ok' });
      // The code is spent now: whatever the hand-over does must never reach the wrong-code path below.
      // Several emails C1b: wait for any move to the main account; null = stop (screen 16 shows).
      if (flags.severalEmails) {
        let after = null;
        try {
          const { sessionAfterSwap } = await import('@/lib/accountSwap');
          after = await sessionAfterSwap();
        } catch {
          after = null;
        }
        if (!after) return 'stopped';
        user = after.user ?? user;
      }
      try {
        await onVerified?.(user, handOver);
      } catch {
        /* the caller owns its own failures */
      }
    } catch (error) {
      const { code: errorCode, message: rawMessage } = (error as { code?: unknown; message?: unknown } | null) ?? {};
      const message = String(rawMessage || '').toLowerCase();
      const isInvalid = message.includes('invalid') || message.includes('expired') || errorCode === 'otp_expired';
      // Neither the message nor error.code tells wrong from run out (see isCodeRunOut): the send time does.
      const isExpired = isInvalid && isCodeRunOut(sentAt.current);
      // A check whose reply was lost may have spent the code: a refusal of the same digits then proves nothing.
      const used = isInvalid && !isExpired && unanswered.current === `${codeEmail} ${token}`;
      const tooSoon = !isInvalid && (isOtpRateLimitedError(error) || (error as { status?: unknown } | null)?.status === 429);
      // Offline means the check never left, so it cannot have spent anything.
      if (!isInvalid && !tooSoon && navigator.onLine !== false) unanswered.current = `${codeEmail} ${token}`;
      trackAuthStep({ step: 'code_fail', outcome: !isInvalid || used ? 'error' : isExpired ? 'expired' : 'wrong' });
      if (used) {
        setCodeFault({ kind: 'used' });
      } else if (isExpired) {
        setExpired(true);
        setCountdown(restLeft(restFrom.current));
        setCodeFault({ kind: 'expired' });
      } else if (isInvalid) {
        const wrong = wrongCodes + 1;
        setRefusedCode(token);
        setWrongCodes(wrong);
        storeWrongCodes(codeEmail, wrong);
        setCodeFault(wrong >= MAX_WRONG_CODES ? { kind: 'locked' } : { kind: 'wrong', triesLeft: MAX_WRONG_CODES - wrong });
      } else {
        // Never judged wrong (network, 429): the same code may be sent again by paste or autofill.
        lastTried.current = '';
        setCodeFault({ kind: tooSoon ? 'wait' : 'unchecked' });
      }
      // A wrong code keeps the typed digits, so one slip is one fix.
      if (isExpired || (clearCodeOnFault && !used && !tooSoon)) setCode('');
    } finally {
      verifying.current = false;
      setIsVerifying(false);
    }
  };

  return {
    callbackHref,
    send,
    resend,
    isResending,
    countdown,
    resting,
    code,
    setCode,
    codeFault,
    clearCodeFault: () => setCodeFault(null),
    verify,
    isVerifying,
    locked,
    expired,
    lastTried,
  };
}
