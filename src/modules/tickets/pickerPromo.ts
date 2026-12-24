import { BOOKING_FEE_PENCE, type PublicTicketType } from './ticketCheckoutModel';
import { supabase } from '@/integrations/supabase/client';
import { batchLoader } from '@/lib/batchRpc';
import { parsePromoPreview, refusePreview, type PromoPreview } from './promo';
import { previewPromo } from './ticketCheckoutApi';
import { basketKey, type Basket, type BasketTotals } from './pickerModel';

/**
 * Promo codes on the B1 basket picker. Each paid basket line is priced by the same
 * server rule the classic page uses (type, quantity, code, night), all lines in one call
 * (basketPromoPreview), and the discounts are summed. ticket_checkout_reserve_v5 prices a basket code the same
 * way (per-ticket discount of each line times its quantity, summed; the fee only on a
 * net above 0), and re-validates the code at checkout.
 */
export interface PromoLine { typeId: string; quantity: number }

/** The lines a code can take anything off: picked and not free. */
export const promoLines = (basket: Basket, types: readonly PublicTicketType[]): PromoLine[] =>
  types.filter((t) => t.pricePence > 0 && (basket[t.id] ?? 0) > 0).map((t) => ({ typeId: t.id, quantity: basket[t.id] }));

/**
 * The preview holds only for the basket, the night and the list prices it was priced for:
 * a re-read list with a new price re-prices the code too.
 */
export const pickerPromoKey = (basket: Basket, occurrenceId: string | null, types: readonly PublicTicketType[] = []): string =>
  `${basketKey(basket)}@${occurrenceId ?? ''}#${promoLines(basket, types).map((l) => types.find((t) => t.id === l.typeId)?.pricePence).join(',')}`;

/** Refusal when nothing priced is picked (no RPC call); its copy lives in promo.ts. */
export const NO_PAID_LINES = 'no_paid_lines';

/** A basket change re-prices an applied code after this pause (a run of stepper taps = one check). */
export const REPRICE_DEBOUNCE_MS = 400;

export type LinePreview = (typeId: string, quantity: number, code: string) => Promise<PromoPreview>;

/** One preview per line, asked for together (one call); the first refusal (basket order) speaks for the code. */
export async function previewBasketPromo(lines: readonly PromoLine[], code: string, preview: LinePreview): Promise<PromoPreview> {
  if (lines.length === 0) return refusePreview(NO_PAID_LINES);
  const rs = await Promise.all(lines.map((l) => preview(l.typeId, l.quantity, code)));
  const bad = rs.find((r) => !r.ok);
  if (bad) return bad;
  return {
    ok: true,
    discountPence: rs.reduce((n, r) => n + r.discountPence, 0),
    totalPence: rs.reduce((n, r) => n + r.totalPence, 0),
    reason: '',
  };
}

/** ticket_promo_preview_batch_v1's limit per call. */
const PROMO_LINES_MAX = 20;

/** previewPromo for the lines of one basket: those asked for together are one call. One alone uses the single function. */
export function basketPromoPreview(seriesId: string, code: string, occurrenceId: string | null): (typeId: string, quantity: number) => Promise<PromoPreview> {
  const load = batchLoader<{ ticket_type: string; quantity: number; occurrence_id: string | null }>(PROMO_LINES_MAX, async (lines) => {
    if (lines.length === 1) {
      return { data: [{ ok: true, data: await previewPromo(seriesId, lines[0].ticket_type, lines[0].quantity, code, occurrenceId) }], error: null };
    }
    const { data, error } = await supabase.rpc('ticket_promo_preview_batch_v1', { p_series: seriesId, p_code: code, p_lines: lines });
    if (error || !Array.isArray(data)) return { data, error };
    return { data: (data as { ok?: unknown; data?: unknown; error?: unknown }[]).map((r) => (r?.ok === true ? { ok: true, data: parsePromoPreview(r.data) } : r)), error: null };
  });
  return async (typeId, quantity) => {
    try {
      return (await load({ ticket_type: typeId, quantity, occurrence_id: occurrenceId })) as PromoPreview;
    } catch {
      return refusePreview('network');
    }
  };
}

/** What the buyer pays with a discount: net never below 0, fee per ticket only on a net above 0 (reserve v5). */
export function discountedTotal(sum: BasketTotals, discountPence: number, feePerTicket: number = BOOKING_FEE_PENCE): number {
  const net = Math.max(0, sum.subtotalPence - discountPence);
  return net + (net > 0 ? feePerTicket * sum.count : 0);
}
