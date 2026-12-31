// @vitest-environment jsdom
// Organiser app, job C: the cancelled night's refund block as the drawing has it (look "app"): asked twice, one send.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ sum: {} as Record<string, unknown>, all: vi.fn(), one: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../../door/refundData', async (orig) => ({
  ...(await orig<typeof import('../../door/refundData')>()),
  fetchNightRefundSummary: async () => { if (!h.sum) throw new Error('offline'); return h.sum; }, refundNight: (...a: unknown[]) => h.all(...a), refundOneOrder: (...a: unknown[]) => h.one(...a),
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
    expect(screen.getByTestId('r4-refund-said').textContent).toBe('Refunds started.');
    expect(screen.getByTestId('oa-strip').textContent).toBe('Refunds started.');
  });
  it('after the send, with the list read again: no button, no old amount', async () => {
    h.all.mockImplementation(async () => { h.sum = sum(0, 0, [order('Bea', { refunded: true, remainingPence: 0 })]); return { kind: 'ok', value: { refunded: 2, failed: [], freeFailed: false } }; });
    mount();
    fireEvent.click(await screen.findByTestId('r4-refund-all'));
    await act(async () => { fireEvent.click(screen.getByTestId('r4-refund-go')); });
    expect(screen.queryByTestId('r4-refund-all')).toBeNull();
    expect(screen.queryByTestId('r4-refund-line')).toBeNull();
  });
  it('sent, but the list cannot be read again: says so with Try again, and offers no old amount', async () => {
    h.all.mockImplementation(async () => { h.sum = null; return { kind: 'ok', value: { refunded: 2, failed: [], freeFailed: false } }; });
    mount();
    fireEvent.click(await screen.findByTestId('r4-refund-all'));
    await act(async () => { fireEvent.click(screen.getByTestId('r4-refund-go')); });
    // The read is tried once more by itself first (about a second).
    expect(await screen.findByTestId('r4-refund-error', undefined, { timeout: 4000 })).toBeTruthy();
    expect(screen.getByTestId('r4-refund-said').textContent).toBe('Refunds started.');
    expect(screen.queryByTestId('r4-refund-all')).toBeNull();
    h.sum = sum(0, 0, [order('Bea', { refunded: true, remainingPence: 0 })]);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByTestId('r4-refund');
  });
  it('the free tickets were not closed and nothing is left to refund: names no button that is gone', async () => {
    h.all.mockImplementation(async () => { h.sum = sum(0, 0, [order('Bea', { refunded: true, remainingPence: 0 })]); return { kind: 'ok', value: { refunded: 1, failed: [], freeFailed: true } }; });
    mount();
    fireEvent.click(await screen.findByTestId('r4-refund-all'));
    await act(async () => { fireEvent.click(screen.getByTestId('r4-refund-go')); });
    const said = screen.getByTestId('r4-refund-said').textContent;
    expect(said).toContain('Free tickets for this night are not closed yet.');
    expect(said).not.toContain('Tap Refund');
  });
  it('the orders changed and none is left: does not ask to refund again', async () => {
    h.all.mockImplementation(async () => { h.sum = sum(0, 0, [order('Bea', { refunded: true, remainingPence: 0 })]); return { kind: 'changed' }; });
    mount();
    fireEvent.click(await screen.findByTestId('r4-refund-all'));
    await act(async () => { fireEvent.click(screen.getByTestId('r4-refund-go')); });
    expect(screen.getByTestId('r4-refund-said').textContent).toBe('The orders changed since you looked. Nothing was sent.');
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
    expect(screen.getByTestId('r4-refund-said').textContent).toBe('Refunds started for 1 order. Not refunded: Carl. Tap Refund everyone to try again.');
  });
  it('a paid order with no Stripe record: no Refund button, says to pay back another way', async () => {
    h.sum = sum(0, 0, [order('Dina', { noStripe: true })]);
    mount();
    expect((await screen.findByTestId('r4-refund-line')).textContent).toBe('1 paid order to pay back another way');
    expect(screen.getByTestId('r4-refund-row').textContent).toContain('Pay them back another way');
    expect(screen.queryByTestId('r4-refund-one')).toBeNull();
  });
  it.each([
    ['on several nights', { mixedNights: true }, 'Also on other nights'],
  ])('a paid order left, %s: shown with its own Refund, never "No paid tickets"', async (_n, over, note) => {
    h.sum = sum(0, 0, [order('Dina', over)]);
    mount();
    expect((await screen.findByTestId('r4-refund-line')).textContent).toBe('1 paid order to refund one by one');
    const row = screen.getByTestId('r4-refund-row').textContent;
    expect(row).toContain('Dina');
    expect(row).toContain(note);
    expect(screen.getByTestId('r4-refund').textContent).not.toContain('No paid tickets');
    expect(screen.getByTestId('r4-refund-one')).toBeTruthy();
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
  it('nothing left, as after a reload: the drawn words, no button', async () => {
    h.sum = sum(0, 0, [order('Bea', { refunded: true, remainingPence: 0 })]);
    mount();
    expect((await screen.findByTestId('r4-refund-line')).textContent).toBe('Refunds started.');
    expect(screen.queryByTestId('r4-refund-all')).toBeNull();
  });
});
