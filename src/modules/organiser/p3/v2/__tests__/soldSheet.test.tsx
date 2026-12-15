// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const orders = vi.hoisted(() => ({ data: [] as unknown[] }));
const home = vi.hoisted(() => ({ role: 'owner' as string | null, pending: false, error: false }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: home.pending || home.error ? undefined : { role: home.role }, isPending: home.pending, isError: home.error, refetch: vi.fn() }) }));
vi.mock('../../tickets/data', () => ({
  organiserOfSeries: (h: { role: string | null } | undefined) => (h ? { org: { role: h.role } } : null),
  useSeriesOrders: () => ({ data: orders.data, isError: false, isPending: false, refetch: vi.fn() }),
}));
vi.mock('../../../tickets/ticketsApi', async (orig) => ({ ...(await orig<typeof import('../../../tickets/ticketsApi')>()), refundOrder: vi.fn() }));
vi.mock('../../door/data', () => ({ doorKeys: { list: () => ['d'] }, fetchDoorList: () => Promise.resolve({ result: 'wrong_night', rows: [], truncated: false, inCount: null, totalCount: null, loadedAt: 0 }) }));
vi.mock('@tanstack/react-query', () => ({ useQuery: () => ({ data: undefined }) }));
import { flags } from '@/lib/featureFlags';
import { SoldSheet, buyerShort, soldForNight } from '../SoldSheet';
import { order as fixtureOrder } from '../../tickets/__tests__/fixtures';

const T = [{ id: 't1', occurrenceId: 'o1', name: 'Standard', capacity: 100, status: 'on_sale' }] as never;
const summary = (n: number) => ({ ok: true, reason: null, moneyVisible: true, types: [{ id: 't1', ticketsSold: n, grossPence: n * 1000, nights: [{ occurrenceId: 'o1', ticketsSold: n }] }] }) as never;
const order = (id: string, name: string, q: number) => fixtureOrder(id, 't1', { buyerName: name, quantity: q });
const say = vi.fn();
const onClose = vi.fn();
const show = (role: string | null, n: number) => {
  home.role = role;
  return render(<MemoryRouter><SoldSheet orgId="o" seriesId="s" eventName="Night" occurrenceId="o1" nightDate="2026-12-20" today="2026-12-15" types={T} summary={summary(n)} say={say} onClose={onClose} /></MemoryRouter>);
};
afterEach(() => { cleanup(); home.pending = false; home.error = false; say.mockReset(); onClose.mockReset(); });

describe('SoldSheet', () => {
  it('flag is off by default', () => { expect(flags.organiserMatchSelling).toBe(false); });
  it('square and pop-up count one night from nights[]', () => { expect(soldForNight(T, summary(3), 'o1')).toBe(3); expect(soldForNight(T, summary(3), 'other')).toBe(0); });
  it('buyer names are first name plus initial', () => {
    expect(buyerShort('Maria Santos')).toBe('Maria S.');
    expect(buyerShort('Cher')).toBe('Cher');
    expect(buyerShort(null)).toBe('Buyer');
  });
  it('owner: Sold and Money tiles, report button, buyer search, footer line', () => {
    orders.data = [order('aaaa1111', 'Elena Cruz', 2), order('bbbb2222', 'Sam Lee', 1)];
    show('owner', 3);
    expect(screen.getByText('Money')).toBeTruthy();
    expect(screen.getByTestId('sold-report')).toBeTruthy();
    expect(screen.queryByText('See who is in')).toBeNull();
    expect(screen.getByText('Elena C.')).toBeTruthy();
    expect(screen.getByTestId('sold-all').textContent).toBe('All 2 buyers show here.');
    fireEvent.change(screen.getByTestId('sold-find'), { target: { value: 'zzz' } });
    expect(screen.getByText('No buyer with that name.')).toBeTruthy();
  });
  it('owner with no sales: the owner screen with zero values, and no empty-search text', () => {
    orders.data = [];
    show('owner', 0);
    expect(screen.getByText('Money').parentElement?.textContent).toContain('£0');
    expect(screen.getByTestId('sold-scan')).toBeTruthy();
    expect(screen.getByTestId('sold-report')).toBeTruthy();
    expect(screen.queryByTestId('sold-nobuyer')).toBeNull();
  });
  it('role not known yet: loading, never the team view', () => {
    orders.data = [order('aaaa1111', 'Elena Cruz', 2)];
    home.pending = true;
    show('owner', 2);
    expect(screen.getByTestId('sold-role-loading')).toBeTruthy();
    expect(screen.queryByText('Ticket counts only. The owner sees sales and refunds.')).toBeNull();
  });
  it('manager: counts and order codes only, no money, no names', () => {
    orders.data = [order('aaaa1111', 'Elena Cruz', 2)];
    const { container } = show('manager', 2);
    expect(screen.getByText('Order AAAA1111')).toBeTruthy();
    expect(screen.getByText('Ticket counts only. The owner sees sales and refunds.')).toBeTruthy();
    expect(container.ownerDocument.body.textContent).not.toMatch(/Money|Elena|£/);
    expect(screen.queryByTestId('sold-report')).toBeNull();
  });
  it('report: Back sits in the header and returns to Sold', () => {
    orders.data = [order('aaaa1111', 'Elena Cruz', 2)];
    show('owner', 2);
    fireEvent.click(screen.getByTestId('sold-report'));
    expect(screen.getByText('Sales report')).toBeTruthy();
    expect(screen.getByTestId('v2-sheet-close').textContent).toBe('Back');
    fireEvent.click(screen.getByTestId('v2-sheet-close'));
    expect(screen.getByTestId('sold-report')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
  it('refund: the real Refund sheet opens with the pop-up out of its way; Escape closes only the top sheet and the search stays', () => {
    orders.data = [order('aaaa1111', 'Elena Cruz', 2), order('bbbb2222', 'Sam Lee', 1)];
    show('owner', 3);
    fireEvent.change(screen.getByTestId('sold-find'), { target: { value: 'elena' } });
    fireEvent.click(screen.getByTestId('sold-buyer'));
    expect(screen.getByTestId('tix-refund-confirm')).toBeTruthy();
    expect(screen.queryByTestId('v2-sheet')).toBeNull();
    fireEvent.click(screen.getByTestId('tix-refund-part'));
    fireEvent.change(screen.getByTestId('tix-refund-amount'), { target: { value: '5' } });
    expect((screen.getByTestId('tix-refund-amount') as HTMLInputElement).value).toBe('5');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByTestId('tix-refund-confirm')).toBeNull();
    expect(screen.getByTestId('v2-sheet')).toBeTruthy();
    expect((screen.getByTestId('sold-find') as HTMLInputElement).value).toBe('elena');
    expect(onClose).not.toHaveBeenCalled();
  });
});
