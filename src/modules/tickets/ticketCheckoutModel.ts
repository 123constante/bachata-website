/**
 * Buyer checkout (S4, docs/ticketing-buyer-journey.md): the ONE mapping for what a
 * ticket type shows, how many can be bought, the total lines, why Buy is disabled and
 * what each server refusal says. Pure; the block and the thank-you page only render it.
 */
import { BOOKING_FEE_PENCE } from '@/lib/ticketBookingFee';
import { CANCELLED_PARAM } from '@/hooks/useCheckoutReturn';

/** Owner Q2: at most 20 tickets per order (the edge function's MAX_QUANTITY). */
export const MAX_PER_ORDER = 20;
/** Owner Q9: the booking fee per paid ticket, shown on its own line while non-zero. The one shared
 *  constant (0 since the owner order of 2026-10-29); the server's value is env TICKET_BOOKING_FEE_PENCE (set to 0). */
export { BOOKING_FEE_PENCE };
/** The only origins the edge function accepts for success_url / cancel_url. */
const CHECKOUT_ORIGINS: readonly string[] = [
  'https://bachatacalendar.co.uk',
  'https://www.bachatacalendar.co.uk',
];
export const THANKS_PATH = '/tickets/thanks';

export const ORDER_STORAGE_KEY = 'bc.ticketOrderId';
/** Stripe's hosted checkout: the only place a reply may send the buyer. */
const STRIPE_CHECKOUT_PREFIX = 'https://checkout.stripe.com/';

/** The edge function's own UUID check; an order id that fails it is no order. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isOrderId = (s: string | null | undefined): s is string => typeof s === 'string' && UUID.test(s);

type PublicTypeStatus = 'on_sale' | 'sold_out';

export interface PublicTicketType {
  id: string;
  /** Null = series-wide; otherwise the one night (occurrence) it admits to. */
  occurrenceId: string | null;
  name: string;
  pricePence: number;
  status: PublicTypeStatus;
  remaining: number;
  salesOpenAt: string | null;
  salesCloseAt: string | null;
  /* v2 (night-aware) columns. Optional so hand-built rows stay valid; parsePublicTypes always sets them. */
  /** The server's word for THIS night (v2 `sold_out`). */
  soldOut?: boolean;
  /** When sales close for this night (v2 `effective_close_at`); wins over salesCloseAt. */
  effectiveCloseAt?: string | null;
  /** 'night', 'course', ... as the server sends it. */
  kind?: string | null;
  /** Course validity (date-only, YYYY-MM-DD). */
  validFrom?: string | null;
  validTo?: string | null;
  /** A per-night type read with NO night (v2 remaining NULL): not buyable until a night is chosen. */
  needsNight?: boolean;
  /* v3 (T4) columns: the first future price step, both null when none. Only set when the row carries them. */
  nextPricePence?: number | null;
  nextPriceAt?: string | null;
  /* v5 (early bird) columns. Absent on v3 rows = no early tier. */
  /** The normal price while the early price is on (price_pence is the early price then). */
  regularPricePence?: number | null;
  earlyState?: 'open' | 'sold_out' | null;
  /** Early tickets still available while earlyState is 'open'. */
  earlyLeft?: number | null;
}

/** The early tier is live on this row: early price shown, stepper capped at early_left. */
export const isEarlyOpen = (t: PublicTicketType): boolean =>
  t.earlyState === 'open' && typeof t.regularPricePence === 'number' && t.regularPricePence > t.pricePence;

/** "you save" total over early-open lines: sum((regular - price) * qty). 0 when none. */
export function earlySavingPence(lines: readonly { type: PublicTicketType; quantity: number }[]): number {
  return lines.reduce((s, l) => (isEarlyOpen(l.type) && l.quantity > 0 ? s + ((l.type.regularPricePence ?? 0) - l.type.pricePence) * l.quantity : s), 0);
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);
const int = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.trunc(v)) : 0);

/** ticket_types_public_v2 rows -> types (v1 rows parse too). Unknown statuses and non-GBP rows are dropped (Q10). */
export function parsePublicTypes(data: unknown): PublicTicketType[] {
  if (!Array.isArray(data)) return [];
  const out: PublicTicketType[] = [];
  for (const r of data as Record<string, unknown>[]) {
    const id = str(r?.id);
    const status = r?.status === 'on_sale' || r?.status === 'sold_out' ? r.status : null;
    const currency = str(r?.currency)?.toUpperCase() ?? 'GBP';
    if (!id || !status || currency !== 'GBP') continue;
    out.push({
      id,
      occurrenceId: str(r.occurrence_id),
      name: str(r.name) ?? 'Ticket',
      pricePence: int(r.price_pence),
      status,
      remaining: int(r.remaining),
      salesOpenAt: str(r.sales_open_at),
      salesCloseAt: str(r.sales_close_at),
      soldOut: r.sold_out === true,
      effectiveCloseAt: str(r.effective_close_at),
      kind: str(r.kind),
      validFrom: str(r.valid_from),
      validTo: str(r.valid_to),
      // v2 answers remaining NULL for a per-night type when no night was asked for.
      needsNight: 'remaining' in r && r.remaining === null && status === 'on_sale',
      // v3 only: v2 rows carry neither key, so their parsed shape is unchanged.
      ...('next_price_pence' in r || 'next_price_at' in r
        ? {
            nextPricePence: typeof r.next_price_pence === 'number' && Number.isInteger(r.next_price_pence) && r.next_price_pence >= 0 ? r.next_price_pence : null,
            nextPriceAt: str(r.next_price_at),
          }
        : {}),
      // v5 only: v3 rows carry none of these keys, so their parsed shape is unchanged.
      ...('early_state' in r || 'regular_price_pence' in r || 'early_left' in r
        ? {
            regularPricePence: typeof r.regular_price_pence === 'number' && Number.isInteger(r.regular_price_pence) && r.regular_price_pence >= 0 ? r.regular_price_pence : null,
            earlyState: r.early_state === 'open' || r.early_state === 'sold_out' ? r.early_state : null,
            earlyLeft: typeof r.early_left === 'number' && Number.isInteger(r.early_left) && r.early_left >= 0 ? r.early_left : null,
          }
        : {}),
    });
  }
  return out;
}

export function formatPence(pence: number): string {
  if (pence === 0) return 'Free';
  const digits = pence % 100 === 0 ? 0 : 2;
  const sign = pence < 0 ? '-' : '';
  return `${sign}\u00a3${(Math.abs(pence) / 100).toLocaleString('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** "50p" under a pound, else as formatPence: how the fee line and the terms name the fee. */
export const feeLabel = (pence: number): string => (pence < 100 ? `${pence}p` : formatPence(pence));
export const BOOKING_FEE_LABEL = feeLabel(BOOKING_FEE_PENCE);

export type Availability =
  | { kind: 'buyable'; label: string }
  | { kind: 'sold_out'; label: string }
  | { kind: 'not_yet'; label: string }
  | { kind: 'closed'; label: string }
  | { kind: 'needs_night'; label: string };

const shortDate = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    timeZone: 'Europe/London',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

/** When sales close for the night on screen: v2 `effective_close_at`, else the type's own close. */
export const closesAt = (t: PublicTicketType): string | null => t.effectiveCloseAt ?? t.salesCloseAt;

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;

/** A date-only value as "Tuesday 3 November 2026" (house rule: full weekday), the same on every ICU. */
export const longDate = (ymd: string): { weekday: string; text: string } | null => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const d = new Date(`${ymd}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  const weekday = WEEKDAYS[d.getUTCDay()];
  return { weekday, text: `${weekday} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}` };
};

/** A course ticket's one line, from the data: "Valid every Tuesday from ... to ..., once each night." */
export function courseLine(t: PublicTicketType): string | null {
  if (t.kind !== 'course' || !t.validFrom || !t.validTo) return null;
  const from = longDate(t.validFrom);
  const to = longDate(t.validTo);
  if (!from || !to) return null;
  return `Valid every ${from.weekday} from ${from.text} to ${to.text}, once each night.`;
}

/** What one row says and whether it can be picked. `now` is injected for tests. */
export function availability(t: PublicTicketType, now: Date): Availability {
  if (t.soldOut || t.status === 'sold_out') return { kind: 'sold_out', label: 'Sold out' };
  // No night on screen for a per-night type: nothing to count against, so never buyable here.
  if (t.needsNight) return { kind: 'needs_night', label: 'Choose a night' };
  if (t.remaining <= 0) return { kind: 'sold_out', label: 'Sold out' };
  if (t.salesOpenAt && new Date(t.salesOpenAt) > now) {
    return { kind: 'not_yet', label: `On sale ${shortDate(t.salesOpenAt)}` };
  }
  const closeAt = closesAt(t);
  if (closeAt && new Date(closeAt) <= now) return { kind: 'closed', label: 'Sales closed' };
  return { kind: 'buyable', label: t.remaining <= 20 ? `${t.remaining} left` : 'On sale' };
}

/** Types for the night on screen: series-wide ones plus those for this occurrence. */
export function typesForNight(types: PublicTicketType[], occurrenceId: string | null): PublicTicketType[] {
  return types.filter((t) => t.occurrenceId === null || t.occurrenceId === occurrenceId);
}

/** The stepper's ceiling: 20 per order and never more than remain. 0 = cannot buy. */
export function maxQuantity(t: PublicTicketType, now: Date): number {
  if (availability(t, now).kind !== 'buyable') return 0;
  const base = Math.min(MAX_PER_ORDER, t.remaining);
  // Early bird: never more than the early tickets left (the server raises early_bird_limit if exceeded).
  return isEarlyOpen(t) && t.earlyLeft != null ? Math.min(base, t.earlyLeft) : base;
}

export function clampQuantity(q: number, max: number): number {
  if (max <= 0) return 0;
  return Math.min(max, Math.max(1, Math.trunc(q) || 1));
}

export interface Totals {
  free: boolean;
  subtotalPence: number;
  feePence: number;
  totalPence: number;
}

export function totals(t: PublicTicketType, quantity: number): Totals {
  const free = t.pricePence === 0;
  const subtotalPence = t.pricePence * quantity;
  const feePence = free ? 0 : BOOKING_FEE_PENCE * quantity;
  return { free, subtotalPence, feePence, totalPence: subtotalPence + feePence };
}

/** Same shape the edge function checks (it is the authority; this only avoids a round trip). */
const isEmail = (s: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.trim()) && s.trim().length <= 254;

/**
 * A Vercel PREVIEW build may also check out from one named origin (the stable walk alias), so the
 * ticketing flow can be tested end to end before the live switch. It needs BOTH VERCEL_ENV=preview
 * and VITE_TICKET_PREVIEW_ORIGIN set to a bare https origin; production builds fold it to ''.
 * The edge function must accept the same origin (its TICKET_PREVIEW_ORIGIN secret).
 */
export const previewCheckoutOrigin = (vercelEnv: string | null | undefined, raw: string | null | undefined): string => {
  const v = (raw ?? '').trim();
  if (vercelEnv !== 'preview' || !v) return '';
  try {
    const u = new URL(v);
    return u.protocol === 'https:' && u.origin === v ? v : '';
  } catch {
    return '';
  }
};

const PREVIEW_ORIGIN = previewCheckoutOrigin(
  import.meta.env?.VITE_VERCEL_ENV,
  import.meta.env?.VITE_TICKET_PREVIEW_ORIGIN,
);

/**
 * An event's own sub-address (P254): www/apex /event/<id> 301s to https://<label>.bachatacalendar.co.uk,
 * so the ticket picker opens there. One DNS label, https, no port. The edge function accepts the same
 * pattern (admin half of P254). Look-alikes (a.b.<domain>, <domain>.evil.com, http) never match.
 */
const EVENT_SUBDOMAIN_ORIGIN_RE = /^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.bachatacalendar\.co\.uk$/;

export const checkoutOriginOk = (origin: string, previewOrigin: string = PREVIEW_ORIGIN) =>
  CHECKOUT_ORIGINS.includes(origin) ||
  EVENT_SUBDOMAIN_ORIGIN_RE.test(origin) ||
  (previewOrigin !== '' && origin === previewOrigin);

/** Shared with the ticket picker B1: one wording for each Buy-off reason. */
export const PREVIEW_ORIGIN_REASON = 'Checkout only works on bachatacalendar.co.uk, not on this preview.';
const TERMS_REASON = 'Tick the box to accept the terms of sale.';

export interface FormState {
  type: PublicTicketType | null;
  quantity: number;
  email: string;
  termsAccepted: boolean;
  origin: string;
  submitting: boolean;
}

/** Null = Buy is enabled; otherwise the reason shown under the disabled button. */
export function disabledReason(f: FormState, now: Date): string | null {
  if (!f.type) return 'Pick a ticket first.';
  // Before any field: a preview can never complete checkout, so do not ask for an email first.
  if (!checkoutOriginOk(f.origin)) return PREVIEW_ORIGIN_REASON;
  const max = maxQuantity(f.type, now);
  if (max === 0) return `${f.type.name} cannot be bought right now (${availability(f.type, now).label.toLowerCase()}).`;
  if (f.quantity < 1 || f.quantity > max) return `Choose between 1 and ${max} tickets.`;
  if (!f.email.trim()) return 'Enter your email so we can send your tickets.';
  if (!isEmail(f.email)) return 'That email does not look right.';
  if (!f.termsAccepted) return TERMS_REASON;
  if (f.submitting) return 'Working on it\u2026';
  return null;
}

export const buyLabel = (t: PublicTicketType | null) => (t && t.pricePence === 0 ? 'Get free ticket' : 'Buy tickets');

export interface CheckoutBody {
  ticket_type_id: string;
  quantity: number;
  buyer_email: string;
  buyer_name?: string;
  success_url: string;
  cancel_url: string;
  /** Only when a code was applied; the edge re-validates it (refusal = HTTP 409 + reason). */
  promo_code?: string;
  /** The night on screen (S1a). Sent whenever the page has one; the edge decides. */
  occurrence_id?: string;
}

/** The event page to come back to on cancel: same path and night (?occurrenceId), plus tickets=cancelled. */
export function cancelReturnPath(pathname: string, search: string): string {
  const q = new URLSearchParams(search);
  q.set(CANCELLED_PARAM, 'cancelled');
  return `${pathname}?${q.toString()}`;
}

export function buildCheckoutBody(
  f: { typeId: string; quantity: number; email: string; name: string; promoCode?: string | null; occurrenceId?: string | null },
  origin: string,
  cancelPath: string,
): CheckoutBody {
  const name = f.name.trim();
  return {
    ticket_type_id: f.typeId,
    quantity: f.quantity,
    buyer_email: f.email.trim(),
    ...(name ? { buyer_name: name.slice(0, 200) } : {}),
    success_url: `${origin}${THANKS_PATH}`,
    cancel_url: `${origin}${cancelPath}`,
    // Already normalised by promo.ts (the code the preview priced); passed through as is.
    ...(f.promoCode ? { promo_code: f.promoCode } : {}),
    // Omitted only when the page truly has no night (the block never offers Buy then for a night type).
    ...(f.occurrenceId ? { occurrence_id: f.occurrenceId } : {}),
  };
}

export type CheckoutResult =
  | { kind: 'redirect'; orderId: string; url: string }
  | { kind: 'free'; orderId: string }
  /** This attempt was already paid (or is being confirmed): show that order, never buy again. */
  | { kind: 'completed'; orderId: string }
  | { kind: 'error'; reason: string; message: string | null; raw?: unknown };

export function parseCheckoutReply(body: unknown, httpStatus: number): CheckoutResult {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const orderId = str(b.order_id);
  if (b.ok === true && orderId && b.free === true) return { kind: 'free', orderId };
  const url = str(b.checkout_url);
  if (b.ok === true && orderId && url && url.startsWith(STRIPE_CHECKOUT_PREFIX)) return { kind: 'redirect', orderId, url };
  const serverReason =
    str(b.reason) ??
    (httpStatus === 404 || httpStatus === 503 ? 'not_configured' : httpStatus === 401 ? 'unauthorised' : 'internal_error');
  if (serverReason === 'checkout_completed' && isOrderId(orderId)) return { kind: 'completed', orderId };
  // The daily free-order cap (limit 'free_daily') is not the hourly limiter: own copy, no "held" suffix.
  const reason = serverReason === 'rate_limited' && b.limit === 'free_daily' ? 'free_daily_limit' : serverReason;
  // price_changed (T4) carries new prices; the reply rides along for priceSteps.parsePriceChanged.
  return reason === 'price_changed' ? { kind: 'error', reason, message: str(b.message), raw: body } : { kind: 'error', reason, message: str(b.message) };
}

export type WayForward = 'retry' | 'pick_another' | 'pick_night' | 'contact_organiser' | 'fix_form';

export interface ReasonCopy {
  text: string;
  way: WayForward;
}

/**
 * How long an unpaid checkout keeps its tickets: the hold in ticket_checkout_reserve_v5 (admin repo),
 * interval '15 minutes'. The Stripe page itself lasts 32 minutes, but the tickets are given back first.
 * The one copy on the site until the server sends the time with its answer (hunt_w3_b38_fixed).
 */
const HOLD_MINUTES = 15;
const RATE_HELD = `If you cancelled a checkout just now, those tickets are held for up to ${HOLD_MINUTES} minutes.`;

/** Every refusal the edge function can send, in plain English, each with a way forward. */
export const REASON_COPY: Readonly<Record<string, ReasonCopy>> = {
  invalid_request: { text: 'Something in the form was not accepted. Check your email and the number of tickets, then try again.', way: 'fix_form' },
  invalid_quantity: { text: 'That number of tickets was not accepted. Choose between 1 and 20, then try again.', way: 'fix_form' },
  invalid_email: { text: 'That email was not accepted. Check it, then try again.', way: 'fix_form' },
  invalid_fee: { text: 'The booking could not be priced. You have not been charged. Try again; if it keeps happening, contact the organiser.', way: 'retry' },
  refused: { text: 'Your tickets could not be reserved. You have not been charged. Try again.', way: 'retry' },
  rate_limited: { text: `Too many ticket requests. Please wait a while and try again. ${RATE_HELD}`, way: 'retry' },
  free_daily_limit: { text: "You have reached today's limit of 5 free bookings for this email. Try again tomorrow.", way: 'retry' },
  not_found: { text: 'This ticket is no longer available. Pick another ticket.', way: 'pick_another' },
  not_on_sale: { text: 'This ticket is not on sale right now. Pick another ticket.', way: 'pick_another' },
  outside_sales_window: { text: 'Sales for this ticket are not open right now. Pick another ticket or come back later.', way: 'pick_another' },
  sold_out: { text: 'Not enough of this ticket left. Pick fewer or another ticket.', way: 'pick_another' },
  organiser_not_onboarded: { text: 'The organiser cannot take payments yet. Contact the organiser for tickets.', way: 'contact_organiser' },
  stripe_error: { text: 'The payment page could not be opened. You have not been charged. Try again.', way: 'retry' },
  internal_error: { text: 'Something went wrong on our side. You have not been charged. Try again.', way: 'retry' },
  // Free orders: the server closed the order as failed, so a fresh try is the way forward.
  free_issue_failed: { text: 'Your free tickets could not be issued. Nothing was booked. Try again.', way: 'retry' },
  not_free: { text: 'This ticket could not be booked as a free ticket. Nothing was booked. Try again.', way: 'retry' },
  not_pending: { text: 'That booking ran out of time before it finished. Nothing was booked. Try again.', way: 'retry' },
  stale: { text: 'That booking ran out of time before it finished. Nothing was booked. Try again.', way: 'retry' },
  method_not_allowed: { text: 'The ticket service did not accept this request. You have not been charged. Refresh the page and try again.', way: 'retry' },
  not_configured: { text: 'Online tickets are not switched on yet. Contact the organiser for tickets.', way: 'contact_organiser' },
  unauthorised: { text: 'The ticket service did not accept this request. Refresh the page and try again; if it keeps happening, contact the organiser.', way: 'retry' },
  network: { text: 'Could not reach the ticket service. Check your connection and try again.', way: 'retry' },
  // The POST gave up after CHECKOUT_TIMEOUT_MS: the buyer never reached Stripe.
  timeout: { text: 'The ticket service took too long to answer. You have not been charged. Try again.', way: 'retry' },
  // One id per attempt (P699). The first two show only when a fresh id was refused as well.
  request_mismatch: { text: 'Your order changed while it was being sent. You have not been charged. Try again.', way: 'retry' },
  checkout_closed: { text: 'That checkout has ended. You have not been charged. Try again.', way: 'retry' },
  checkout_in_progress: { text: 'Your checkout is still opening. Wait a moment, then try again.', way: 'retry' },
  checkout_completed: { text: 'This order has already gone through. Check your email for your tickets.', way: 'retry' },
  // S1a night refusals (HTTP 409). Nothing is charged; each names the next step: the night list the
  // Tickets block renders under the refusal (NightPicker).
  wrong_night: { text: 'This ticket is not for the night you picked. You have not been charged. See the other nights below.', way: 'pick_night' },
  night_required: { text: 'This ticket is sold night by night. You have not been charged. See the nights below.', way: 'pick_night' },
  night_cancelled: { text: 'This night has been cancelled, so no tickets are sold for it. You have not been charged. See the other nights below.', way: 'pick_night' },
  night_ended: { text: 'Ticket sales for this date have ended. You have not been charged. See the other nights below.', way: 'pick_night' },
  not_course_night: { text: 'This course ticket does not cover the night you picked. You have not been charged. See the other nights below.', way: 'pick_night' },
};

/** The one lookup: an own key only, so "toString" or "__proto__" from a reply is unmapped. */
export function reasonCopy(reason: string, message: string | null = null): ReasonCopy {
  const known = Object.prototype.hasOwnProperty.call(REASON_COPY, reason) ? REASON_COPY[reason] : undefined;
  if (known) return reason === 'rate_limited' && message ? { ...known, text: `${message} ${RATE_HELD}` } : known;
  return { text: 'Your tickets could not be booked. You have not been charged. Try again.', way: 'retry' };
}

export const WAY_LABEL: Readonly<Record<WayForward, string>> = {
  retry: 'Try again',
  pick_another: 'Pick another ticket',
  pick_night: 'Choose another night',
  contact_organiser: 'Contact the organiser',
  fix_form: 'Check the form',
};

/**
 * What the thank-you page knows about the order. 'confirmed' = the server said it is paid;
 * 'checking' = we hold a well-formed order id but no server word on it (the Website has no
 * public order read yet, so a paid return is always this); 'none' = no order id at all.
 */
export type ThanksOrderState = 'confirmed' | 'checking' | 'none' | 'paid' | 'failed' | 'processing';

/** What ticket_order_public_status_v1 says about an order. `unknown` is also every odd reply. */
type OrderStatus = 'paid' | 'pending' | 'failed' | 'unknown';
export interface OrderStatusReading {
  status: OrderStatus;
  ticketCount: number | null;
  eventTitle: string | null;
  eventDate: string | null;
  /** The public id `/event/:id` accepts; null unless the server gave one (paid or failed only). */
  eventId: string | null;
  /** The event page opened on the order's own date; absent on an old reply or an unsafe value. */
  eventPath?: string;
  /** The order's date is at this venue (paid only). */
  venue?: NightVenue;
  retryLater: boolean;
}

/** One date's venue as the ticket reads send it. */
export interface NightVenue { venue: string; address: string | null; postcode: string | null }

const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** event_path, only when it is a path on this site (never a full or protocol-relative address). */
export function readEventPath(row: Record<string, unknown>): string | undefined {
  const path = text(row.event_path);
  return path && /^\/(?!\/)[^\s\\]*$/.test(path) ? path : undefined;
}

/** No venue name = no venue lines at all. */
export function readNightVenue(row: Record<string, unknown>): NightVenue | undefined {
  const venue = text(row.venue_name);
  return venue ? { venue, address: text(row.venue_address), postcode: text(row.venue_postcode) } : undefined;
}

export const UNKNOWN_READING: OrderStatusReading = {
  status: 'unknown', ticketCount: null, eventTitle: null, eventDate: null, eventId: null, retryLater: false,
};

/** Defensive parse: anything that is not the documented shape reads as `unknown`, never as `paid`. */
export function parseOrderStatus(raw: unknown): OrderStatusReading {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return UNKNOWN_READING;
  const o = raw as Record<string, unknown>;
  const status: OrderStatus =
    o.status === 'paid' || o.status === 'pending' || o.status === 'failed' ? o.status : 'unknown';
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  const n = typeof o.ticket_count === 'number' && Number.isInteger(o.ticket_count) && o.ticket_count > 0 ? o.ticket_count : null;
  return {
    status,
    ticketCount: status === 'paid' ? n : null,
    eventTitle: status === 'paid' || status === 'failed' ? str(o.event_title) : null,
    eventDate: status === 'paid' ? str(o.event_date) : null,
    eventId: status === 'paid' || status === 'failed' ? str(o.event_id) : null,
    eventPath: status === 'paid' || status === 'failed' ? readEventPath(o) : undefined,
    venue: status === 'paid' ? readNightVenue(o) : undefined,
    retryLater: o.retry_later === true,
  };
}

/** Polls wait 2, 4, 8 s, then 15 s; at most 8 (the RPC allows 120 calls per IP per hour). */
export const MAX_ORDER_POLLS = 8;
export const pollDelayMs = (pollIndex: number): number => [2000, 4000, 8000][pollIndex] ?? 15000;

export interface ThanksDetail {
  ticketCount?: number | null;
  eventTitle?: string | null;
  eventDate?: string | null;
}

/** The thank-you page's words. Tickets are issued by the webhook, never by the redirect. */
export function thanksCopy(
  free: boolean,
  state: ThanksOrderState,
  detail: ThanksDetail = {},
): { title: string; body: string } {
  // Server word first. Only `paid` may say Confirmed.
  if (state === 'paid') {
    const n = detail.ticketCount;
    const what = [n ? `${n} ${n === 1 ? 'ticket' : 'tickets'}` : null, detail.eventTitle ? `for ${detail.eventTitle}` : null]
      .filter(Boolean)
      .join(' ');
    const parts = [what || null, detail.eventDate ?? null].filter(Boolean);
    return {
      title: 'Confirmed. Your tickets are in your email.',
      body: `${parts.length ? `${parts.join(', ')}. ` : ''}Each ticket has a code to show at the door. If nothing arrives within an hour, check your spam folder, then contact the organiser.`,
    };
  }
  if (state === 'failed') {
    return {
      title: "Payment didn't go through",
      body: `No tickets were issued${detail.eventTitle ? ` for ${detail.eventTitle}` : ''}. You can go back and try again.`,
    };
  }
  if (state === 'processing') {
    return {
      title: 'Still processing',
      body: 'Your order is still processing. Check your email in a few minutes. If nothing arrives within an hour, check your spam folder, then contact the organiser.',
    };
  }
  if (free) {
    return {
      title: 'Your free tickets are on their way',
      body: 'We are emailing your tickets now. Each ticket has a code to show at the door.',
    };
  }
  if (state === 'confirmed') {
    return {
      title: 'Payment received, your tickets are being emailed',
      body: 'Your tickets will arrive by email in a few minutes, each with a code to show at the door. If nothing arrives within an hour, check your spam folder, then contact the organiser.',
    };
  }
  // No server word on a payment: the page must not claim one.
  return {
    title: 'Checking your order',
    body:
      state === 'checking'
        ? 'If your payment went through, your tickets will arrive by email in a few minutes, each with a code to show at the door. If nothing arrives within an hour, check your spam folder, then contact the organiser.'
        : 'If you completed payment, your tickets will arrive by email in a few minutes. If nothing arrives within an hour, check your spam folder, then contact the organiser.',
  };
}
