/**
 * /account/my-tickets (queue B): the pure half. my_tickets_v1's reply parsed defensively,
 * grouped Upcoming / Past by the London day, and every word the page shows. No React, no
 * Supabase: the matrix test drives this file and the page reads only from it.
 *
 * The qr_token is a door secret: it is carried here only to draw the QR and is never put
 * in a string the page logs, links or sends anywhere. The short door code (short_code) is the
 * same kind of secret: shown to its owner, never logged, linked or stored.
 */
import { SHORT_CODE_RE, londonClock } from '@/modules/organiser/p3/door/model';
import { readEventPath, readNightVenue, type NightVenue } from './ticketCheckoutModel';

export const MY_TICKETS_PATH = '/account/my-tickets';
/** = my_tickets_v1's row cap (admin: LIMIT 501 sentinel, 500 returned). */
export const MY_TICKETS_CAP = 500;

const DOT = '\u00b7';
const ELL = '\u2026';

export interface MyTicket {
  orderId: string;
  seriesId: string | null;
  /** The public event id (my_tickets_v1 event_id); NOT seriesId. */
  eventId: string | null;
  occurrenceId: string | null;
  title: string;
  /** "YYYY-MM-DD", or null for a series-wide ticket with no scheduled night. */
  date: string | null;
  /** "HH:MM" or null. */
  startTime: string | null;
  typeName: string | null;
  ticketId: string;
  qrToken: string | null;
  /** The 6-character door code, upper case; null when missing or not a code the door accepts. */
  shortCode: string | null;
  checkedIn: boolean;
  checkedInAt: string | null;
  /** night_cancelled from the read (absent on old replies = false). */
  nightCancelled?: boolean;
  /** refunded from the read: the whole order was refunded (QR and code are NULL then). Absent = false. */
  refunded?: boolean;
  /** order_refunded_pence: money refunded on the order so far (0 when none or absent). */
  refundedPence?: number;
  /** The event page opened on this ticket's date; absent on an old reply, an unsafe value, or a ticket with no date of its own. */
  eventPath?: string;
  /** This date's venue and its map link; absent when the reply has no venue. */
  venue?: NightVenue & { mapUrl: string };
}

export interface MyTicketsReply {
  tickets: MyTicket[];
  truncated: boolean;
  totalCount: number;
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** The venue's own http(s) map link; anything else is a search for its name and postcode (the same rule as the raffle win card). */
function ticketVenue(row: Record<string, unknown>): MyTicket['venue'] {
  const v = readNightVenue(row);
  if (!v) return undefined;
  const map = str(row.venue_map_url);
  return { ...v, mapUrl: map && /^https?:\/\//i.test(map) ? map : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([v.venue, v.postcode].filter(Boolean).join(' '))}` };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const TOKEN_RE = /^[0-9a-f]{64}$/;

/** short_code as the door reads it: exactly 6 of the door alphabet, upper-cased; anything else is null (old replies have no key). */
function parseShortCode(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const up = v.toUpperCase();
  return SHORT_CODE_RE.test(up) ? up : null;
}

/** The one grouping for the door code: "K7M2QX" -> "K7M 2QX" (the door screen's placeholder shape). */
export const formatShortCode = (code: string): string => `${code.slice(0, 3)} ${code.slice(3)}`;

export const DOOR_CODE_LABEL = 'Door code';

/** What a ticket card shows on the code line: the grouped code, or null (no line, no words about it). Off until the door can take it. */
export function doorCodeText(code: string | null, doorAcceptsCodes: boolean): string | null {
  return doorAcceptsCodes && code ? formatShortCode(code) : null;
}

/** Null when the reply is not the RPC's shape at all (reads as an error, never as "no tickets"). */
export function parseMyTickets(data: unknown): MyTicketsReply | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const o = data as Record<string, unknown>;
  if (!Array.isArray(o.tickets)) return null;
  const tickets: MyTicket[] = [];
  for (const raw of o.tickets) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    const ticketId = str(r.ticket_id);
    const orderId = str(r.order_id);
    if (!ticketId || !orderId) continue;
    const date = str(r.occurrence_date);
    const time = str(r.start_time);
    const token = str(r.qr_token)?.toLowerCase() ?? null;
    tickets.push({
      orderId,
      ticketId,
      seriesId: str(r.event_series_id),
      eventId: str(r.event_id),
      occurrenceId: str(r.occurrence_id),
      title: str(r.event_title) ?? 'Event',
      date: date && DATE_RE.test(date) ? date : null,
      startTime: time && TIME_RE.test(time) ? time : null,
      typeName: str(r.ticket_type_name),
      // Only a token the door would accept is drawn; anything else shows "QR unavailable".
      qrToken: token && TOKEN_RE.test(token) ? token : null,
      shortCode: parseShortCode(r.short_code),
      checkedIn: r.checked_in === true || str(r.checked_in_at) !== null,
      checkedInAt: str(r.checked_in_at),
      nightCancelled: r.night_cancelled === true,
      eventPath: readEventPath(r),
      venue: ticketVenue(r),
      refunded: r.refunded === true,
      refundedPence: typeof r.order_refunded_pence === 'number' && Number.isInteger(r.order_refunded_pence) && r.order_refunded_pence > 0 ? r.order_refunded_pence : 0,
    });
  }
  const total = typeof o.total_count === 'number' && Number.isFinite(o.total_count) ? Math.max(o.total_count, tickets.length) : tickets.length;
  return { tickets, truncated: o.truncated === true, totalCount: total };
}

/** Upcoming = no date yet, or today or later in London; past = before today. Server order kept. */
export function groupTickets(tickets: MyTicket[], todayKey: string): { upcoming: MyTicket[]; past: MyTicket[] } {
  const upcoming: MyTicket[] = [];
  const past: MyTicket[] = [];
  for (const t of tickets) (t.date !== null && t.date < todayKey ? past : upcoming).push(t);
  return { upcoming, past };
}

/** How many upcoming cards draw their QR on mount (each QR is built on the phone). */
export const QR_OPEN_DEFAULT = 3;

/** ticketIds whose QR starts open: tickets dated today first, then the rest, server order, capped. */
export function qrOpenByDefault(upcoming: MyTicket[], todayKey: string): Set<string> {
  const live = upcoming.filter((t) => t.date === null || t.date >= todayKey); // past never opens
  const todayFirst = [...live.filter((t) => t.date === todayKey), ...live.filter((t) => t.date !== todayKey)];
  return new Set(todayFirst.slice(0, QR_OPEN_DEFAULT).map((t) => t.ticketId));
}

/** "Ticket 2 of 3" inside its order; null for a one-ticket order. */
export function orderPositions(tickets: MyTicket[]): Map<string, string | null> {
  const byOrder = new Map<string, string[]>();
  for (const t of tickets) byOrder.set(t.orderId, [...(byOrder.get(t.orderId) ?? []), t.ticketId]);
  const out = new Map<string, string | null>();
  for (const ids of byOrder.values()) ids.forEach((id, i) => out.set(id, ids.length > 1 ? `Ticket ${i + 1} of ${ids.length}` : null));
  return out;
}

/** "Fri 7 Nov" (year added when it is not this year); null date = "Date to be confirmed". */
export function dateWords(date: string | null, todayKey: string): string {
  if (!date) return 'Date to be confirmed';
  const d = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return 'Date to be confirmed';
  const sameYear = date.slice(0, 4) === todayKey.slice(0, 4);
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }),
  }).format(d).replace(/,/g, '');
}

/** "Fri 7 Nov \u00b7 21:00"; "Today \u00b7 21:00" on the night. */
export function whenLine(t: MyTicket, todayKey: string): string {
  const day = t.date === todayKey ? 'Today' : dateWords(t.date, todayKey);
  return t.startTime ? `${day} ${DOT} ${t.startTime}` : day;
}

/** Same clock words as the door screen (one mapping: door/model londonClock). */
export function checkedInLine(t: MyTicket, now: Date = new Date()): string {
  const at = londonClock(t.checkedInAt, now);
  return at ? `Checked in at ${at}` : 'Checked in';
}

/** First 8 characters, exactly as the thank-you page prints the order reference. */
export const orderRef = (orderId: string) => orderId.slice(0, 8);

export function truncatedNote(r: MyTicketsReply): string | null {
  if (!r.truncated && r.totalCount <= r.tickets.length) return null;
  return `Showing ${r.tickets.length} of ${r.totalCount} tickets: the next nights and the most recent past ones. Older tickets are still valid.`;
}

export type PageState = 'loading' | 'signed_out' | 'error' | 'empty' | 'ready';

type StateAction = { kind: 'link'; label: string; to: string } | { kind: 'retry'; label: string } | null;

export interface StateCopy {
  title: string;
  body: string;
  action: StateAction;
}

/** Every non-ready state says what the person can do next. */
export function stateCopy(state: Exclude<PageState, 'ready'>, signInHref: string): StateCopy {
  switch (state) {
    case 'loading':
      return { title: `Loading your tickets${ELL}`, body: 'This can take a few seconds on a slow connection.', action: null };
    case 'signed_out':
      return { title: 'Sign in to see your tickets', body: 'Tickets bought while signed in show here with the QR code for the door.', action: { kind: 'link', label: 'Sign in', to: signInHref } };
    case 'error':
      return { title: 'Your tickets could not be loaded', body: 'Check your connection and try again. Your tickets are safe, and the confirmation email has them too.', action: { kind: 'retry', label: 'Try again' } };
    case 'empty':
      return { title: 'No tickets yet', body: 'Tickets you buy while signed in show here, ready to show at the door.', action: { kind: 'link', label: 'Browse events', to: '/' } };
  }
}

/** Where a ticket really is: the three lines that name email vs My tickets, in one place. */
export const TICKET_WHERE = {
  /** Reply ok, zero tickets (order not linked to this account): email only, no My tickets claim. */
  empty: 'Your tickets are in your email.',
  /** The door-code read failed: email is certain, My tickets is a retry. */
  error: "We couldn't load your door codes just now. Your tickets are in your email. You can also try",
  errorLink: 'My tickets',
  errorTail: 'in a minute.',
  /** Checkout, signed out only. */
  guestNote: 'You are not signed in, so your tickets come by email only. Sign in first to keep them in My tickets.',
  guestSignIn: 'Sign in',
} as const;

/** The QR toggle on a checked-in ticket: collapsed by default, never shown as if usable. */
export function qrVisible(t: MyTicket, shownAnyway: boolean): boolean {
  if (!t.qrToken) return false;
  return !t.checkedIn || shownAnyway;
}

/** Why a ticket has no QR to show: a control that cannot work says so. */
export const QR_MISSING = 'QR code unavailable for this ticket. Show your confirmation email at the door.';

export interface OrderQrTicket {
  ticketId: string;
  typeName: string;
  qrToken: string;
  checkedIn: boolean;
  shortCode: string | null;
  nightCancelled?: boolean;
  /** The night this ticket is for (after-party box key); null when the read has none. Optional so other builders compile. */
  occurrenceId?: string | null;
}

/** my_ticket_order_qr_v1's reply: only `{tickets: [...]}`; a row without all four valid fields is dropped (a bad short_code is null, never a drop); anything else is null (an error). */
export function parseOrderQr(data: unknown): OrderQrTicket[] | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const rows = (data as Record<string, unknown>).tickets;
  if (!Array.isArray(rows)) return null;
  const out: OrderQrTicket[] = [];
  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    if (typeof r.ticket_id !== 'string' || typeof r.ticket_type_name !== 'string' || typeof r.checked_in !== 'boolean') continue;
    if (typeof r.qr_token !== 'string' || !TOKEN_RE.test(r.qr_token)) continue;
    out.push({ ticketId: r.ticket_id, typeName: r.ticket_type_name, qrToken: r.qr_token, checkedIn: r.checked_in, shortCode: parseShortCode(r.short_code), occurrenceId: str(r.occurrence_id), ...(r.night_cancelled === true ? { nightCancelled: true } : {}) });
  }
  return out;
}
