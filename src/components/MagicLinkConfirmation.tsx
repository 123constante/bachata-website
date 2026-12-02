import { Fragment, useEffect, useRef, useState, type ClipboardEvent, type FocusEvent } from 'react';
import { Mail } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { trackAnalyticsEvent } from '@/lib/analytics';
import { OTP_CODE_LENGTH, OTP_LIFETIME_SECONDS, OTP_RESEND_COOLDOWN_SECONDS } from '@/lib/auth-otp-routing';
import { trackAuthStep } from '@/lib/trackAuthStep';
import { ConsentLine } from '@/components/auth/ConsentLine';
import { DANCER_ONBOARDING_V3_ENABLED } from '@/modules/dancer-app/screens/onboarding/onboardingV3Flag';
import { flags } from '@/lib/featureFlags';
import { NeonPhoto } from '@/modules/dancer-app/screens/onboarding/neon/NeonPhoto';
import '@/modules/dancer-app/screens/onboarding/neon/neon.css';
import '@/modules/dancer-app/screens/onboarding/neon/neonAuth.css';
// L1: the account pages' one long-email wrap (break before "@", then overflow-wrap:anywhere).
import { EmailText } from '@/components/account/EmailText';

/** What a resend did: sent, refused as too soon (wait out a fresh cooldown), or failed. */
export type ResendOutcome = 'sent' | 'wait' | 'failed';

interface MagicLinkConfirmationProps {
  email: string;
  /** Re-sends the email. Resolves with the outcome once the request has settled. */
  onResend: () => Promise<ResendOutcome>;
  /** Why the last send failed, shown under the code box (the parent owns the wording). */
  resendError?: string;
  onChangeEmail: () => void;
  /**
   * Called once the emailed code has been verified and a session exists. The
   * parent routes onwards (via /auth/callback) so a typed code lands exactly
   * where the emailed link would have.
   */
  /** May return a promise: the box stays busy ("Checking code") until it settles. */
  onVerified: () => void | Promise<void>;
  /** D8: sign-UP only -- the one-line Terms and Privacy clickwrap under the code box. */
  showConsent?: boolean;
  /** Optional extra action, e.g. "Continue browsing" */
  extraAction?: { label: string; onClick: () => void };
  /** Neon code screen: raffle claimants only (v3 flag AND returnTo=/raffle/win/...). */
  raffleClaim?: boolean;
}

const COOLDOWN = OTP_RESEND_COOLDOWN_SECONDS;
const CODE_LENGTH = OTP_CODE_LENGTH;
const CODE_LABEL = `${CODE_LENGTH}-digit code`;
// Two groups of four: 8 slots must fit a 390px screen inside the card.
const GROUP_SIZE = CODE_LENGTH / 2;
const ERROR_ID = 'email-code-error';

// ---- D7: the code step over a reload, and the wrong-code limit --------------------------
// sessionStorage (this tab only), cleared with every other person-scoped key at sign-out
// (lib/personScopedStorage) and on verify / "Use a different email".

export const CODE_STEP_KEY = 'auth_code_step_v1';
/** A reload this long after the send still reopens the code box. */
export const CODE_STEP_TTL_MS = 10 * 60 * 1000;
/** Wrong codes accepted before the box stops and asks for a new code. */
export const MAX_WRONG_CODES = 3;

type CodeStep = { email: string; mode: string; at: number; wrong: number };

const readRaw = (): CodeStep | null => {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(CODE_STEP_KEY) ?? 'null') as Partial<CodeStep> | null;
    if (!parsed || typeof parsed.email !== 'string' || !parsed.email || typeof parsed.mode !== 'string' || typeof parsed.at !== 'number') return null;
    return { email: parsed.email, mode: parsed.mode, at: parsed.at, wrong: typeof parsed.wrong === 'number' ? parsed.wrong : 0 };
  } catch {
    return null;
  }
};

const write = (step: CodeStep) => {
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
export const rememberCodeStep = (email: string, mode: string) => write({ email, mode, at: Date.now(), wrong: 0 });

export const forgetCodeStep = () => {
  try {
    sessionStorage.removeItem(CODE_STEP_KEY);
  } catch {
    /* nothing stored */
  }
};

const storedWrongCodes = (email: string): number => {
  const step = readRaw();
  return step && step.email === email ? step.wrong : 0;
};

/** When the code on screen was sent: the stored step for this address, else now (the parent has just sent it). */
const storedSentAt = (email: string): number => {
  const step = readRaw();
  return step && step.email === email ? step.at : Date.now();
};

/**
 * F5: wrong vs run out, decided by the CLIENT clock against the code lifetime. The server's
 * error shape cannot tell them apart (a wrong code is also "Token has expired or is invalid",
 * often with code otp_expired), so inside the lifetime every refused code counts as a wrong try.
 */
export const isCodeRunOut = (sentAt: number, now: number = Date.now()): boolean => now - sentAt >= OTP_LIFETIME_SECONDS * 1000;

const storeWrongCodes = (email: string, wrong: number) => {
  const step = readRaw();
  if (step && step.email === email) write({ ...step, wrong });
};

const LOCKED_MESSAGE = 'Too many tries. Send a new code to carry on.';
const EXPIRED_MESSAGE = 'This code has run out. Codes last a few minutes.';
/** Flow 4b: wrong and expired are different problems with different words; the soft limit counts down. */
export const wrongCodeMessage = (triesLeft: number): string =>
  `That code is not right. Check the latest email. ${triesLeft} ${triesLeft === 1 ? 'try' : 'tries'} left.`;

/** How long a send may be pending before its button says "Still sending". */
export const STILL_SENDING_MS = 3000;

/** True once `pending` has lasted STILL_SENDING_MS; the timer is cleared when it ends or on unmount. */
export function useStillSending(pending: boolean): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!pending) return;
    const id = setTimeout(() => setSlow(true), STILL_SENDING_MS);
    return () => clearTimeout(id);
  }, [pending]);
  return pending && slow;
}

export const sendingLabel = (stillSending: boolean) => (stillSending ? <>Still sending&hellip;</> : <>Sending&hellip;</>);

const MagicLinkConfirmation = ({ email, onResend, resendError, onChangeEmail, onVerified, showConsent, extraAction, raffleClaim = false }: MagicLinkConfirmationProps) => {
  const [countdown, setCountdown] = useState(COOLDOWN);
  const [isResending, setIsResending] = useState(false);
  const stillSending = useStillSending(isResending);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [wrongCodes, setWrongCodes] = useState(() => storedWrongCodes(email));
  const [expired, setExpired] = useState(false);
  const locked = wrongCodes >= MAX_WRONG_CODES;
  const verifying = useRef(false);
  // The last code sent for checking: a kept wrong code is never sent again unchanged.
  const lastTried = useRef('');
  const sentAt = useRef(storedSentAt(email));

  useEffect(() => {
    if (countdown <= 0) return;
    const id = setInterval(() => setCountdown((c) => c - 1), 1000);
    return () => clearInterval(id);
  }, [countdown]);

  const verify = async (token: string) => {
    if (verifying.current || locked) return;
    verifying.current = true;
    lastTried.current = token;
    setIsVerifying(true);
    setCodeError(null);
    try {
      const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
      if (error) throw error;
      trackAnalyticsEvent('auth_code_verified', { source: 'auth_page', route: 'returning' });
      trackAuthStep({ step: 'code_ok', outcome: 'ok' });
      // The code is spent now: whatever the hand-over does must never reach the wrong-code path below.
      try {
        await onVerified();
      } catch {
        /* the parent owns its own failures */
      }
    } catch (error) {
      const { code: errorCode, message: rawMessage } = (error as { code?: unknown; message?: unknown } | null) ?? {};
      const message = String(rawMessage || '').toLowerCase();
      const isInvalid = message.includes('invalid') || message.includes('expired') || errorCode === 'otp_expired';
      // Neither the message nor error.code tells wrong from run out (see isCodeRunOut): the send time does.
      const isExpired = isInvalid && isCodeRunOut(sentAt.current);
      trackAuthStep({ step: 'code_fail', outcome: !isInvalid ? 'error' : isExpired ? 'expired' : 'wrong' });
      let shown: string;
      if (isInvalid && isExpired) {
        setExpired(true);
        shown = EXPIRED_MESSAGE;
      } else if (isInvalid) {
        const wrong = wrongCodes + 1;
        setWrongCodes(wrong);
        storeWrongCodes(email, wrong);
        shown = wrong >= MAX_WRONG_CODES ? LOCKED_MESSAGE : wrongCodeMessage(MAX_WRONG_CODES - wrong);
      } else {
        shown = 'We could not check that code. Please try again.';
        // Never judged wrong (network, 429): the same code may be sent again by paste or autofill.
        lastTried.current = '';
      }
      setCodeError(shown);
      // A wrong code keeps the typed digits (red slots) so one slip is one fix; a run-out
      // code is cleared as before. The raffle neon screen keeps its old behaviour.
      if (isExpired || (DANCER_ONBOARDING_V3_ENABLED && raffleClaim)) setCode('');
    } finally {
      verifying.current = false;
      setIsVerifying(false);
    }
  };

  // input-otp fires onComplete only on a short-to-full change. A kept wrong code is
  // already full, so a different full code (one digit fixed, an autofill) is checked
  // here. The same code is not sent twice; verify guards double fire and lockout.
  const onCodeChange = (value: string) => {
    let cleaned = value.replace(/\D/g, '');
    const wasFull = code.length === CODE_LENGTH;
    const kept = wasFull && (code === lastTried.current || codeError !== null);
    // Typing into a box holding a failed code lands on its last slot (input-otp selects it):
    // a change there alone is the first digit of a new code, not a fix of the old one.
    const last = CODE_LENGTH - 1;
    if (kept && cleaned.length === CODE_LENGTH && cleaned !== code && cleaned.slice(0, last) === code.slice(0, last)) {
      cleaned = cleaned.slice(last);
    }
    setCode(cleaned);
    if (codeError) setCodeError(null);
    if (cleaned.length === CODE_LENGTH && cleaned !== lastTried.current && (codeError || wasFull)) void verify(cleaned);
  };

  // Back in a box that still holds a failed code: select all of it, so typing, a paste or
  // an autofill replaces the whole code instead of only the last digit.
  const onCodeFocus = (event: FocusEvent<HTMLInputElement>) => {
    if (!codeError || code.length !== CODE_LENGTH) return;
    const input = event.currentTarget;
    // After input-otp's own focus and tap handling, which select the last slot.
    requestAnimationFrame(() => {
      if (document.activeElement === input) input.setSelectionRange(0, CODE_LENGTH);
    });
  };

  // A pasted full code over a kept failed one replaces it whole (a native paste would
  // only fill the selected last slot).
  const onCodePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text/plain').replace(/\D/g, '');
    if (pasted.length !== CODE_LENGTH || code.length !== CODE_LENGTH || (code !== lastTried.current && !codeError)) return;
    event.preventDefault();
    setCode(pasted);
    setCodeError(null);
    if (pasted !== lastTried.current) void verify(pasted);
  };

  const handleResend = async () => {
    setIsResending(true);
    try {
      const outcome = await onResend();
      // H7: only a send that landed, or a "too soon" refusal (wait it out), restarts the wait;
      // a plain failure can be retried at once. The reason shows under the box (resendError).
      if (outcome !== 'failed') setCountdown(COOLDOWN);
      if (outcome === 'sent') {
        sentAt.current = Date.now();
        setCode('');
        setCodeError(null);
        setExpired(false);
      }
      // A send that landed started a fresh step (rememberCodeStep); a failed one keeps the count.
      setWrongCodes(storedWrongCodes(email));
    } finally {
      setIsResending(false);
    }
  };

  if (DANCER_ONBOARDING_V3_ENABLED && raffleClaim) {
    const resting = countdown > 0 && !locked && !expired;
    return (
      <div className="neon" data-testid="neon-auth-code">
        <NeonPhoto />
        <div className="neon-body" style={{ top: 215 }}>
          <h2 className="q">Check your email</h2>
          <p className="sub">{flags.raffleWinCopyV2 ? 'Type the 8 digit code we sent.' : 'Open it on this phone and type the 8 digit code we sent.'}</p>
          <div className="nauth-code">
            <InputOTP
              id="email-code"
              maxLength={CODE_LENGTH}
              value={code}
              onChange={onCodeChange}
              onFocus={onCodeFocus}
              onPaste={onCodePaste}
              onComplete={(value) => void verify(value)}
              disabled={isVerifying || locked || expired}
              autoFocus
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]*"
              aria-label={CODE_LABEL}
              aria-invalid={codeError || locked ? true : undefined}
              aria-describedby={ERROR_ID}
            >
              <div className="nauth-grp">
                {Array.from({ length: CODE_LENGTH }, (_, i) => (
                  <InputOTPSlot key={i} index={i} className="nauth-slot" />
                ))}
              </div>
            </InputOTP>
          </div>
          <p id={ERROR_ID} role="alert" aria-live="assertive" className="nauth-err">
            {locked ? LOCKED_MESSAGE : codeError || resendError}
          </p>
          {isVerifying && <p className="small" role="status">Checking code&hellip;</p>}
          {showConsent && <ConsentLine lead="Entering the code confirms you agree to our" />}
          <button type="button" className="cta" disabled={code.length < CODE_LENGTH || isVerifying || locked || expired} onClick={() => void verify(code)}>
            {isVerifying ? 'Checking\u2026' : 'Sign me in'}
          </button>
          <div className="nauth-links">
            <button type="button" className="lnk" disabled={resting || isResending} onClick={handleResend}>
              {isResending ? 'Sending\u2026' : locked || expired ? 'Send a new code' : resting ? `Resend code (${countdown}s)` : 'Resend code'}
            </button>
            <span aria-hidden="true">&middot;</span>
            <button type="button" className="lnk" onClick={onChangeEmail}>Use a different email</button>
          </div>
          {extraAction && (
            <button type="button" className="lnk" onClick={extraAction.onClick}>{extraAction.label}</button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center text-center space-y-4 py-2">
      <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center">
        <Mail className="w-5 h-5 text-primary" aria-hidden="true" />
      </div>

      <div className="space-y-1.5">
        <h1 className="text-xl font-bold">Check your email</h1>
        <p className="text-sm text-muted-foreground">
          We sent a sign-in email to{' '}
          <strong className="text-foreground">
            <EmailText email={email} />
          </strong>
          .
          <br />
          Click the link in the email, or enter the code from it.
        </p>
      </div>

      <div className="w-full space-y-2">
        <label htmlFor="email-code" className="block text-sm font-medium">
          {CODE_LABEL}
        </label>
        <div className="flex justify-center">
          <InputOTP
            id="email-code"
            maxLength={CODE_LENGTH}
            value={code}
            onChange={onCodeChange}
            onFocus={onCodeFocus}
            onPaste={onCodePaste}
            onComplete={(value) => void verify(value)}
            disabled={isVerifying || locked || expired}
            autoFocus
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]*"
            aria-label={CODE_LABEL}
            aria-invalid={codeError || locked ? true : undefined}
            aria-describedby={ERROR_ID}
          >
            {[0, 1].map((group) => (
              <Fragment key={group}>
                {group === 1 && <div role="separator" aria-hidden="true" className="mx-1 min-[360px]:mx-2 h-0.5 w-2 rounded bg-muted-foreground/50" />}
                {/* L20: narrower slots below 360px so all 8 fit a 320px screen. */}
                <InputOTPGroup className="gap-1 min-[360px]:gap-1.5">
                  {Array.from({ length: GROUP_SIZE }, (_, i) => (
                    <InputOTPSlot
                      key={i}
                      index={group * GROUP_SIZE + i}
                      className={`h-12 w-7 min-[440px]:w-9 rounded-md border bg-card text-base ${codeError || locked ? 'border-[#f26b6b]' : ''}`}
                    />
                  ))}
                </InputOTPGroup>
              </Fragment>
            ))}
          </InputOTP>
        </div>
        {/* Always mounted so screen readers announce the text when it appears. */}
        <p id={ERROR_ID} role="alert" aria-live="assertive" className="text-sm text-destructive">
          {locked ? LOCKED_MESSAGE : codeError || resendError}
        </p>
        {isVerifying && <p className="text-sm text-muted-foreground" role="status">Checking code&hellip;</p>}
        {/* The code auto-submits: there is no Continue, so the line names what it does. */}
        {showConsent && <ConsentLine lead="Entering the code confirms you agree to our" />}
      </div>

      <div className="w-full space-y-2">
        <Button
          variant={locked || expired ? 'default' : 'secondary'}
          className="w-full min-h-[44px] rounded-full"
          disabled={(countdown > 0 && !locked && !expired) || isResending}
          onClick={handleResend}
        >
          {isResending ? sendingLabel(stillSending) : locked || expired ? 'Send a new code' : countdown > 0 ? `Send a new code in ${countdown}s` : 'Send a new code'}
        </Button>

        <Button variant="ghost" className="w-full min-h-[44px] text-muted-foreground" onClick={onChangeEmail}>
          Use a different email
        </Button>

        {extraAction && (
          <Button variant="ghost" className="w-full min-h-[44px] text-muted-foreground" onClick={extraAction.onClick}>
            {extraAction.label}
          </Button>
        )}
      </div>
    </div>
  );
};

export default MagicLinkConfirmation;
