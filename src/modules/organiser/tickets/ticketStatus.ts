import type { StatusTone } from '../ui/StatusTag';

/**
 * ONE map of the words for a ticket's status and an order's status (ticketing slice 0).
 * Module only: today's screens keep their own words until slice 1 wires them to this.
 * The ticketModel exports ORDER_TAG / orderTag / orderTagFor re-export from here, byte-identical.
 * Plain strings: JSX entities are the screens' job.
 */

export type TicketWord = 'Not on sale' | 'On sale' | 'Sold out' | 'Ended';
export interface StatusEntry<W extends string = string> { label: W; reason: string; tone: StatusTone }

/** Raw server ticket statuses (ticket_type_set_status_v1) mapped to the four words an organiser sees. */
export const TICKET_STATUS_WORD: Record<'draft' | 'paused' | 'on_sale' | 'sold_out' | 'closed', StatusEntry<TicketWord>> = {
  draft: { label: 'Not on sale', reason: 'Not on sale yet. It goes on sale when the event goes live.', tone: 'draft' },
  paused: { label: 'Not on sale', reason: 'Sales are paused. Nobody can buy it until you put it back on sale.', tone: 'draft' },
  on_sale: { label: 'On sale', reason: 'People can buy it now.', tone: 'live' },
  sold_out: { label: 'Sold out', reason: 'Every ticket has gone.', tone: 'party' },
  closed: { label: 'Ended', reason: 'Sales are closed. It cannot be bought any more.', tone: 'neutral' },
};

/** Anything the server sends that is not one of the five: shown as Ended, like asStatus() does today. */
export const ticketStatusWord = (raw: unknown): StatusEntry<TicketWord> =>
  (typeof raw === 'string' && Object.prototype.hasOwnProperty.call(TICKET_STATUS_WORD, raw)
    ? TICKET_STATUS_WORD[raw as keyof typeof TICKET_STATUS_WORD]
    : TICKET_STATUS_WORD.closed);

export type OrderWord = 'Paid' | 'Waiting' | 'Refunded' | 'Part refunded' | 'Disputed' | 'Expired';

/** Order statuses as the server holds them (plus the derived part_refunded) with their one word. */
export const ORDER_STATUS_WORD: Record<'paid' | 'pending' | 'refunded' | 'part_refunded' | 'disputed' | 'expired', StatusEntry<OrderWord>> = {
  paid: { label: 'Paid', reason: 'The money has arrived.', tone: 'live' },
  pending: { label: 'Waiting', reason: 'The buyer has not finished paying yet.', tone: 'draft' },
  refunded: { label: 'Refunded', reason: 'All the money went back to the buyer.', tone: 'neutral' },
  part_refunded: { label: 'Part refunded', reason: 'Some, not all, of the money went back.', tone: 'neutral' },
  disputed: { label: 'Disputed', reason: 'The buyer asked their bank to take the money back.', tone: 'party' },
  expired: { label: 'Expired', reason: 'The buyer never paid and the hold ran out.', tone: 'neutral' },
};

/** Unknown status: the old behaviour (the raw word, neutral). */
export const orderStatusWord = (raw: string): { label: string; reason: string; tone: StatusTone } =>
  (Object.prototype.hasOwnProperty.call(ORDER_STATUS_WORD, raw) ? ORDER_STATUS_WORD[raw as keyof typeof ORDER_STATUS_WORD] : { label: raw, reason: '', tone: 'neutral' });

// ---- What today's order screens show (unchanged words; ticketModel re-exports these) ----

type OrderLike = { status: string; totalPence: number; refundedPence: number };

/** Today's tags: only these three statuses have one, the rest fall through to the raw word. */
export const ORDER_TAG: Record<string, { label: string; tone: StatusTone }> = {
  paid: { label: ORDER_STATUS_WORD.paid.label, tone: ORDER_STATUS_WORD.paid.tone },
  refunded: { label: ORDER_STATUS_WORD.refunded.label, tone: ORDER_STATUS_WORD.refunded.tone },
  disputed: { label: ORDER_STATUS_WORD.disputed.label, tone: ORDER_STATUS_WORD.disputed.tone },
};
export const orderTag = (status: string) => ORDER_TAG[status] ?? { label: status, tone: 'neutral' as StatusTone };

/** A paid order with some, not all, of its money given back. */
export const isPartRefunded = (o: OrderLike): boolean => o.status === 'paid' && o.refundedPence > 0 && o.refundedPence < o.totalPence;
/** The ONE tag mapping for an order row: a part-refunded paid order says so instead of plain "Paid". */
export const orderTagFor = (o: OrderLike) =>
  isPartRefunded(o) ? { label: ORDER_STATUS_WORD.part_refunded.label as string, tone: ORDER_STATUS_WORD.part_refunded.tone } : orderTag(o.status);
