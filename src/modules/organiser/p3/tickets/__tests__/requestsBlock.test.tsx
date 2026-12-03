// @vitest-environment jsdom
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { SHAPES, order, type Shape } from './fixtures';
import { dataMock, failed, load, ok, show } from './harness';
import type { RefundRequest } from '../requestsApi';

/**
 * Ticketing slice 2, B3 (flag ticketOrdersV2): the Requests block, Load more and the empty state on the
 * orders view. Table-driven over request counts, decline answers, roles and order counts; flag off is
 * pinned to the hash of the orders view main rendered before B3 (d84ddac).
 */
const m = vi.hoisted(() => ({ v2: false, requests: null as unknown, enabledArg: null as boolean | null, decline: vi.fn() }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'ticketOrdersV2' ? m.v2 : (t as Record<string | symbol, unknown>)[k]) }) };
});
vi.mock('@/lib/londonDate', async (orig) => ({ ...(await orig<typeof import('@/lib/londonDate')>()), londonTodayKey: () => '2026-10-27' }));
vi.mock('../data', async (orig) => ({
  ...(await dataMock(orig as never)),
  useRefundRequests: (_ids: readonly string[], enabled: boolean) => {
    m.enabledArg = enabled;
    return enabled ? m.requests : { isPending: true, isError: false, isSuccess: false, data: undefined, fetchStatus: 'idle', refetch: vi.fn() };
  },
}));
vi.mock('../requestsApi', async (orig) => ({ ...(await orig<typeof import('../requestsApi')>()), declineRefundRequest: m.decline }));

import { TicketsEntry } from '../TicketsEntry';

const req = (id: string, orderId: string, over: Partial<RefundRequest> = {}): RefundRequest => ({
  requestId: id, orderId, buyerName: `Asker ${id}`, ticketLabel: 'Standard', quantity: 1, amountPence: 1250,
  currency: 'gbp', nightDate: '2026-11-01', askedAt: '2026-10-25T09:00:00Z', ...over,
});
const selling = (orders = SHAPES.selling.orders, role = 'owner'): Shape => ({ ...SHAPES.selling, orders, role });
const view = () => show(<TicketsEntry seriesId="ser-1" startOn="orders" onOrdersClose={() => {}} />);
const block = () => screen.queryByTestId('tix-requests');
const rowOf = (id: string) => screen.getByTestId(`tix-request-${id}`);
const hash = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16);

beforeEach(() => {
  m.v2 = true;
  m.requests = ok([]);
  m.enabledArg = null;
  m.decline.mockReset();
});
afterEach(cleanup);

describe('flag off: the orders view is exactly main', () => {
  it('no requests read is enabled and the markup hashes the same as before B3', () => {
    m.v2 = false;
    load(selling());
    view();
    expect(m.enabledArg).toBe(false);
    expect(block()).toBeNull();
    expect(hash(screen.getByTestId('tix-orders-sheet').outerHTML)).toBe(FLAG_OFF_SHEET);
  });
  it('empty orders keep the old words', () => {
    m.v2 = false;
    load(selling([]));
    view();
    expect(hash(screen.getByTestId('tix-orders-sheet').outerHTML)).toBe(FLAG_OFF_EMPTY);
  });
});
// Recorded on d84ddac (main before B3) with this file's render.
const FLAG_OFF_SHEET = '5eb25166917cfd4b';
const FLAG_OFF_EMPTY = '5d3e3d9053442b14';

describe('Requests block', () => {
  it.each([
    [0, false],
    [2, true],
  ])('%i requests: block shown = %s', (n, shown) => {
    load(selling());
    m.requests = ok(Array.from({ length: n }, (_, i) => req(`r${i}`, `o${i}`)));
    view();
    expect(m.enabledArg).toBe(true);
    expect(!!block()).toBe(shown);
    if (!shown) return;
    expect(screen.getByTestId('tix-requests-label').textContent).toBe('Requests (2)');
    for (const id of ['r0', 'r1']) {
      const r = within(rowOf(id));
      expect(r.getByTestId('tix-request-line').textContent).toBe('1 ticket \u00B7 \u00A312.50 \u00B7 asked 2 days ago');
      expect(r.getByTestId('tix-request-tag').textContent).toBe('Waiting');
      expect(r.getByTestId('tix-request-refund')).toBeTruthy();
      expect(r.getByTestId('tix-request-decline')).toBeTruthy();
    }
  });

  it('Refund opens the existing Refund sheet for the matching order', () => {
    load(selling());
    m.requests = ok([req('r1', 'o1', { askedAt: '2026-10-27T08:00:00Z', quantity: 2 })]);
    view();
    expect(within(rowOf('r1')).getByTestId('tix-request-line').textContent).toMatch(/^2 tickets .* asked today$/);
    fireEvent.click(within(rowOf('r1')).getByTestId('tix-request-refund'));
    expect(screen.getByTestId('tix-refund-confirm')).toBeTruthy();
    // o1 is the one order paid yesterday (fixtures: o${i} paid on the 27th minus i).
    expect(screen.getByTestId('tix-refund-order').textContent).toMatch(/yesterday/);
  });

  it('Refund is disabled with a reason when the order is not loaded', () => {
    load(selling());
    m.requests = ok([req('r1', 'gone')]);
    view();
    const btn = within(rowOf('r1')).getByTestId('tix-request-refund') as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(within(rowOf('r1')).getByTestId('tix-request-why').textContent).toBe('Open the order below first');
  });

  it.each([
    [{ ok: true }, false, null],
    [{ ok: false, reason: 'not_open' }, false, null],
    [{ ok: false, reason: 'network' }, true, 'No answer. Try again.'],
    [{ ok: false, reason: 'not_allowed' }, true, 'You cannot decline this request.'],
  ])('Decline answer %j: row kept = %s, message %s', async (answer, kept, msg) => {
    load(selling());
    m.requests = ok([req('r1', 'o1')]);
    let settle: (v: unknown) => void = () => {};
    m.decline.mockReturnValue(new Promise((res) => { settle = res; }));
    view();
    fireEvent.click(within(rowOf('r1')).getByTestId('tix-request-decline'));
    expect(screen.getByTestId('tix-request-confirm').textContent).toMatch(/Decline this request\? The buyer is not refunded\./);
    const yes = screen.getByTestId('tix-request-decline-yes') as HTMLButtonElement;
    fireEvent.click(yes);
    fireEvent.click(yes);
    expect(m.decline).toHaveBeenCalledTimes(1);
    expect(m.decline).toHaveBeenCalledWith('r1');
    expect(yes.disabled).toBe(true);
    settle(answer);
    await waitFor(() => expect(!!screen.queryByTestId('tix-request-r1')).toBe(kept));
    if (msg) expect(screen.getByTestId('tix-request-err').textContent).toBe(msg);
  });

  it('Keep it closes the confirm without a call', () => {
    load(selling());
    m.requests = ok([req('r1', 'o1')]);
    view();
    fireEvent.click(within(rowOf('r1')).getByTestId('tix-request-decline'));
    fireEvent.click(screen.getByTestId('tix-request-keep'));
    expect(screen.queryByTestId('tix-request-confirm')).toBeNull();
    expect(m.decline).not.toHaveBeenCalled();
  });

  it('a failed requests read shows one line and Retry; the orders still show', () => {
    load(selling());
    m.requests = failed();
    view();
    expect(screen.getByTestId('tix-requests-error').textContent).toMatch(/^Requests did not load\. Try again\./);
    fireEvent.click(screen.getByTestId('tix-requests-retry'));
    expect((m.requests as { refetch: ReturnType<typeof vi.fn> }).refetch).toHaveBeenCalled();
    expect(screen.getAllByTestId('tix-order-buyer').length).toBe(5);
  });

  it.each(['manager', 'contributor'])('%s: no requests read, no block, no amounts', (role) => {
    load(selling(undefined, role));
    m.requests = ok([req('r1', 'o1')]);
    view();
    expect(m.enabledArg).toBe(false);
    expect(block()).toBeNull();
    expect(screen.getByTestId('tix-orders-view').textContent).not.toMatch(/\u00A3/);
  });
});

describe('Load more and the empty state', () => {
  const lots = (n: number) => Array.from({ length: n }, (_, i) => order(`L${i}`, 't-sell', { paidAt: `2026-10-${String(1 + (i % 27)).padStart(2, '0')}T10:00:00Z` }));
  it('120 orders: 50, then 100, then 120 and the button goes', () => {
    load(selling(lots(120)));
    view();
    const rows = () => screen.getAllByTestId('tix-order-buyer').length;
    expect(rows()).toBe(50);
    expect(screen.getByTestId('tix-load-more').textContent).toBe('Load more (50 more)');
    fireEvent.click(screen.getByTestId('tix-load-more'));
    expect(rows()).toBe(100);
    expect(screen.getByTestId('tix-load-more').textContent).toBe('Load more (20 more)');
    fireEvent.click(screen.getByTestId('tix-load-more'));
    expect(rows()).toBe(120);
    expect(screen.queryByTestId('tix-load-more')).toBeNull();
  });
  it('50 orders exactly: no Load more', () => {
    load(selling(lots(50)));
    view();
    expect(screen.queryByTestId('tix-load-more')).toBeNull();
  });
  it('no orders: the helpful empty card, no Requests block, no dead button', () => {
    load(selling([]));
    m.requests = ok([req('r1', 'o1')]);
    view();
    const empty = screen.getByTestId('tix-orders-empty');
    expect(empty.textContent).toBe('No orders yetShare the event so people can buy.');
    expect(within(empty).queryByRole('button')).toBeNull();
    expect(block()).toBeNull();
  });
});
