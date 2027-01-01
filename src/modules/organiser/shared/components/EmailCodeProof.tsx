import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { Loader2, MailCheck } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { flags } from '@/lib/featureFlags';
import { ORG_PATHS } from '../../shell/paths';
import { DoorPanel } from '@/components/auth/DoorPanel';
import { classifyVerifyError } from '@/lib/codeStep';
import { signupDoorData, type SignupDoor } from '@/lib/signupDoor';
import { signinDoorsWrongCode } from '@/lib/signInWords';
import { emptyDigits } from '@/modules/tickets/CodeBoxes';
import { OTP_CODE_LENGTH, OTP_RATE_LIMITED_MESSAGE, OTP_RESEND_COOLDOWN_SECONDS, ROLE_INTENT_META_KEY, SIGNUP_INVITE_ONLY_DESCRIPTION, SIGNUP_INVITE_ONLY_TITLE, isOtpRateLimitedError, isSignupAllowlistRefusal } from '@/lib/auth-otp-routing';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/**
 * D-7 / D-11: prove the mailbox without leaving the page. Sends a one-time
 * code to the signed-in email and verifies it, which replaces the session
 * with one whose `amr` carries `otp` -- the evidence claim_organiser_v1
 * accepts. `onProven` runs once the new session is in place. `returnTo` is
 * where the emailed LINK lands (the code path never leaves the page): /account
 * by default, the public organiser page when the proof was asked for there.
 *
 * It can sit inside a <form> (the create-organiser form shows it on a
 * mailbox_unproven refusal), so every button is type="button" and Enter in
 * the code box confirms the code instead of submitting the outer form.
 */
/** The project's configured code length varies (prod and E2E use 8, the default is 6), so accept 6 to 10 digits (S7). */
export const EMAIL_CODE_PATTERN = /^\d{6,10}$/;
export const EMAIL_CODE_MAX_LENGTH = 10;

/** For a caller that draws the code box again (front door, case 37): it holds the time Resend opens, so the countdown runs on. */
export const ResendClock = createContext<{ secondsLeft: () => number; start: (seconds: number) => void } | null>(null);

/**
 * Opt-in look for the claim screen (plans/spec-claim code, proof, sendfail, badcode): px sizes, full-width code box,
 * bordered Resend, no mail icon. Without `look` every other caller renders exactly the markup it always had.
 */
export const codeProofPlain = {
  box: 'mt-[8px] rounded-[8px] border border-[#664300] bg-[#140d00] p-[12px] text-[14px] leading-[19.6px] text-white',
  text: 'my-[14px] text-[14px] leading-[19.6px] text-white',
  label: 'my-[13px] block text-[13px] leading-[18.2px] text-white',
  input: 'mb-[10px] mt-[6px] block h-[44px] w-full rounded-[12px] border border-[#333] bg-black px-[12px] text-[16px] text-white',
  main: 'flex h-[44px] items-center gap-[6px] rounded-full bg-[#ffa600] px-[12px] text-[14px] font-semibold text-black disabled:opacity-50',
  resend: 'flex h-[44px] items-center rounded-[12px] border border-[#333] px-[12px] text-[14px] font-semibold text-white disabled:opacity-50',
  bad: 'my-[14px] text-[14px] leading-[19.6px] text-[#f87171]',
};
export type CodeProofLook = typeof codeProofPlain;

/**
 * Opt-in cream box (flag signinDoors), only for a door where a signed-out person claims or starts a page. The words are
 * for the moment before the code has gone; `onOtherEmail` left out = no way to another email from here.
 */
export type CodeProofCream = { title?: string; hint?: string; onOtherEmail?: () => void };

/**
 * `createUser`: the first send may create the account (a person with no account claiming from a link). Off by
 * default: every other caller proves a mailbox that already has an account. A new account is tagged organiser only.
 * `door`: the way-in label of that new account; every `createUser` caller passes one (signupDoor.source.test).
 */
/**
 * `alreadySent` (off by default): a code went to this email before this mount (the caller remembers it across a reload),
 * so the code box and Resend show at once and nothing is sent again: a second code would make the first one useless.
 */
export function EmailCodeProof({ email, onProven, returnTo = ORG_PATHS.home, createUser = false, door, look, cream, onSendFailed, autoSend = false, onAutoSent, alreadySent = false }: { email: string; onProven: () => void; returnTo?: string; createUser?: boolean; door?: SignupDoor; look?: CodeProofLook; cream?: CodeProofCream; onSendFailed?: (failed: boolean) => void; autoSend?: boolean; onAutoSent?: () => void; alreadySent?: boolean }) {
  const [sent, setSent] = useState(alreadySent);
  const [code, setCode] = useState('');
  const [digits, setDigits] = useState(() => emptyDigits(OTP_CODE_LENGTH));
  const [verifying, setVerifying] = useState(false);
  const checking = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clock = useContext(ResendClock);
  const [cooldown, setCooldown] = useState(() => clock?.secondsLeft() ?? 0);
  const codeRef = useRef<HTMLInputElement>(null);
  // One send at a time: two taps can land before the button re-renders disabled.
  const sending = useRef(false);
  const autoSent = useRef(false);
  /** When the code went; unknown (alreadySent) counts from now. Only the cream box reads it. */
  const [mountedAt] = useState(() => Date.now());
  const sentAt = useRef(mountedAt);
  const codeId = useId();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  /** Resend waits as long as the server does (hunt_w3_b40_fixed). */
  const startWait = () => {
    setCooldown(OTP_RESEND_COOLDOWN_SECONDS);
    clock?.start(OTP_RESEND_COOLDOWN_SECONDS);
  };

  const send = async () => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    const { error: sendError } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: createUser,
        emailRedirectTo: `${window.location.origin}/auth/callback?returnTo=${encodeURIComponent(returnTo)}`,
        ...(createUser ? { data: { [ROLE_INTENT_META_KEY]: ['organiser'], user_type: 'organiser', ...(door ? signupDoorData(door) : {}) } } : {}),
      },
    }).finally(() => { sending.current = false; });
    setBusy(false);
    if (sendError) {
      onSendFailed?.(!sent);
      if (isSignupAllowlistRefusal(sendError, createUser)) {
        setError(`${SIGNUP_INVITE_ONLY_TITLE}. ${SIGNUP_INVITE_ONLY_DESCRIPTION}`);
        return;
      }
      if (isOtpRateLimitedError(sendError)) {
        setError(OTP_RATE_LIMITED_MESSAGE);
        startWait();
        return;
      }
      setError('We could not send the code. Please try again in a moment.');
      return;
    }
    onSendFailed?.(false);
    setSent(true);
    sentAt.current = Date.now();
    setDigits(emptyDigits(OTP_CODE_LENGTH));
    startWait();
  };

  // The caller's own button was already "Email me a code": send now, once. The caller then drops autoSend,
  // so a later remount never sends by itself.
  useEffect(() => {
    if (!autoSend || autoSent.current) return;
    autoSent.current = true;
    onAutoSent?.();
    void send();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSend]);

  // The send button unmounts once the code box shows: keep focus on the next step.
  useEffect(() => {
    if (sent) codeRef.current?.focus();
  }, [sent]);

  /** True once proven. */
  const verify = async (token = code.trim()): Promise<boolean> => {
    if (!EMAIL_CODE_PATTERN.test(token)) {
      setError('Enter the code from your email.');
      return false;
    }
    setBusy(true);
    setError(null);
    const { error: verifyError } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
    if (verifyError) {
      setBusy(false);
      // Only a wrong code empties the cream boxes (they check by themselves); an unchecked one stays to be tried again.
      const why = classifyVerifyError(verifyError);
      if (why === 'wrong_code') setDigits(emptyDigits(OTP_CODE_LENGTH));
      setError(why === 'rate_limited' ? OTP_RATE_LIMITED_MESSAGE : why === 'network' ? 'We could not check that code. Please try again.' : cream ? signinDoorsWrongCode(sentAt.current) : 'That code did not work. Check it against the latest email, or send a new code.');
      return false;
    }
    if (flags.severalEmails) {
      // Wait for the account swap; stop (no onProven) when there is no session to act on.
      let after = null;
      try {
        const { sessionAfterSwap } = await import('@/lib/accountSwap');
        after = await sessionAfterSwap();
      } catch {
        after = null;
      }
      if (!after) { setBusy(false); return false; }
    }
    setBusy(false);
    onProven();
    return true;
  };

  if (cream) {
    const onCode = async (token: string) => {
      if (checking.current || sending.current) return;
      checking.current = true;
      setVerifying(true);
      // Proven: the box stays shut while the door moves on, since the code is spent.
      if (await verify(token)) return;
      checking.current = false;
      setVerifying(false);
    };
    return (
      <div data-testid="email-code-proof">
        <DoorPanel
          step={sent ? 'code' : 'email'} title={cream.title ?? 'Check your email'} hint={cream.hint ?? `To prove ${email} is yours, we\u2019ll email you a code.`} button="Email me a code"
          email={email} fixedEmail onSend={() => void send()} onOtherEmail={verifying ? undefined : cream.onOtherEmail} error={error}
          digits={digits} onDigits={setDigits} onCode={(token) => void onCode(token)} retry={digits.every(Boolean)}
          busy={sent ? verifying : busy} wait={cooldown} resending={busy && !verifying} onResend={() => void send()}
        />
      </div>
    );
  }

  const spin = busy && <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />;
  const onCodeKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (!busy) void verify();
  };
  const codeProps = {
    id: codeId, ref: codeRef, inputMode: 'numeric' as const, autoComplete: 'one-time-code', enterKeyHint: 'done' as const,
    maxLength: EMAIL_CODE_MAX_LENGTH, value: code, onChange: (e: React.ChangeEvent<HTMLInputElement>) => setCode(e.target.value.replace(/\D/g, '')),
    onKeyDown: onCodeKey, 'aria-label': 'The code from your email', 'data-testid': 'email-code-input',
  };
  const resendText = cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend';

  if (look) {
    return (
      <div className={look.box} data-testid="email-code-proof">
        <p className={look.text} role="status" data-testid="email-code-status">
          {sent ? (
            <>We&rsquo;ve emailed a code to <b className="break-all">{email}</b>. It can take a minute; check your spam folder too.</>
          ) : (
            <>To prove <b className="break-all">{email}</b> is yours, we&rsquo;ll email you a code.</>
          )}
        </p>
        {sent ? (
          <>
            <label htmlFor={codeId} className={look.label}>Code from your email</label>
            <input {...codeProps} className={look.input} />
            <div className="flex flex-wrap gap-[8px]">
              <button type="button" className={look.main} onClick={() => void verify()} disabled={busy} data-testid="email-code-verify">{spin}Confirm</button>
              <button type="button" className={look.resend} onClick={() => void send()} disabled={busy || cooldown > 0} data-testid="email-code-resend">{resendText}</button>
            </div>
          </>
        ) : (
          <button type="button" className={look.main} onClick={() => void send()} disabled={busy} data-testid="email-code-send">{spin}Email me a code</button>
        )}
        {error && <p className={look.bad} role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 space-y-2" data-testid="email-code-proof">
      <p className="text-sm flex items-start gap-2" role="status" data-testid="email-code-status">
        <MailCheck className="w-4 h-4 mt-0.5 shrink-0 text-primary" aria-hidden="true" />
        {sent ? (
          <span>
            We&rsquo;ve emailed a code to <strong className="break-all">{email}</strong>. It can take a minute; check your spam folder too.
          </span>
        ) : (
          <span>
            To prove <strong className="break-all">{email}</strong> is yours, we&rsquo;ll email you a code.
          </span>
        )}
      </p>
      {sent ? (
        <div className="space-y-1">
          <Label htmlFor={codeId} className="text-xs">Code from your email</Label>
          <div className="flex flex-wrap gap-2">
            <Input
              id={codeId}
              ref={codeRef}
              inputMode="numeric"
              autoComplete="one-time-code"
              enterKeyHint="done"
              maxLength={EMAIL_CODE_MAX_LENGTH}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                if (!busy) void verify();
              }}
              className="min-h-[44px] w-36 text-[16px] tracking-widest"
              aria-label="The code from your email"
              data-testid="email-code-input"
            />
            <Button type="button" size="sm" className="rounded-full min-h-[44px]" onClick={() => void verify()} disabled={busy} data-testid="email-code-verify">
              {busy && <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />} Confirm
            </Button>
            <Button type="button" size="sm" variant="ghost" className="min-h-[44px]" onClick={() => void send()} disabled={busy || cooldown > 0} data-testid="email-code-resend">
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend'}
            </Button>
          </div>
        </div>
      ) : (
        <Button type="button" size="sm" className="rounded-full min-h-[44px]" onClick={() => void send()} disabled={busy} data-testid="email-code-send">
          {busy && <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />} Email me a code
        </Button>
      )}
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
    </div>
  );
}
