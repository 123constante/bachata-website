// What the server's answers to a take-over, a request to join and a sent link mean, in words and places. Pure and small on purpose:
// the public claim card and the sent link read it too, without the door's own model.

export const FAIL = 'Something went wrong. Nothing was saved. Your answers are kept, tap again.';
export const SECOND_EMAIL = 'You signed in with a second email. Sign in with your main email, then try again.';
/** The classes EmailCodeProof takes inside the front door's look (look.css). */
export const DOOR_CODE_LOOK = { box: 'cp-box', text: 'cp-text', label: 'cp-label', input: 'cp-input', main: 'cp-main', resend: 'cp-resend', bad: 'cp-bad' };
export const NOTE_MIN = 3;
export const NOTE_TOO_SHORT = 'Add a few words about who you are (at least 3 characters).';
export const LOOKED_AFTER = 'Someone already looks after this page. Message us on WhatsApp.';
export const ALREADY_ASKED = 'You already asked. We will email you when there is an answer.';
export const ALREADY_HELP = 'You already help run this page.';

/**
 * A signed-out caller never reaches the functions (EXECUTE is for signed-in people only): PostgREST answers HTTP 401 with
 * code 42501, "permission denied for function <name>". Exactly that pair is "signed out"; 42501 alone is a fault, not a sign-out.
 */
export const isSignedOutAnswer = (status: number | undefined, code: string | null | undefined): boolean => status === 401 && code === '42501';

const CODE_RE = /^[a-z0-9_]{1,60}$/;
/** The reason a raised error carries: 'signed_out', the server's own code, or 'unknown' (never its free text). */
export function raisedReason(e: unknown): string {
  const { message, code, status } = (e && typeof e === 'object' ? e : {}) as { message?: unknown; code?: unknown; status?: unknown };
  if (isSignedOutAnswer(typeof status === 'number' ? status : undefined, typeof code === 'string' ? code : null)) return 'signed_out';
  const text = typeof message === 'string' ? message.trim() : '';
  if (text.includes('signin_doorway_read_only')) return 'signin_doorway_read_only';
  if (text === 'authentication_required' || text === 'not_authenticated') return 'signed_out';
  return CODE_RE.test(text) ? text : 'unknown';
}

/** Lines shown where the person is; the same on the door and on the public page's card. */
const LINES: Readonly<Record<string, string>> = {
  already_member: ALREADY_HELP,
  declined_recently: 'We said no to this not long ago. Message us on WhatsApp.',
  request_limit_reached: 'You have too many requests open. Message us on WhatsApp.',
  not_live: 'This page is not open right now.',
  organiser_not_found: 'This page is not open right now.',
  request_already_open: ALREADY_ASKED,
  signin_doorway_read_only: SECOND_EMAIL,
  note_short: NOTE_TOO_SHORT,
};
const own = <V>(table: Readonly<Record<string, V>>, k: string): V | undefined => (Object.prototype.hasOwnProperty.call(table, k) ? table[k] : undefined);
/** The words for a refusal; anything unknown is the standard line. */
export const accessLine = (reason: string): string => own(LINES, reason) ?? FAIL;
export const isKnownAccessReason = (reason: string): boolean => own(LINES, reason) !== undefined;

/** The owner's yes or no list: refusals of resolve_organiser_access_request_v1. */
const OWNER_LINES: Readonly<Record<string, string>> = {
  organiser_claimed_meanwhile: 'Someone else owns this page now. Decline this request.',
  request_not_open: 'This one was already answered.',
  unconfirmed_email: 'This person has not confirmed their email.',
  team_full: 'This page\u2019s team is full.',
  signin_doorway_read_only: SECOND_EMAIL,
  signed_out: 'Your sign-in ended. Sign in again.',
};
export const ownerLine = (reason: string): string => own(OWNER_LINES, reason) ?? FAIL;

/** The screen of the door a call was made on: who are you (09), has a manager (12), page is yours (14). */
export type AskedFrom = 'who' | 'managed' | 'mine';
export type AccessTurn = { to: 'email' | 'code' | 'who' | 'managed' | 'waiting' | 'photo' } | { line: string; known: boolean };
/** Where the claim's refusals lead. */
const CLAIM_TO: Readonly<Record<string, 'code' | 'who' | 'managed' | 'photo'>> = {
  organiser_already_claimed: 'managed', email_mismatch: 'who', no_contact_email: 'who', mailbox_unproven: 'code', not_live: 'photo', organiser_not_found: 'photo',
};
/** THE table for the door's take-over calls: a refusal opens another screen or shows a line on this one. */
export function accessTurn(from: AskedFrom, reason: string): AccessTurn {
  if (reason === 'signed_out') return { to: 'email' };
  const to = from === 'mine' ? own(CLAIM_TO, reason) : from === 'who' && reason === 'request_already_open' ? 'waiting' : undefined;
  return to ? { to } : { line: accessLine(reason), known: isKnownAccessReason(reason) };
}
