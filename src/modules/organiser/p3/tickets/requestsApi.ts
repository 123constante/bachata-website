import { supabase } from '@/integrations/supabase/client';
import { num } from '../../tickets/ticketModel';

/**
 * Ticketing slice 2 (B2, flag ticketOrdersV2): a night's open refund requests, and "Say no" to one.
 * The ONE place in src that names organiser_refund_requests_v1 / decline_ticket_refund_request_v1
 * (a test greps for it). Declining only closes a request: it never moves money and never calls a
 * refund. Same untyped rpc boundary as tickets/ticketsApi.ts (these RPCs are not in types.ts yet).
 */
type Resp = PromiseLike<{ data: unknown; error: { message: string } | null }>;
type Untyped = { rpc(fn: string, args?: Record<string, unknown>): Resp };
const db = () => supabase as unknown as Untyped;

export interface RefundRequest {
  requestId: string;
  orderId: string;
  /** Server sends the first name only; null / blank = 'A dancer'. */
  buyerName: string;
  /** The ticket type's name; '' when the type is gone. */
  ticketLabel: string;
  quantity: number;
  /** What is still refundable on the order (total minus refunded). */
  amountPence: number;
  currency: string;
  /** The night (YYYY-MM-DD). */
  nightDate: string;
  /** When the dancer asked (timestamptz). */
  askedAt: string;
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

export const parseRefundRequest = (raw: unknown): RefundRequest | null => {
  const r = (raw ?? {}) as Record<string, unknown>;
  if (typeof r.request_id !== 'string' || r.request_id === '') return null;
  const name = typeof r.buyer_name === 'string' ? r.buyer_name.trim() : '';
  return {
    requestId: r.request_id,
    orderId: str(r.order_id),
    buyerName: name || 'A dancer',
    ticketLabel: str(r.ticket_label),
    quantity: num(r.quantity),
    amountPence: num(r.amount_pence),
    currency: str(r.currency) || 'gbp',
    nightDate: str(r.night_date),
    askedAt: str(r.asked_at),
  };
};

/** One night's open requests. not_allowed (a manager, signed out) = none, no throw; any other failure throws. */
export async function fetchRefundRequests(occurrenceId: string): Promise<RefundRequest[]> {
  const { data, error } = await db().rpc('organiser_refund_requests_v1', { p_occurrence_id: occurrenceId });
  if (error) throw error;
  const d = (data ?? {}) as { ok?: unknown; reason?: unknown; requests?: unknown };
  if (d.ok !== true) {
    if (d.reason === 'not_allowed') return [];
    throw new Error(typeof d.reason === 'string' ? d.reason : 'unknown');
  }
  const rows = Array.isArray(d.requests) ? d.requests : [];
  return rows.map(parseRefundRequest).filter((r): r is RefundRequest => r !== null);
}

export type DeclineReason = 'not_allowed' | 'not_open' | 'network';
export type DeclineResult = { ok: true } | { ok: false; reason: DeclineReason };

/** "Say no" to a request. Never throws, so a screen keeps what the person typed. */
export async function declineRefundRequest(requestId: string): Promise<DeclineResult> {
  try {
    const { data, error } = await db().rpc('decline_ticket_refund_request_v1', { p_request_id: requestId });
    if (error) return { ok: false, reason: 'network' };
    const d = (data ?? {}) as { ok?: unknown; reason?: unknown };
    if (d.ok === true) return { ok: true };
    return { ok: false, reason: d.reason === 'not_open' ? 'not_open' : 'not_allowed' };
  } catch {
    return { ok: false, reason: 'network' };
  }
}
