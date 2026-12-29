// What the sign-in popup (SignInPopup) and the on-page box (SignInDoor) share: the words for each failure,
// the clean-up of a typed address, and "one send at a time". No React.
import type { SendResult, useEmailCodeSignIn } from '@/hooks/useEmailCodeSignIn';
import { OTP_LIFETIME_SECONDS, SIGNUP_INVITE_ONLY_DESCRIPTION, SIGNUP_INVITE_ONLY_TITLE } from '@/lib/auth-otp-routing';

export const BAD_EMAIL = 'Enter a valid email, like name@example.com.';
const NO_SIGNAL = 'No signal. Your email is kept. Try again when you\u2019re back online.';
const LOCKED = 'Too many tries. Send a new code to carry on.';
const SEND_FAILED = 'We couldn\u2019t send the email. Try again.';
const SEND_ERRORS: Partial<Record<SendResult, string>> = {
  rate_limited: 'Too many emails. Wait a minute, then try again.',
  blocked_domain: 'Sign-up with this email provider is not accepted. Please use another email.',
  invite_only: `${SIGNUP_INVITE_ONLY_TITLE}. ${SIGNUP_INVITE_ONLY_DESCRIPTION}`,
  signup_disabled: 'We can\u2019t create new accounts right now.',
  no_account: 'No account for this email yet.',
};
const NOT_RIGHT = 'That code is not right. Check the latest email.';
const RUN_OUT = 'This code has run out. Codes last a few minutes.';
/**
 * A refused code, in the cream box's words. The server answers a wrong and a run-out code the same way, so the send time
 * tells them apart, as in useEmailCodeSignIn. No tries count: the doors that call this directly have no limit of their own.
 */
export const signinDoorsWrongCode = (sentAt: number): string =>
  Date.now() - sentAt >= OTP_LIFETIME_SECONDS * 1000 ? RUN_OUT : NOT_RIGHT;
const FAULTS = {
  locked: LOCKED,
  expired: RUN_OUT,
  unchecked: 'We could not check that code. Please try again.',
  wait: 'Too many tries just now. Wait a minute, then try again.',
  used: 'That code may already have been used, or is not right. Get a new code below.',
};
const wrongText = (left: number) => `${NOT_RIGHT} ${left} ${left === 1 ? 'try' : 'tries'} left.`;

export const sendWords = (result: SendResult): string =>
  SEND_ERRORS[result] ?? (navigator.onLine === false ? NO_SIGNAL : SEND_FAILED);

export const faultWords = ({ codeFault, locked }: Pick<ReturnType<typeof useEmailCodeSignIn>, 'codeFault' | 'locked'>): string | null =>
  !codeFault ? (locked ? LOCKED : null) : codeFault.kind === 'wrong' ? wrongText(codeFault.triesLeft) : FAULTS[codeFault.kind];

/** As /auth cleans a typed address. */
export const cleanEmail = (v: string) => v.trim().toLowerCase().replace(/^mailto:/, '').replace(/^<+|>+$/g, '').replace(/\s+/g, '');

/** One send at a time on this page: a box closed mid-send and opened at another door waits for the first. */
let running: Promise<unknown> | null = null;
export const holdSend = (send: Promise<unknown>) => {
  running = send;
  void send.then(() => { if (running === send) running = null; });
};
/** The send still running, if any: `while (sendRunning()) await sendRunning();` starts at once when there is none. */
export const sendRunning = () => running;
