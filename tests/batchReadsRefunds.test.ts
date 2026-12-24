// @vitest-environment jsdom
/** Ticket list refund rows: one read for every cancelled date, the same money as the single read. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Night = { event_series_id: string; occurrence_id: string };
const h = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a), auth: {} } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'me' } }) }));

import { fetchNightRefundSummary, fetchNightRefundSummaryBatched } from '@/modules/organiser/p3/door/refundData';
import { TicketListRefunds } from '@/modules/organiser/p3/tickets3/TicketListRefunds';
import { answerBatch } from './helpers/batchRpcFake';

const BATCH = 'organiser_night_refund_summary_batch_v1';
/** Prod shape of organiser_night_refund_summary_v1. */
const sum = (orders: number, pence: number) => ({
  ok: true, night_cancelled: true, orders_to_refund: orders, pence_to_refund: pence, free_orders_to_end: 0,
  orders: [{ order_id: 'o1', first_name: 'Ana', tickets: 2, remaining_pence: pence, refunded: false, mixed_nights: false }],
});
let sums: Record<string, unknown>;
let refused: Set<string>;
let down: boolean;
const single = async (_fn: string, a: Record<string, unknown>) => {
  const id = a.p_occurrence_id as string;
  return refused.has(id) ? { data: null, error: { code: '42501', message: 'permission_denied' } } : { data: sums[id], error: null };
};
const asked = () => h.rpc.mock.calls.filter((c) => c[0] === BATCH).map((c) => (c[1] as { p_nights: Night[] }).p_nights.map((n) => n.occurrence_id));
const errorLine = () => screen.findByTestId('tix3-refunds-error', {}, { timeout: 4000 });
const button = (id: string) => screen.findByTestId(`tix3-refund-open-${id}`, {}, { timeout: 4000 });

function draw(ids: string[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  render(createElement(QueryClientProvider, { client }, createElement(TicketListRefunds, {
    seriesId: 's1', nights: ids.map((occurrenceId) => ({ occurrenceId, date: '2026-12-19' })), today: '2026-12-14',
    onOpen: () => {}, empty: createElement('p', { 'data-testid': 'empty-stub' }),
  })));
}

beforeEach(() => {
  sums = { a: sum(9, 12000), b: sum(1, 1050), c: sum(2, 3000) };
  refused = new Set();
  down = false;
  h.rpc.mockReset().mockImplementation((fn: string, args: Record<string, unknown>) => {
    if (fn !== BATCH) return single(fn, args);
    return down ? Promise.resolve({ data: null, error: { message: 'down' } }) : answerBatch(fn, args, single);
  });
});
afterEach(cleanup);

describe('ticket list refund rows in one read', () => {
  it('several cancelled dates make one call with exactly those nights', async () => {
    draw(['a', 'b', 'c']);
    await button('c');
    expect(h.rpc.mock.calls).toEqual([[BATCH, { p_nights: ['a', 'b', 'c'].map((occurrence_id) => ({ event_series_id: 's1', occurrence_id })) }]]);
  });

  it('amounts and order counts equal the single read', async () => {
    for (const id of ['a', 'b', 'c']) expect(await fetchNightRefundSummaryBatched('s1', id)).toEqual(await fetchNightRefundSummary('s1', id));
    draw(['a', 'b']);
    expect((await button('a')).textContent).toBe('9 orders to refund, £120');
    expect((await button('b')).textContent).toBe('1 order to refund, £10.50');
  });

  it('one refused date shows the error line, the others still show, and Retry asks only for the failed ones', async () => {
    refused = new Set(['b']);
    draw(['a', 'b', 'c']);
    await errorLine();
    expect(screen.getByTestId('tix3-refund-open-a')).toBeTruthy();
    expect(screen.getByTestId('tix3-refund-open-c')).toBeTruthy();
    expect(screen.queryByTestId('tix3-refund-open-b')).toBeNull();
    refused = new Set();
    h.rpc.mockClear();
    fireEvent.click(screen.getByTestId('tix3-refunds-retry'));
    await button('b');
    expect(asked()).toEqual([['b']]);
    expect(screen.queryByTestId('tix3-refunds-error')).toBeNull();
  });

  it('a whole call that fails shows the error line, not the empty invite; Retry asks once for all', async () => {
    down = true;
    draw(['a', 'b']);
    await errorLine();
    await waitFor(() => expect(asked().flat()).toHaveLength(4)); // first ask and the one automatic retry, per date
    expect(screen.queryByTestId('empty-stub')).toBeNull();
    down = false;
    h.rpc.mockClear();
    fireEvent.click(screen.getByTestId('tix3-refunds-retry'));
    await button('b');
    expect(asked()).toEqual([['a', 'b']]);
  });

  it('more than 60 dates split into two calls', async () => {
    const ids = Array.from({ length: 61 }, (_, i) => `n${i}`);
    sums = Object.fromEntries(ids.map((id) => [id, sum(1, 1000)]));
    draw(ids);
    await button('n60');
    expect(asked()).toEqual([ids.slice(0, 60), ids.slice(60)]);
  });
});
