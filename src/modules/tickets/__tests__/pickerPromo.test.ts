import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
import { pickerPromoKey, previewBasketPromo, promoLines, withBookingFee } from '../pickerPromo';
import { buildPickerBody } from '../pickerModel';
import { promoReasonCopy } from '../promo';
import type { PublicTicketType } from '../ticketCheckoutModel';

const mk = (id: string, pricePence: number): PublicTicketType => ({ id, occurrenceId: null, name: id, pricePence, status: 'on_sale', remaining: 30, salesOpenAt: null, salesCloseAt: null });
const TYPES = [mk('a', 1000), mk('b', 1500), mk('f', 0)];
const LINES = [{ typeId: 'a', quantity: 2 }, { typeId: 'b', quantity: 1 }];
beforeEach(() => { rpc.mockReset(); });
afterEach(() => { vi.restoreAllMocks(); });

describe('pickerPromo', () => {
  it('lines: picked and paid only; key ties basket and night', () => {
    expect(promoLines({ a: 1, f: 2, b: 0 }, TYPES)).toEqual([{ typeId: 'a', quantity: 1 }]);
    expect(pickerPromoKey({ a: 1 }, 'o1')).not.toBe(pickerPromoKey({ a: 2 }, 'o1'));
    expect(pickerPromoKey({ a: 1 }, 'o1')).not.toBe(pickerPromoKey({ a: 1 }, null));
  });
  it('one call for the basket, with the night; its sums are the reply\u2019s; no lines = no call', async () => {
    rpc.mockResolvedValue({ data: { ok: true, subtotal: 3500, discount: 350, total: 3150, lines: [] }, error: null });
    expect(await previewBasketPromo('s1', LINES, 'X', 'n1')).toEqual({ ok: true, reason: '', subtotalPence: 3500, discountPence: 350, totalPence: 3150, line: null });
    expect(rpc.mock.calls).toEqual([['ticket_promo_basket_preview_v1', { p_series: 's1', p_code: 'X', p_lines: [{ ticket_type: 'a', quantity: 2 }, { ticket_type: 'b', quantity: 1 }], p_occurrence_id: 'n1' }]]);
    rpc.mockClear();
    expect(await previewBasketPromo('s1', [], 'X', null)).toMatchObject({ ok: false, reason: 'no_paid_lines' });
    expect(rpc).not.toHaveBeenCalled();
  });
  it.each([
    ['a line at fault', { ok: false, reason: 'expired', line: 2, subtotal: 3500, discount: 0, total: 3500 }, 'expired', 2],
    ['the whole basket', { ok: false, reason: 'below_minimum', subtotal: 40, discount: 0, total: 40 }, 'below_minimum', null],
    ['the limiter (no sums)', { ok: false, reason: 'rate_limited' }, 'rate_limited', null],
    ['ok without a subtotal', { ok: true, discount: 1, total: 2 }, 'internal_error', null],
    ['nothing readable', null, 'internal_error', null],
  ])('refused: %s', async (_n, data, reason, line) => {
    rpc.mockResolvedValue({ data, error: null });
    expect(await previewBasketPromo('s1', LINES, 'X', null)).toMatchObject({ ok: false, reason, line });
  });
  it('a hung request is cut off and reads as timeout', async () => {
    const c = new AbortController();
    const limit = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(c.signal);
    const abortSignal = vi.fn();
    rpc.mockReturnValue(Object.assign(new Promise(() => {}), { abortSignal }));
    const answer = previewBasketPromo('s1', LINES, 'X', null);
    c.abort();
    expect(await answer).toMatchObject({ ok: false, reason: 'timeout' });
    expect(limit).toHaveBeenCalledWith(10_000);
    expect(abortSignal).toHaveBeenCalledWith(c.signal);
  });
  it.each(['sold_out', 'not_on_sale', 'organiser_not_onboarded', 'outside_sales_window', 'night_ended', 'night_cancelled'])('%s has its own words', (reason) => {
    expect(promoReasonCopy(reason)).not.toBe(promoReasonCopy('something_new'));
  });
  it('fee per ticket only on an amount above 0 (reserve v5)', () => {
    expect(withBookingFee(2400, 2, 0)).toBe(2400);
    expect(withBookingFee(2400, 2, 50)).toBe(2500);
    expect(withBookingFee(0, 2, 50)).toBe(0);
  });
  it('body: promo code and its total; none without a code', () => {
    const f = { basket: { a: 1 }, types: TYPES, email: 'x@y.co', occurrenceId: null, origin: 'https://s', pathname: '/event/e1', search: '' };
    expect(buildPickerBody({ ...f, promo: { code: 'SAVE', totalPence: 900 } })).toMatchObject({ promo_code: 'SAVE', expected_total_pence: 900 });
    expect(buildPickerBody(f)).not.toHaveProperty('promo_code');
  });
});
