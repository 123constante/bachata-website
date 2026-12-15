// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const orders = vi.hoisted(() => ({ data: [] as unknown[] }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../../tickets/data', () => ({ useSeriesOrders: () => ({ data: orders.data, isError: false, isPending: false, refetch: vi.fn() }) }));
vi.mock('../../tickets/RefundSheet', () => ({ RefundSheet: () => <div data-testid="refund-sheet" /> }));
vi.mock('../../door/data', () => ({ doorKeys: { list: () => ['d'] }, fetchDoorList: () => Promise.resolve({ result: 'wrong_night', rows: [], truncated: false, inCount: null, totalCount: null, loadedAt: 0 }) }));
vi.mock('@tanstack/react-query', () => ({ useQuery: () => ({ data: undefined }) }));
import { flags } from '@/lib/featureFlags';
import { SoldSheet, soldForNight } from '../SoldSheet';

const T = [{ id: 't1', occurrenceId: 'o1', name: 'Standard', capacity: 100, status: 'on_sale' }] as never;
const summary = (n: number) => ({ ok: true, reason: null, moneyVisible: true, types: [{ id: 't1', ticketsSold: n, grossPence: n * 1000, nights: [{ occurrenceId: 'o1', ticketsSold: n }] }] }) as never;
const order = (id: string, name: string, q: number) => ({ id, typeId: 't1', buyerName: name, quantity: q, subtotalPence: q * 1000, bookingFeePence: 0, totalPence: q * 1000, refundedPence: 0, status: 'paid', paidAt: null });
const show = (role: string, n: number) => render(<MemoryRouter><SoldSheet role={role} orgId="o" seriesId="s" eventName="Night" occurrenceId="o1" nightDate="2026-12-20" today="2026-12-15" types={T} summary={summary(n)} onClose={() => undefined} /></MemoryRouter>);
afterEach(cleanup);

describe('SoldSheet', () => {
  it('flag is off by default', () => { expect(flags.organiserMatchSelling).toBe(false); });
  it('square and pop-up count one night from nights[]', () => { expect(soldForNight(T, summary(3), 'o1')).toBe(3); expect(soldForNight(T, summary(3), 'other')).toBe(0); });
  it('owner: Sold and Money tiles, report button, buyer search and refund', () => {
    orders.data = [order('aaaa1111', 'Elena Cruz', 2), order('bbbb2222', 'Sam Lee', 1)];
    show('owner', 3);
    expect(screen.getByText('Money')).toBeTruthy();
    expect(screen.getByTestId('sold-report')).toBeTruthy();
    fireEvent.change(screen.getByTestId('sold-find'), { target: { value: 'zzz' } });
    expect(screen.getByText('No buyer with that name.')).toBeTruthy();
    fireEvent.change(screen.getByTestId('sold-find'), { target: { value: 'elena' } });
    fireEvent.click(screen.getByTestId('sold-buyer'));
    expect(screen.getByTestId('refund-sheet')).toBeTruthy();
  });
  it('manager: counts and order codes only, no money, no names', () => {
    orders.data = [order('aaaa1111', 'Elena Cruz', 2)];
    const { container } = show('manager', 2);
    expect(screen.getByText('Order AAAA1111')).toBeTruthy();
    expect(screen.getByText('Ticket counts only. The owner sees sales and refunds.')).toBeTruthy();
    expect(container.ownerDocument.body.textContent).not.toMatch(/Money|Elena|£/);
    expect(screen.queryByTestId('sold-report')).toBeNull();
  });
  it('zero sold: one 0 Sold tile', () => {
    orders.data = [];
    show('owner', 0);
    expect(screen.getByTestId('sold-zero').textContent).toContain('0Sold');
    expect(screen.queryByTestId('sold-scan')).toBeNull();
  });
});
