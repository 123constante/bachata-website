import { ORDER_STORAGE_KEY, isOrderId } from './ticketCheckoutModel';

/**
 * The one copy of the order-id hand-off across the Stripe redirect: success_url is a bare
 * /tickets/thanks (Stripe passes it verbatim), so the block keeps the id here and the
 * thank-you page moves it into its own URL. Storage can be blocked: every call is safe.
 */
export function saveOrderId(id: string): void {
  try {
    window.sessionStorage.setItem(ORDER_STORAGE_KEY, id);
  } catch {
    /* blocked: the thank-you page still shows the paid copy, without a reference */
  }
}

export function readOrderId(): string | null {
  try {
    return window.sessionStorage.getItem(ORDER_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** The thanks page and Tickets tab: the order is shown, so its checkout attempt is over too. */
export function clearOrderId(): void {
  forgetOrderRef();
  // An attempt with no order yet (its reply was lost) stays: the retry must send the same id.
  if (readAttempt()?.orderId) forgetAttempt();
}

/** Drops the reference only; the attempt stays, so a cancelled checkout can still be released. */
export function forgetOrderRef(): void {
  try {
    window.sessionStorage.removeItem(ORDER_STORAGE_KEY);
  } catch {
    /* blocked: nothing was stored */
  }
}

/** One checkout attempt: its request id, kept over retries and the trip to Stripe. */
interface CheckoutAttempt {
  id: string;
  /** Hash of what the server compares (basket, prices, code, night, email). Never the email itself. */
  key: string;
  orderId?: string;
  /** Went to Stripe and not settled since: performance.timeOrigin of the page that left. */
  leftFrom?: number;
}
const ATTEMPT_KEY = 'bc.ticketAttempt';
/** Used only while storage refuses the write: retries on this page still send one id. */
let inMemory: CheckoutAttempt | null = null;

function readAttempt(): CheckoutAttempt | null {
  if (inMemory) return inMemory;
  try {
    const a = JSON.parse(window.sessionStorage.getItem(ATTEMPT_KEY) ?? 'null') as CheckoutAttempt | null;
    return a && isOrderId(a.id) && typeof a.key === 'string' ? a : null;
  } catch {
    return null;
  }
}

function writeAttempt(a: CheckoutAttempt): void {
  try {
    window.sessionStorage.setItem(ATTEMPT_KEY, JSON.stringify(a));
    inMemory = null;
  } catch {
    inMemory = a;
  }
}

export function forgetAttempt(): void {
  inMemory = null;
  try {
    window.sessionStorage.removeItem(ATTEMPT_KEY);
  } catch {
    /* blocked: nothing was stored */
  }
}

/**
 * B36: ids of this tab's replaced attempts (oldest first). The next POST names them so the server
 * closes their unpaid holds. Kept apart from the attempt, which is forgotten more often. Ids only.
 */
const SUPERSEDED_KEY = 'bc.ticketSuperseded';
const SUPERSEDED_MAX = 3;
/** Used only while storage refuses the write, like `inMemory`. */
let supersededInMemory: string[] | null = null;

export function supersededIds(): string[] {
  if (supersededInMemory) return supersededInMemory;
  try {
    const list: unknown = JSON.parse(window.sessionStorage.getItem(SUPERSEDED_KEY) ?? '[]');
    return Array.isArray(list) ? [...new Set(list.filter(isOrderId))].slice(-SUPERSEDED_MAX) : [];
  } catch {
    return [];
  }
}

function supersede(id: string): void {
  const list = [...supersededIds().filter((x) => x !== id), id].slice(-SUPERSEDED_MAX);
  try {
    window.sessionStorage.setItem(SUPERSEDED_KEY, JSON.stringify(list));
    supersededInMemory = null;
  } catch {
    supersededInMemory = list;
  }
}

/** A checkout succeeded: nothing of this buyer's is left to close. */
export function forgetSuperseded(): void {
  supersededInMemory = null;
  try {
    window.sessionStorage.removeItem(SUPERSEDED_KEY);
  } catch {
    /* blocked: nothing was stored */
  }
}

/** The server says this id is spent: remember it, then drop the attempt so the next id is new. */
export function replaceAttempt(): void {
  const a = readAttempt();
  if (a) supersede(a.id);
  forgetAttempt();
}

/** The name and the return URLs are not part of the order: changing them keeps the id. */
function attemptKey(body: { buyer_email: string }): string {
  const s = JSON.stringify({ ...body, buyer_email: body.buyer_email.toLowerCase(), buyer_name: undefined, success_url: undefined, cancel_url: undefined });
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return `${s.length}.${h}`;
}

/** crypto.randomUUID where the browser has it (Safari < 15.4 does not), else a v4 by hand. */
function newUuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

/** The request id for this order: the kept one while nothing in it changed, else a new one. */
export function attemptId(body: { buyer_email: string }): string {
  const key = attemptKey(body);
  const a = readAttempt();
  if (a?.key === key) return a.id;
  if (a) supersede(a.id);
  const id = newUuid();
  writeAttempt({ id, key });
  return id;
}

/** The buyer is about to leave for Stripe with this order. */
export function attemptAtStripe(id: string, orderId: string): void {
  const a = readAttempt();
  if (a?.id === id) writeAttempt({ ...a, orderId, leftFrom: performance.timeOrigin });
}

/** The server gave a final answer about the hold: keep the id, stop asking. */
export function settleAttempt(): void {
  const a = readAttempt();
  if (a) writeAttempt({ ...a, leftFrom: undefined });
}

/**
 * The attempt that went to Stripe and came back unpaid, or null. Back means a new page load, or
 * (`restored`) the same page out of the back-forward cache; the page still on its way out is neither.
 */
export function returnedAttempt(restored: boolean): { id: string; orderId: string } | null {
  const a = readAttempt();
  if (!a || a.leftFrom === undefined || !isOrderId(a.orderId)) return null;
  return restored || a.leftFrom !== performance.timeOrigin ? { id: a.id, orderId: a.orderId } : null;
}
