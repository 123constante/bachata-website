import { BOOKING_FEE_PENCE, type PublicTicketType } from './ticketCheckoutModel';
import { timeoutSignal } from './ticketCheckoutApi';
import { supabase } from '@/integrations/supabase/client';
import { parseBasketPromoPreview, refuseBasketPreview, type BasketPromoPreview } from './promo';
import { basketKey, type Basket } from './pickerModel';

/**
 * Promo codes on the B1 basket picker. ticket_promo_basket_preview_v1 judges the basket once, on its
 * sums, as ticket_checkout_reserve_v5 does (B35: one cheap line alone must not refuse a code the basket
 * can use). Checkout re-validates the code.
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

/** A stalled connection must not leave the buyer at "Checking the code". */
const PREVIEW_TIMEOUT_MS = 10_000;

/**
 * Price a code on the whole basket: one call, nothing saved. Free lines are left out (they add nothing to
 * the sums). The wire failing reads as `network`, no answer in time as `timeout`; it never throws.
 */
export async function previewBasketPromo(seriesId: string, lines: readonly PromoLine[], code: string, occurrenceId: string | null): Promise<BasketPromoPreview> {
  if (lines.length === 0) return refuseBasketPreview(NO_PAID_LINES);
  const signal = timeoutSignal(PREVIEW_TIMEOUT_MS);
  // Raced as well as aborted: a call stuck before its fetch (the session lock) never sees the abort.
  const late = new Promise<null>((done) => signal.addEventListener('abort', () => done(null), { once: true }));
  try {
    const call = supabase.rpc('ticket_promo_basket_preview_v1', {
      p_series: seriesId,
      p_code: code,
      p_lines: lines.map((l) => ({ ticket_type: l.typeId, quantity: l.quantity })),
      p_occurrence_id: occurrenceId,
    });
    call.abortSignal?.(signal); // the test doubles are bare promises
    const reply = await Promise.race([call, late]);
    if (!reply || signal.aborted) return refuseBasketPreview('timeout');
    return reply.error ? refuseBasketPreview('network') : parseBasketPromoPreview(reply.data);
  } catch {
    return refuseBasketPreview(signal.aborted ? 'timeout' : 'network');
  }
}

/** The server's pence plus the booking fee: per ticket, and only on an amount above 0 (reserve v5). */
export const withBookingFee = (pence: number, count: number, feePerTicket: number = BOOKING_FEE_PENCE): number =>
  pence + (pence > 0 ? feePerTicket * count : 0);
