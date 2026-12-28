/**
 * The Tickets tab's pure parts (brief option-a-tickets-tab): what the QR card shows, the
 * "What are you?" chips and where each one goes. No React, no I/O: the matrix test reads
 * these directly.
 */
import type { OrderQrTicket } from '@/modules/tickets/myTicketsModel';
import { thanksCopy, type ThanksOrderState } from '@/modules/tickets/ticketCheckoutModel';

/** One ticket in the card: the order QR row, plus what only the full-screen door view shows. */
export type CardTicket = Omit<OrderQrTicket, 'qrToken'> & {
  /** Null only on a refunded ticket (my_tickets_v1 sends no QR then); the card never draws it. */
  qrToken: string | null;
  eventTitle: string | null;
  eventDate: string | null;
  eventCancelled?: boolean;
  refunded?: boolean;
  /** order_refunded_pence from my_tickets_v1 (the order QR read never sends it). */
  refundedPence?: number;
};

export type CardView =
  | { kind: 'loading' }
  | { kind: 'pending'; free: boolean }
  | { kind: 'processing' }
  | { kind: 'paid_email' }
  | { kind: 'failed'; eventId: string | null; free: boolean; eventPath?: string }
  | { kind: 'qr_error' }
  | { kind: 'none' }
  | { kind: 'tickets'; tickets: CardTicket[] };

/** The card's words per state. British English, no buyer name or email. */
export const CARD_COPY = {
  loading: 'Getting your tickets\u2026',
  pending: 'Confirming your payment\u2026 This takes a few seconds.',
  pendingFree: 'Getting your free tickets ready\u2026 This takes a few seconds.',
  // The thank-you page's own words (thanksCopy): one copy of what processing and paid-by-email say.
  processing: thanksCopy(false, 'processing').body,
  paidEmail: thanksCopy(false, 'paid').title,
  failed: 'Your payment didn\u2019t go through, so no tickets were issued.',
  failedFree: 'This order didn\u2019t go through, so no tickets were issued.',
  failedLink: 'Back to the event to try again',
  qrError: 'We couldn\u2019t load your door codes just now. Your tickets are in your email.',
  homeError: 'We couldn\u2019t load your tickets just now. If you have one, its code is in your email too.',
  retry: 'Try again',
  none: 'We couldn\u2019t find an order on this device. Your tickets are in your email.',
} as const;

/**
 * Plain Home: what to say above the page for each card state (null = nothing to say here).
 * `failed` = the ticket read itself failed, so the box offers Try again.
 */
export function homeTicketNote(view: CardView): { text: string; failed: boolean } | null {
  switch (view.kind) {
    case 'loading':
    case 'none':
    case 'tickets': return null;
    case 'qr_error': return { text: CARD_COPY.homeError, failed: true };
    case 'pending': return { text: view.free ? CARD_COPY.pendingFree : CARD_COPY.pending, failed: false };
    case 'processing': return { text: CARD_COPY.processing, failed: false };
    case 'paid_email': return { text: CARD_COPY.paidEmail, failed: false };
    case 'failed': return { text: view.free ? CARD_COPY.failedFree : CARD_COPY.failed, failed: false };
    default: { const missed: never = view; return missed; }
  }
}

/** The order states the thank-you page already reads (ThanksOrderState), mapped onto the card; paid goes on to the QR read. */
export function orderCardView(state: ThanksOrderState, eventId: string | null, free = false, eventPath?: string): CardView | 'read_qr' {
  if (state === 'paid') return 'read_qr';
  if (state === 'failed') return { kind: 'failed', eventId, free, ...(eventPath ? { eventPath } : {}) };
  if (state === 'processing') return { kind: 'processing' };
  if (state === 'none') return { kind: 'none' };
  return { kind: 'pending', free };
}

// The role chips live in ./roleChips (the shell's profile sheet imports them without pulling this module into the dancer-app entry chunk).
export { ROLE_CHIPS, ROLE_SOON, roleTarget, type RoleId } from './roleChips';

// profileIncomplete lives in ./profileIncomplete (the shell imports it without pulling this module into the dancer-app entry chunk).
export { profileIncomplete, type ProfileRead } from './profileIncomplete';

/**
 * Sign-up poster (flags.dancerSignupPoster), unfinished profile only: what the ticket area shows.
 * `live` = the nearest valid night first, the rest under "+N more tickets". Anything else is a
 * quiet card (night over, refunded, cancelled, used, no code) and never a QR. The list order from
 * the card read is kept; a night with no date goes last.
 */
export type PosterPlan =
  | { kind: 'live'; first: CardTicket; others: CardTicket[] }
  | { kind: 'quiet'; title: string; line: string };

export const POSTER_COPY = {
  boxTitle: 'Now make your dancer profile',
  boxBody: 'Add your photo and styles so dancers and organisers know who you are. 9 quick questions.',
  start: 'Start',
  tapToShow: 'Tap to show at the door',
  none: 'No upcoming tickets',
  noneLine: 'Nights you book show here',
  over: 'Hope you had a good one',
  refunded: 'This ticket was refunded. It will not get you in.',
  cancelled: 'This night was cancelled.',
  used: 'Already used at the door',
  noCode: 'We couldn\u2019t load your door code. Your ticket email has it.',
  offline: 'You are offline',
  offlineLine: 'Show the code in your ticket email, or try again.',
  slow: 'Still loading. Your ticket email has the code too.',
  loading: 'Loading your ticket\u2026',
  retry: 'Try again',
} as const;

export const moreTicketsLine = (n: number): string => `+${n} more ticket${n === 1 ? '' : 's'}`;

export function posterPlan(tickets: CardTicket[], statusOf: (t: CardTicket) => string): PosterPlan {
  const live = tickets.filter((t) => t.qrToken && statusOf(t) === 'valid');
  const sorted = [...live.filter((t) => t.eventDate), ...live.filter((t) => !t.eventDate)]
    .map((t, i) => ({ t, i }))
    .sort((a, b) => (a.t.eventDate && b.t.eventDate && a.t.eventDate !== b.t.eventDate ? (a.t.eventDate < b.t.eventDate ? -1 : 1) : a.i - b.i))
    .map((x) => x.t);
  if (sorted.length) return { kind: 'live', first: sorted[0], others: sorted.slice(1) };
  const t = tickets[0];
  const title = t.eventTitle ?? t.typeName;
  const s = statusOf(t);
  if (s === 'valid') return { kind: 'quiet', title, line: POSTER_COPY.noCode };
  if (s === 'passed') return { kind: 'quiet', title: `${title} has passed`, line: POSTER_COPY.over };
  if (s === 'refunded') return { kind: 'quiet', title, line: POSTER_COPY.refunded };
  if (s === 'event_cancelled') return { kind: 'quiet', title, line: POSTER_COPY.cancelled };
  return { kind: 'quiet', title, line: POSTER_COPY.used };
}
