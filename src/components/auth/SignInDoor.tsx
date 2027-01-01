// The real sign-in behind the on-page box (SignInPanel): the email, the code and the hand-over to /auth/callback,
// which runs the claims, the sign-up questions and the return. Load it lazily.
// The PAGE owns a signed-in visitor (any tab): it moves on by itself, except between onChecking(true) and
// onChecking(false), when this box is signing in and does the leaving.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { SignInPanel } from '@/components/auth/SignInPanel';
import { useEmailCodeSignIn, type SendResult } from '@/hooks/useEmailCodeSignIn';
import type { SignupDoor } from '@/lib/signupDoor';
import { OTP_CODE_LENGTH, PENDING_ROLE_INTENT_KEY, SIGNUP_HELP_WHATSAPP_URL, isFirstSignIn } from '@/lib/auth-otp-routing';
import { forgetCodeStep, readCodeStep, rememberCodeStep, write } from '@/lib/codeStep';
import { isValidEmail } from '@/lib/contactValidation';
import { readLastAuthEmail } from '@/lib/lastAuthEmail';
import { BAD_EMAIL, cleanEmail, faultWords, holdSend, sendRunning, sendWords } from '@/lib/signInWords';
import { acceptTerms } from '@/lib/termsConsent';
import { emptyDigits } from '@/modules/tickets/CodeBoxes';

export type SignInDoorProps = {
  /** 'page' = the whole screen (/auth); 'inline' = a box on another page. */
  place: 'page' | 'inline';
  title: string;
  /** Small line under the button. */
  reason?: string;
  hint?: string;
  button?: string;
  /** false: no Terms line, and none is recorded here. */
  consent?: boolean;
  notice?: string | null;
  returnTo?: string | null;
  /** Where the sign-in happens, for analytics. */
  surface: SignupDoor;
  /** The way-in label, only where it differs from `surface`. */
  door?: SignupDoor;
  /** The caller's own answer; never worked out here. It names the saved code step and rides to /auth/callback. */
  mode?: 'signin' | 'signup';
  createUser?: boolean;
  /** What a new account signs up as; left out = any older choice on this device is dropped. */
  signUpRole?: { role: string; roles: readonly string[] } | null;
  /** The role above is still loading: a tap on the button waits for it. */
  hold?: boolean;
  /** Start with the last email used on this device. */
  prefill?: boolean;
  /** Shown under the invite-only refusal; left out on an inline box = the WhatsApp link its words point to. */
  inviteHelp?: (email: string) => ReactNode;
  onSent?: () => void;
  onChecking?: (checking: boolean) => void;
};

/** The saved code step's name. An inline box is one door of many: its step also carries which address it returns to, or
 *  the next door would open on this one's code, with this one's roles stored. A hash, so no link token is kept here. */
const stepName = (place: 'page' | 'inline', mode: string, returnTo?: string | null): string => {
  if (place === 'page') return mode;
  let hash = 5381;
  for (const ch of returnTo ?? '') hash = (hash * 33 + ch.charCodeAt(0)) >>> 0;
  return `${mode}:${hash.toString(36)}`;
};

const MESSAGE_US = (
  <a href={SIGNUP_HELP_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center justify-center text-[13px] font-semibold text-[#161412] underline underline-offset-2">
    Message us on WhatsApp
  </a>
);

const SignInDoor = ({ place, title, reason = '', hint, button, consent = true, notice, returnTo, surface, door, mode = 'signin', createUser = true, signUpRole, hold = false, prefill = true, inviteHelp, onSent, onChecking }: SignInDoorProps) => {
  const navigate = useNavigate();
  const step = stepName(place, mode, returnTo);
  const [email, setEmail] = useState(() => (prefill ? readLastAuthEmail() : ''));
  // A reload within 10 minutes of the send opens the code step again, with nothing re-sent.
  const [codeEmail, setCodeEmail] = useState(() => readCodeStep(step)?.email);
  const [digits, setDigits] = useState(() => emptyDigits(OTP_CODE_LENGTH));
  const [failed, setFailed] = useState<SendResult | 'bad_email' | null>(null);
  const [sending, setSending] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [finishing, setFinishing] = useState<'new' | 'known' | null>(null);
  const boxes = useRef<Array<HTMLInputElement | null>>([]);
  const sendingNow = useRef(false);
  const checking = useRef(false);
  const done = useRef(false);
  const gone = useRef(false);
  // The step left by "Use a different email": typing the same address again reopens it, tries and all.
  const leftStep = useRef<ReturnType<typeof readCodeStep>>(null);

  useEffect(() => {
    gone.current = false;
    return () => { gone.current = true; };
  }, []);

  const auth = useEmailCodeSignIn({
    surface,
    door,
    mode,
    returnTo,
    // /auth is handed the final address already.
    fullReturnOnEventHost: place !== 'page',
    codeEmail,
    skipRefusedCode: true,
    tellBlockedDomain: true,
    verifiedRoute: (u) => (isFirstSignIn(u) ? 'new' : 'returning'),
    onVerified: async (u, handOver) => {
      done.current = true;
      setFinishing(isFirstSignIn(u) ? 'new' : 'known');
      forgetCodeStep();
      // The line under the button is the consent. A failed record is tried again by /auth/callback (no mark).
      const recorded = consent && await acceptTerms();
      handOver(() => {
        if (recorded) {
          try { sessionStorage.setItem('terms_recorded_this_signup', '1'); } catch { /* recorded twice: harmless */ }
        }
        navigate(auth.callbackHref, { replace: true });
      });
    },
  });
  const { codeFault, locked } = auth;

  const deliver = async (address: string): Promise<SendResult> => {
    const send = auth.send({ email: address, createUser });
    holdSend(send);
    const result = await send;
    if (result === 'sent') {
      // The hook saved the step under the plain mode.
      if (step !== mode) rememberCodeStep(address, step);
      onSent?.();
    } else setFailed(result);
    return result;
  };

  const onSend = async () => {
    if (sendingNow.current) return;
    const address = cleanEmail(email);
    if (!isValidEmail(address)) return setFailed('bad_email');
    setFailed(null);
    setWaiting(hold);
    if (hold) return;
    sendingNow.current = true;
    setSending(true);
    try {
      while (sendRunning()) await sendRunning();
      if (gone.current) return;
      if (leftStep.current?.email === address) write(leftStep.current);
      leftStep.current = null;
      if (readCodeStep(step)?.email === address) return setCodeEmail(address);
      try {
        if (signUpRole) {
          localStorage.setItem('pending_profile_role', signUpRole.role);
          localStorage.setItem(PENDING_ROLE_INTENT_KEY, JSON.stringify(signUpRole.roles));
        } else {
          localStorage.removeItem('pending_profile_role');
          localStorage.removeItem(PENDING_ROLE_INTENT_KEY);
        }
      } catch { /* storage blocked: the sign-up questions ask */ }
      if (await deliver(address) === 'sent') setCodeEmail(address);
    } finally {
      sendingNow.current = false;
      setSending(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the held tap goes out once, when the roles arrive
    if (waiting && !hold) void onSend();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one send, when the wait ends
  }, [waiting, hold]);

  const onResend = () => {
    if (!codeEmail || auth.resting) return;
    setFailed(null);
    void auth.resend(async () => {
      while (sendRunning()) await sendRunning();
      const result = await deliver(codeEmail);
      if (result === 'sent') setDigits(emptyDigits(OTP_CODE_LENGTH));
      return result === 'sent' ? 'sent' : result === 'rate_limited' ? 'wait' : 'failed';
    });
  };

  const toEmailStep = () => {
    forgetCodeStep();
    setCodeEmail(undefined);
    setFailed(null);
    setDigits(emptyDigits(OTP_CODE_LENGTH));
  };

  const onCode = async (code: string) => {
    if (code.length !== OTP_CODE_LENGTH || checking.current) return;
    setFailed(null);
    checking.current = true;
    onChecking?.(true);
    // A good code whose account move failed: the code is spent, and the account screen says what to do.
    if (await auth.verify(code) === 'stopped') toEmailStep();
    // Signed in by this code: this box leaves the page. Otherwise the page may act on other sessions again.
    if (done.current) return;
    checking.current = false;
    onChecking?.(false);
  };

  const error = failed === 'bad_email' ? BAD_EMAIL : failed ? sendWords(failed) : codeEmail ? faultWords(auth) : null;
  return (
    <SignInPanel
      place={place}
      title={title}
      reason={reason}
      hint={hint}
      button={button}
      consent={consent}
      notice={notice ?? undefined}
      step={finishing ? 'finishing' : codeEmail ? 'code' : 'email'}
      email={codeEmail ?? email}
      onEmail={(v) => { setEmail(v); setFailed(null); }}
      onSend={() => void onSend()}
      digits={digits}
      onDigits={(d) => {
        setDigits(d);
        setFailed(null);
        // A refused code is not checked twice, so its words stay until another code is.
        if (codeFault?.kind !== 'wrong') auth.clearCodeFault();
      }}
      onCode={(c) => void onCode(c)}
      boxes={boxes}
      busy={sending || waiting || auth.isVerifying}
      error={error}
      errorHelp={failed === 'invite_only' ? inviteHelp?.(cleanEmail(email)) ?? (place === 'inline' ? MESSAGE_US : undefined) : undefined}
      wait={auth.resting ? auth.countdown : 0}
      onResend={onResend}
      locked={locked}
      retry={(codeFault?.kind === 'unchecked' || codeFault?.kind === 'wait') && digits.every(Boolean)}
      resending={auth.isResending}
      questionsNext={finishing === 'new'}
      onOtherEmail={() => {
        leftStep.current = readCodeStep(step);
        toEmailStep();
      }}
    />
  );
};

export default SignInDoor;
