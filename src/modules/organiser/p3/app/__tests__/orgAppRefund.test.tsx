// @vitest-environment jsdom
// Organiser app, job C: the cancelled night's refund block as the drawing has it (look "app"): asked twice, one send.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ sum: {} as Record<string, unknown>, all: vi.fn(), one: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../../door/refundData', async (orig) => ({
  ...(await orig<typeof import('../../door/refundData')>()),
  fetchNightRefundSummary: async () => h.sum, refundNight: (...a: unknown[]) => h.all(...a), refundOneOrder: (...a: unknown[]) => h.one(...a),
}));
import { R4NightRefund } from '../../r4/R4NightRefund';

const order = (id: string, over: Record<string, unknown> = {}) => ({ orderId: id, firstName: id, tickets: 1, remainingPence: 1000, refunded: false, mixedNights: false, ...over });
const sum = (n: number, pence: number, orders: unknown[]) => ({ kind: 'ok', nightCancelled: true, ordersToRefund: n, penceToRefund: pence, freeOrdersToEnd: 0, orders });
const mount = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><R4NightRefund seriesId="s1" occurrenceId="o1" date="2027-01-08" look="app" /></QueryClientProvider>);
beforeEach(() => { h.sum = sum(2, 3000, [order('Bea'), order('Carl', { remainingPence: 2000 })]); h.all.mockReset(); h.one.mockReset(); });
afterEach(cleanup);

describe('Refund everyone', () => {
  it('asks first, sends once however often it is tapped, with the totals that were shown', async () => {
    let answer: (v: unknown) => void = () => {};
    h.all.mockImplementation(() => new Promise((r) => { answer = r; }));
    mount();
    expect((await screen.findByTestId('r4-refund-line')).textContent).toBe('2 paid orders to refund, \u00a330');
    fireEvent.click(screen.getByTestId('r4-refund-all'));
    expect(h.all).not.toHaveBeenCalled();
    const yes = screen.getByTestId('r4-refund-go') as HTMLButtonElement;
    fireEvent.click(yes); fireEvent.click(yes);
    expect(yes.disabled).toBe(true);
    expect((screen.getByTestId('r4-refund-keep') as HTMLButtonElement).disabled).toBe(true);
    await act(async () => { answer({ kind: 'ok', value: { refunded: 2, failed: [], freeFailed: false } }); });
    expect(h.all.mock.calls).toEqual([['s1', 'o1', { pence: 3000, orders: 2 }]]);
    expect(screen.getByTestId('r4-refund-said').textContent).toBe('2 orders refunded.');
  });
  it('no answer came back: says it is not sure, never that nothing changed', async () => {
    h.all.mockResolvedValue({ kind: 'failed', reason: null });
    mount();
    fireEvent.click(await screen.findByTestId('r4-refund-all'));
    await act(async () => { fireEvent.click(screen.getByTestId('r4-refund-go')); });
    expect(screen.getByTestId('r4-refund-said').textContent).toContain('couldn\u2019t confirm');
  });
  it('some failed: names them, with this screen\u2019s own button word', async () => {
    h.all.mockResolvedValue({ kind: 'ok', value: { refunded: 1, failed: ['Carl'], freeFailed: false } });
    mount();
    fireEvent.click(await screen.findByTestId('r4-refund-all'));
    await act(async () => { fireEvent.click(screen.getByTestId('r4-refund-go')); });
    expect(screen.getByTestId('r4-refund-said').textContent).toBe('1 order refunded. Not refunded yet: Carl. Tap Refund everyone to try those again.');
  });
  it('an order that also covers other nights keeps its own Refund', async () => {
    h.sum = sum(0, 0, [order('Dina', { mixedNights: true })]);
    h.one.mockResolvedValue({ kind: 'ok', value: null });
    mount();
    fireEvent.click(await screen.findByTestId('r4-refund-one'));
    await act(async () => { fireEvent.click(screen.getByTestId('r4-refund-go')); });
    expect(h.one.mock.calls).toEqual([['Dina']]);
    expect(screen.queryByTestId('r4-refund-all')).toBeNull();
  });
  it('nothing left: says so, no button', async () => {
    h.sum = sum(0, 0, [order('Bea', { refunded: true, remainingPence: 0 })]);
    mount();
    expect((await screen.findByTestId('r4-refund-line')).textContent).toBe('Nothing left to refund.');
    expect(screen.queryByTestId('r4-refund-all')).toBeNull();
  });
});
