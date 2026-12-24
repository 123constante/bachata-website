// The real sign-in behind the drawn box (SignInBox): the email, the code and the hand-over, inside the popup.
// The PAGE keeps this mounted while it is open and owns what follows (`onSignedIn`). Load it lazily, on the tap.
// Keep its imports to shared leaf modules, never the event route chunk (see LevelRatingSignInSheet).
import { useEffect, useRef, useState } from 'react';
import { SignInBox } from '@/components/auth/SignInBox';
import { nightCard, type SignInNight } from '@/components/auth/signInNight';
import { useAuth } from '@/hooks/useAuth';
import { useEmailCodeSignIn, type SendResult } from '@/hooks/useEmailCodeSignIn';
import { trackAnalyticsEvent } from '@/lib/analytics';
import {
  OTP_CODE_LENGTH,
  PENDING_ROLE_INTENT_KEY,
  SIGNUP_INVITE_ONLY_DESCRIPTION,
  SIGNUP_INVITE_ONLY_TITLE,
  isFirstSignIn,
} from '@/lib/auth-otp-routing';
import { forgetCodeStep, readCodeStep } from '@/lib/codeStep';
import { isValidEmail } from '@/lib/contactValidation';
import { flags } from '@/lib/featureFlags';
import { readLastAuthEmail } from '@/lib/lastAuthEmail';
import { acceptTerms } from '@/lib/termsConsent';
import { emptyDigits } from '@/modules/tickets/CodeBoxes';

const NAME_SHOWS = 'Your first name shows on the nights you\u2019re going to.';
const DOORS = {
  going: { surface: 'popup_going', title: 'Say you\u2019re going', reason: NAME_SHOWS },
  fest: { surface: 'popup_fest', title: 'Say you\u2019re going', reason: NAME_SHOWS },
  level: { surface: 'popup_level', title: 'Save your answer', reason: 'Your answer is kept for you.' },
  who: { surface: 'popup_who', title: 'See who\u2019s coming', reason: NAME_SHOWS },
} as const;

const BAD_EMAIL = 'Enter a valid email, like name@example.com.';
const NO_SIGNAL = 'No signal. Your email is kept. Try again when you\u2019re back online.';
const LOCKED = 'Too many tries. Send a new code to carry on.';
const SEND_FAILED = 'We couldn\u2019t send the email. Try again.';
const SEND_ERRORS: Partial<Record<SendResult, string>> = {
  rate_limited: 'Too many emails. Wait a minute, then try again.',
  blocked_domain: 'Sign-up with this email provider is not accepted. Please use another email.',
  invite_only: `${SIGNUP_INVITE_ONLY_TITLE}. ${SIGNUP_INVITE_ONLY_DESCRIPTION}`,
  signup_disabled: 'We can\u2019t create new accounts right now.',
};
const FAULTS = {
  locked: LOCKED,
  expired: 'This code has run out. Codes last a few minutes.',
  unchecked: 'We could not check that code. Please try again.',
};
const wrongText = (left: number) => `That code is not right. Check the latest email. ${left} ${left === 1 ? 'try' : 'tries'} left.`;

/** As /auth cleans a typed address. */
const cleanEmail = (v: string) => v.trim().toLowerCase().replace(/^mailto:/, '').replace(/^<+|>+$/g, '').replace(/\s+/g, '');

/** One popup send at a time on this page: a box closed mid-send and opened at another door waits for the first. */
let running: Promise<unknown> | null = null;
/** Outside the component: a render-scoped function may not write module state. */
const holdSend = (send: Promise<unknown>) => {
  running = send;
  void send.then(() => { if (running === send) running = null; });
};

export type SignInPopupProps = {
  door: keyof typeof DOORS;
  /** Level door: the tapped answer, e.g. "Strong". */
  answer?: string | null;
  night?: SignInNight | null;
  /** This page, as a path (the hook makes it the full address on an event's own domain). */
  returnTo: string;
  /** Keep the tap on this device. Runs at the send, and again after the code (an account swap drops it). */
  onRemember?: () => void;
  /** Closed by the person, or the sign-in stopped: forget the tap. */
  onClose: () => void;
  /** Signed in: go to this address. It runs the claims, the questions and the return. */
  onSignedIn: (href: string) => void;
  /** The session came from somewhere else (another tab, the emailed link): close, keep the tap. */
  onSignedInElsewhere: () => void;
};

const SignInPopup = ({ door, answer, night, returnTo, onRemember, onClose, onSignedIn, onSignedInElsewhere }: SignInPopupProps) => {
  const { surface, title, reason } = DOORS[door];
  const { user } = useAuth();
  const [email, setEmail] = useState(readLastAuthEmail);
  const [codeEmail, setCodeEmail] = useState<string>();
  const [digits, setDigits] = useState(() => emptyDigits(OTP_CODE_LENGTH));
  const [sendError, setSendError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [finishing, setFinishing] = useState<'new' | 'known' | null>(null);
  const boxes = useRef<Array<HTMLInputElement | null>>([]);
  const sendingNow = useRef(false);
  // This box is checking a code, or already took a session: a session that appears now is not "elsewhere".
  const ownSession = useRef(false);
  const closed = useRef(false);
  const done = useRef(false);

  const close = () => {
    closed.current = true;
    onClose();
  };

  const auth = useEmailCodeSignIn({
    surface,
    returnTo,
    codeEmail,
    skipRefusedCode: true,
    tellBlockedDomain: true,
    verifiedRoute: (u) => (isFirstSignIn(u) ? 'new' : 'returning'),
    onVerified: async (u) => {
      done.current = true;
      setFinishing(isFirstSignIn(u) ? 'new' : 'known');
      forgetCodeStep();
      if (!closed.current) onRemember?.();
      // As /auth: the line under the button is the consent; /auth/callback records it again without this mark.
      if (await acceptTerms()) {
        try { sessionStorage.setItem('terms_recorded_this_signup', '1'); } catch { /* recorded twice: harmless */ }
      }
      onSignedIn(auth.callbackHref);
    },
  });
  const { codeFault, locked } = auth;

  const signedIn = Boolean(user && !user.is_anonymous);
  useEffect(() => {
    if (!signedIn || ownSession.current) return;
    ownSession.current = true;
    void (async () => {
      if (flags.severalEmails) {
        // Nothing is saved until a second email has been moved to the main account.
        const session = await import('@/lib/accountSwap').then((m) => m.sessionAfterSwap()).catch(() => null);
        if (closed.current) return;
        if (!session) return close();
        if (codeEmail) onRemember?.();
      }
      forgetCodeStep();
      onSignedInElsewhere();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the answers are read when the session appears or a check ends
  }, [signedIn, auth.isVerifying]);

  /** One real send. Never two at once, whatever door asked. */
  const deliver = (address: string): Promise<SendResult> => {
    trackAnalyticsEvent('auth_code_send_clicked', { source: surface, route: 'unknown' });
    const result = auth.send({ email: address, createUser: true });
    holdSend(result);
    return result;
  };
  const sendWords = (result: SendResult): string =>
    SEND_ERRORS[result] ?? (navigator.onLine === false ? NO_SIGNAL : SEND_FAILED);

  const onSend = async () => {
    if (sendingNow.current) return;
    const address = cleanEmail(email);
    if (!isValidEmail(address)) return setSendError(BAD_EMAIL);
    sendingNow.current = true;
    setSending(true);
    setSendError(null);
    try {
      while (running) await running;
      if (closed.current) return;
      onRemember?.();
      // A code went to this address minutes ago (reload, Back, closed box): its code box, no second email.
      if (readCodeStep('signin')?.email === address) return setCodeEmail(address);
      // As /auth on a sign-in: no role left over from an earlier sign-up form.
      try {
        localStorage.removeItem('pending_profile_role');
        localStorage.removeItem(PENDING_ROLE_INTENT_KEY);
      } catch { /* storage blocked: nothing was kept */ }
      const result = await deliver(address);
      if (result === 'sent') setCodeEmail(address);
      else setSendError(sendWords(result));
    } finally {
      sendingNow.current = false;
      setSending(false);
    }
  };

  const onResend = () => {
    if (!codeEmail || auth.resting) return;
    setSendError(null);
    void auth.resend(async () => {
      while (running) await running;
      const result = await deliver(codeEmail);
      if (result === 'sent') setDigits(emptyDigits(OTP_CODE_LENGTH));
      else setSendError(sendWords(result));
      return result === 'sent' ? 'sent' : result === 'rate_limited' ? 'wait' : 'failed';
    });
  };

  const onCode = async (code: string) => {
    if (code.length !== OTP_CODE_LENGTH || ownSession.current) return;
    setSendError(null);
    ownSession.current = true;
    const end = await auth.verify(code);
    if (end === 'stopped') return close();
    // Not signed in by this code (a good one leaves the page): look out for other sessions again.
    if (!done.current) ownSession.current = false;
  };

  const onOtherEmail = () => {
    setCodeEmail(undefined);
    setSendError(null);
    setDigits(emptyDigits(OTP_CODE_LENGTH));
  };

  const faultText = !codeFault ? (locked ? LOCKED : null) : codeFault.kind === 'wrong' ? wrongText(codeFault.triesLeft) : FAULTS[codeFault.kind];
  return (
    <SignInBox
      open
      onClose={() => { if (!finishing) close(); }}
      title={title}
      reason={answer ? `Your answer, ${answer}, is kept for you.` : reason}
      night={nightCard(night)}
      step={finishing ? 'finishing' : codeEmail ? 'code' : 'email'}
      email={codeEmail ?? email}
      onEmail={(v) => { setEmail(v); setSendError(null); }}
      onSend={() => void onSend()}
      digits={digits}
      onDigits={(d) => {
        setDigits(d);
        setSendError(null);
        // A refused code is not checked twice, so its words stay until another code is.
        if (codeFault?.kind !== 'wrong') auth.clearCodeFault();
      }}
      onCode={(c) => void onCode(c)}
      boxes={boxes}
      busy={sending || auth.isVerifying}
      error={sendError ?? (codeEmail ? faultText : null)}
      wait={auth.resting ? auth.countdown : 0}
      onResend={onResend}
      locked={locked}
      retry={codeFault?.kind === 'unchecked' && digits.every(Boolean)}
      resending={auth.isResending}
      questionsNext={finishing === 'new'}
      onOtherEmail={onOtherEmail}
    />
  );
};

export default SignInPopup;
