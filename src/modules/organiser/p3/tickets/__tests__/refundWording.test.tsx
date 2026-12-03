// @vitest-environment jsdom
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { refundReasonMessage, type Order } from '../../../tickets/ticketModel';
import { SHAPES, order, type Shape } from './fixtures';
import { dataMock, load, ok, q, show } from './harness';
import { NO_ANSWER, RefundSheet, STRIPE_SAID_NO, refundBodyV2 } from '../RefundSheet';
import { R4LookContext } from '../../r4/r4Look';
import type { RefundRequest } from '../requestsApi';

/**
 * Ticketing slice 2, B4 (flag ticketOrdersV2): the Refund sheet's plain wording, failure words, request
 * line and admin banner, plus the B3 nits N1 (requests refetch after a refund) and N6 (no requests read
 * without money visible). Flag off is pinned to the hash of the sheet main rendered before B4 (b3076bc).
 */
const m = vi.hoisted(() => ({ v2: true, requests: null as unknown, enabledArg: null as boolean | null, admin: { isAdmin: false, isPending: false } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'ticketOrdersV2' ? m.v2 : (t as Record<string | symbol, unknown>)[k]) }) };
});
vi.mock('@/lib/londonDate', async (orig) => ({ ...(await orig<typeof import('@/lib/londonDate')>()), londonTodayKey: () => '2026-10-27' }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => m.admin }));
vi.mock('../data', async (orig) => ({
  ...(await dataMock(orig as never)),
  useRefundRequests: (_ids: readonly string[], enabled: boolean) => {
    m.enabledArg = enabled;
    return enabled ? m.requests : { isPending: true, isError: false, isSuccess: false, data: undefined, fetchStatus: 'idle', refetch: vi.fn() };
  },
}));
const api = vi.hoisted(() => ({ refundOrder: vi.fn() }));
vi.mock('../../../tickets/ticketsApi', async (orig) => ({ ...(await orig<typeof import('../../../tickets/ticketsApi')>()), ...api }));

import { TicketsEntry } from '../TicketsEntry';

const TODAY = '2026-10-27';
const hash = (s: string) => createHash('sha256').update(s.replace(/:r[0-9a-z]+:/g, ':id:')).digest('hex').slice(0, 16);
const POUND = '\u00A3';
/** The sheet as main b3076bc rendered it before B4 (fee2 order; part = 5 typed), hashed with useId ids normalised. */
const FLAG_OFF = { p3All: '59c0a26cb1f68f9a', p3Part: '8f1fb97ee6a7d383', r4All: '475170d247309f6f', r4Part: '4ac70a7d1d5fcc5d' };

// 2 tickets, 25.00 with a 1.00 booking fee (fixture default).
const ORDERS = {
  fee2: order('o-fee2', 't-sell'),
  one: order('o-one', 't-sell', { quantity: 1, bookingFeePence: 0, subtotalPence: 1250, totalPence: 1250 }),
  three: order('o-three', 't-sell', { quantity: 3, bookingFeePence: 0, subtotalPence: 3000, totalPence: 3000 }),
};

type Props = Partial<Parameters<typeof RefundSheet>[0]>;
const keys = new Map<number, string>();
const sheet = (o: Order, p: Props = {}, r4 = false) => {
  const props = {
    order: o, typeName: null, today: TODAY, onClose: vi.fn(), onDone: vi.fn(), onLate: vi.fn(), onStart: vi.fn(), onSettled: vi.fn(), onSent: vi.fn(),
    getKeys: () => keys, setKey: (pence: number, k: string | null) => (k === null ? keys.delete(pence) : keys.set(pence, k)), ...p,
  };
  show(<R4LookContext.Provider value={r4}><RefundSheet {...props} /></R4LookContext.Provider>);
  return props;
};
const body = () => screen.getByTestId('tix-refund-body').textContent;
const confirm = () => screen.getByTestId('tix-refund-confirm') as HTMLButtonElement;
const toPart = () => fireEvent.click(screen.getByTestId('tix-refund-part'));
const typeAmount = (v: string) => fireEvent.change(screen.getByTestId('tix-refund-amount'), { target: { value: v } });

beforeEach(() => {
  m.v2 = true;
  m.requests = ok([]);
  m.enabledArg = null;
  m.admin = { isAdmin: false, isPending: false };
  api.refundOrder.mockReset();
  keys.clear();
});
afterEach(cleanup);

describe('flag off: the sheet is exactly main', () => {
  // Hashes of the sheet as main (b3076bc) rendered it, before B4, for the whole and part paths of both branches.
  const ROWS: Array<[string, boolean, 'all' | 'part', string]> = [
    ['p3 whole', false, 'all', FLAG_OFF.p3All],
    ['p3 part', false, 'part', FLAG_OFF.p3Part],
    ['r4 whole', true, 'all', FLAG_OFF.r4All],
    ['r4 part', true, 'part', FLAG_OFF.r4Part],
  ];
  it.each(ROWS)('%s', (_n, r4, mode, pinned) => {
    // The v2-only props are passed and must not be read while v2 is off.
    sheet(ORDERS.fee2, { request: { askedAt: '2026-10-25T09:00:00Z' }, adminFor: 'Org One' }, r4);
    if (mode === 'part') { toPart(); typeAmount('5'); }
    expect(hash(screen.getByTestId('tix-refund-sheet').outerHTML)).toBe(pinned);
  });
});

describe('v2 body wording (both branches)', () => {
  const ROWS: Array<[string, Order, 'all' | 'part', string | null, string]> = [
    ['whole, 1 ticket', ORDERS.one, 'all', null, `The buyer gets back ${POUND}12.50, the ticket price. Stripe keeps its payment fee. The ticket stops working at the door.`],
    ['whole, 3 tickets', ORDERS.three, 'all', null, `The buyer gets back ${POUND}30, the ticket price. Stripe keeps its payment fee. The 3 tickets stop working at the door.`],
    ['whole, booking fee', ORDERS.fee2, 'all', null, `The buyer gets back ${POUND}25, booking fee included. Stripe keeps its payment fee. The 2 tickets stop working at the door.`],
    ['part', ORDERS.three, 'part', '5', `The buyer gets back ${POUND}5, the ticket price. Stripe keeps its payment fee. Their tickets stay valid.`],
    ['part = whole remainder', ORDERS.three, 'part', '30', `The buyer gets back ${POUND}30. Stripe keeps its payment fee.`],
    ['part, nothing typed yet', ORDERS.three, 'part', '', 'The buyer gets back the amount you enter. Stripe keeps its payment fee. Their tickets stay valid.'],
  ];
  for (const r4 of [false, true]) {
    it.each(ROWS)(`${r4 ? 'r4' : 'p3'}: %s`, (_n, o, mode, typed, want) => {
      sheet(o, { v2: true }, r4);
      if (mode === 'part') { toPart(); if (typed !== null) typeAmount(typed); }
      expect(body()).toBe(want);
    });
  }
  it('the figure is the one the sheet already computes (what is left after earlier refunds)', () => {
    expect(refundBodyV2(order('x', 't', { refundedPence: 1700 }), 'all', null)).toContain(`${POUND}8,`);
  });
});

describe('v2 request line', () => {
  const ROWS: Array<[string, { askedAt: string } | null, string | null]> = [
    ['asked today', { askedAt: '2026-10-27T08:00:00Z' }, 'Asked by the buyer today. Refunding closes the request.'],
    ['asked 2 days ago', { askedAt: '2026-10-25T09:00:00Z' }, 'Asked by the buyer 2 days ago. Refunding closes the request.'],
    ['no request', null, null],
  ];
  it.each(ROWS)('%s', (_n, request, want) => {
    sheet(ORDERS.one, { v2: true, request });
    expect(screen.queryByTestId('tix-refund-request')?.textContent ?? null).toBe(want);
  });
});

describe('v2 failures: words, typed amount kept, held key reused', () => {
  const ROWS: Array<[string, unknown, string]> = [
    ['stripe_error', { kind: 'failed', reason: 'stripe_error' }, STRIPE_SAID_NO],
    ['network (no answer)', { kind: 'failed', reason: null }, NO_ANSWER],
    ['network (named)', { kind: 'failed', reason: 'network' }, NO_ANSWER],
    ['another reason keeps the old words', { kind: 'failed', reason: 'not_authorised' }, refundReasonMessage('not_authorised')],
  ];
  for (const r4 of [false, true]) {
    it.each(ROWS)(`${r4 ? 'r4' : 'p3'}: %s`, async (_n, out, want) => {
      api.refundOrder.mockResolvedValue(out);
      sheet(ORDERS.three, { v2: true }, r4);
      toPart();
      typeAmount('7.50');
      fireEvent.click(confirm());
      await waitFor(() => expect(screen.getByTestId('tix-refund-note').textContent).toBe(want));
      expect((screen.getByTestId('tix-refund-amount') as HTMLInputElement).value).toBe('7.50');
      expect(screen.getByTestId('tix-refund-amount')).toBeTruthy(); // still the part mode
    });
  }
  it('a retry after no answer sends the same key', async () => {
    api.refundOrder.mockResolvedValueOnce({ kind: 'failed', reason: null }).mockResolvedValueOnce({ kind: 'ok', value: { amountPence: 750, remainingPence: 2250, clearsBalance: false } });
    const p = sheet(ORDERS.three, { v2: true });
    toPart();
    typeAmount('7.50');
    fireEvent.click(confirm());
    await waitFor(() => expect(screen.getByTestId('tix-refund-note').textContent).toBe(NO_ANSWER));
    fireEvent.click(confirm());
    await waitFor(() => expect(p.onDone).toHaveBeenCalled());
    const [a, b] = api.refundOrder.mock.calls.map((c) => c[1]);
    expect(a).toEqual({ amountPence: 750, requestId: expect.any(String) });
    expect(b.requestId).toBe(a.requestId);
  });
  it('whole refund failure keeps the whole mode', async () => {
    api.refundOrder.mockResolvedValue({ kind: 'failed', reason: 'stripe_error' });
    sheet(ORDERS.three, { v2: true });
    fireEvent.click(confirm());
    await waitFor(() => expect(screen.getByTestId('tix-refund-note').textContent).toBe(STRIPE_SAID_NO));
    expect(screen.getByTestId('tix-refund-all').getAttribute('aria-pressed')).toBe('true');
  });
});

describe('v2 sending', () => {
  it('reads "Sending\u2026", is disabled and busy, and a second tap sends nothing', async () => {
    let answer: (v: unknown) => void = () => {};
    api.refundOrder.mockReturnValue(new Promise((r) => { answer = r; }));
    sheet(ORDERS.one, { v2: true });
    const btn = confirm();
    // Two taps in the same tick, before the disabled state renders: still one request.
    act(() => { btn.click(); btn.click(); });
    expect(api.refundOrder).toHaveBeenCalledTimes(1);
    expect(confirm().textContent).toBe('Sending\u2026');
    expect(confirm().disabled).toBe(true);
    expect(confirm().getAttribute('aria-busy')).toBe('true');
    fireEvent.click(confirm());
    expect(api.refundOrder).toHaveBeenCalledTimes(1);
    await act(async () => answer({ kind: 'ok', value: null }));
  });
});

describe('v2 admin banner', () => {
  const ROWS: Array<[string, string | null | undefined, string | null]> = [
    ['admin, name known', 'Org One', 'Refunding as admin for Org One'],
    ['admin, name empty', '', 'Refunding as admin for this organiser'],
    ['owner (null)', null, null],
    ['not passed', undefined, null],
  ];
  it.each(ROWS)('%s', (_n, adminFor, want) => {
    sheet(ORDERS.one, { v2: true, adminFor });
    const b = screen.queryByTestId('tix-refund-admin-banner');
    expect(b?.textContent ?? null).toBe(want);
    if (b) expect(b.getAttribute('role')).toBe('note');
  });
});

describe('TicketsEntry wiring (N1, N6, owner never sees the banner)', () => {
  const req = (orderId: string): RefundRequest => ({
    requestId: 'rq1', orderId, buyerName: 'Asker', ticketLabel: 'Standard', quantity: 1, amountPence: 1250,
    currency: 'gbp', nightDate: '2026-11-01', askedAt: '2026-10-25T09:00:00Z',
  });
  const selling = (): Shape => ({ ...SHAPES.selling, orders: [ORDERS.fee2], role: 'owner' });
  const view = () => show(<TicketsEntry seriesId="ser-1" startOn="orders" onOrdersClose={() => {}} />);
  const refundFromRow = () => fireEvent.click(within(screen.getByTestId(`tix-order-${ORDERS.fee2.id}`)).getByTestId('tix-refund'));

  it.each([[true], [false]])('flag %s: onDone refetches the requests only with v2', async (v2) => {
    m.v2 = v2;
    m.admin = { isAdmin: true, isPending: false }; // an admin who is also the owner: never the banner
    m.requests = ok([req(ORDERS.fee2.id)]);
    load(selling());
    const spy = vi.spyOn(QueryClient.prototype, 'invalidateQueries');
    api.refundOrder.mockResolvedValue({ kind: 'ok', value: null });
    view();
    refundFromRow();
    expect(screen.queryByTestId('tix-refund-admin-banner')).toBeNull();
    expect(!!screen.queryByTestId('tix-refund-request')).toBe(v2);
    spy.mockClear();
    fireEvent.click(confirm());
    await waitFor(() => expect(screen.queryByTestId('tix-refund-sheet')).toBeNull());
    const requestsCalls = spy.mock.calls.filter((c) => JSON.stringify(c[0]?.queryKey ?? []).includes('"requests"'));
    expect(requestsCalls.length > 0).toBe(v2);
    spy.mockRestore();
  });

  it.each([[true, true], [false, false]])('N6: moneyVisible %s = requests read enabled %s', (visible, enabled) => {
    load(selling());
    const s = q.summary as { data: Record<string, unknown> };
    q.summary = ok({ ...s.data, moneyVisible: visible });
    view();
    expect(m.enabledArg).toBe(enabled);
  });
});
