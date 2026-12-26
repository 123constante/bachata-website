// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const door = vi.hoisted(() => vi.fn());
const stripe = vi.hoisted(() => ({ row: null as unknown, ok: true, pending: false }));
const homeData = vi.hoisted(() => ({ data: undefined as unknown }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: homeData.data }) }));
vi.mock('../../dash/pastNights', () => ({ fetchDoorNight: door }));
vi.mock('../../tickets/data', () => ({ organiserOfSeries: (h: { organisers?: Array<{ series: Array<{ id: string }> }> } | undefined, id: string) => { for (const o of h?.organisers ?? []) { const series = o.series.find((x) => x.id === id); if (series) return { org: o, series }; } return null; }, useStripe: () => ({ query: { isSuccess: stripe.ok && !stripe.pending, isPending: stripe.pending, data: stripe.row } }) }));
const paid = vi.hoisted(() => ({ fetch: vi.fn(async (): Promise<boolean> => true) }));
vi.mock('../../../tickets/ticketsApi', async (orig) => ({ ...(await orig<typeof import('../../../tickets/ticketsApi')>()), fetchHasPaidTicket: paid.fetch }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserTicketing' || k === 'organiserHomeV2' ? true : (t as Record<string | symbol, unknown>)[k]) }) };
});
import { R4HomeV2 } from '../R4HomeV2';

const row = (id: string, date: string, extra = {}) => ({ id, name: `Ev ${id}`, lifecycle: 'live', status: { key: 'live', past: false, label: 'Live' }, next: { date, status: 'scheduled' }, nextTime: '9pm', nextStart: '21:00', publicEventRef: id, ...extra });
const choice = (rows: unknown[], role = 'owner', error = false) => ({ loading: false, error, noPage: false, retry: () => {}, page: { id: 'o1', role, series: (rows as Array<{ id: string }>).map((r) => ({ id: r.id })) }, rows, today: '2026-12-01', eventId: null, event: null, choose: () => {} }) as never;
const view = (c: never, clock: 'before' | 'night' | 'after' = 'before') => render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter><R4HomeV2 c={c} clock={clock} last={null} /></MemoryRouter></QueryClientProvider>,
);
const OK = (n: number) => ({ result: 'ok', totalCount: n, inCount: 0 });
afterEach(() => { cleanup(); door.mockReset(); stripe.row = null; stripe.ok = true; stripe.pending = false; homeData.data = undefined; });

describe('R4HomeV2 render', () => {
  it('sales off owner: hero, tags, no door reads', async () => {
    view(choice([row('a', '2026-12-04')]));
    await screen.findByText('Sales off');
    expect(screen.getByTestId('r4-home-title').textContent).toBe('Turn on ticket sales');
    expect(screen.getByText('Sales off')).toBeTruthy();
    expect(door).not.toHaveBeenCalled();
  });
  it('selling: card and list show the same count from one read', async () => {
    stripe.row = { charges_enabled: true };
    door.mockResolvedValue(OK(37));
    view(choice([row('a', '2026-12-04')]));
    await waitFor(() => expect(screen.getByTestId('r4-home-big').textContent).toBe('37'));
    expect(screen.getByText('37 sold')).toBeTruthy();
    expect(door).toHaveBeenCalledWith('a', null);
  });
  it('failed read: no count, button still there', async () => {
    stripe.row = { charges_enabled: true };
    door.mockRejectedValue(new Error('x'));
    view(choice([row('a', '2026-12-04')]));
    await waitFor(() => expect(door).toHaveBeenCalled());
    expect(screen.queryByTestId('r4-home-big')).toBeNull();
    expect(screen.queryByText(/ sold$/)).toBeNull();
    expect((screen.getByTestId('r4-home-primary') as HTMLButtonElement).textContent).toBe('Share this night');
  });
  it('no nights, cancelled and past excluded', () => {
    view(choice([row('a', '2026-11-20'), row('b', '2026-12-04', { next: { date: '2026-12-04', status: 'cancelled' } })]));
    expect(screen.getByTestId('r4-home-title').textContent).toBe('Add your first night');
    expect(screen.getByText('No nights yet.')).toBeTruthy();
  });
  it('only a finished night: next-night copy', () => {
    view(choice([row('a', '2026-11-20', { next: null, status: { key: 'finished', past: true, label: 'Finished' } })]));
    expect(screen.getByTestId('r4-home-title').textContent).toBe('Add your next night');
    expect(screen.getByText('No nights coming up.')).toBeTruthy();
  });
  it('manager with sales off: no hero, no numbers', () => {
    view(choice([row('a', '2026-12-04')], 'manager'));
    expect(screen.queryByText('Turn on ticket sales')).toBeNull();
    expect(screen.queryByTestId('r4-home-big')).toBeNull();
  });

  it('weekly series: 5 dates give 3 rows, each counted by its own occurrence', async () => {
    stripe.row = { charges_enabled: true };
    homeData.data = { today: '2026-12-01', organisers: [{ id: 'o1', series: [{ id: 'w', next_dates: ['04', '11', '18', '25'].map((d) => ({ occurrence_id: `oc${d}`, occurrence_date: `2026-12-${d}`, lifecycle_status: 'scheduled' })).concat([{ occurrence_id: 'ocX', occurrence_date: '2026-12-08', lifecycle_status: 'cancelled' }]) }] }] };
    door.mockImplementation(async (_s: string, oc: string | null) => OK(oc === 'oc11' ? 5 : 1));
    view(choice([row('w', '2026-12-04')]));
    await waitFor(() => expect(screen.getAllByTestId('r4v2-row')).toHaveLength(3));
    await waitFor(() => expect(screen.getByText('5 sold')).toBeTruthy());
    expect(door).toHaveBeenCalledWith('w', 'oc11');
    expect(door).not.toHaveBeenCalledWith('w', 'ocX');
    expect(door).not.toHaveBeenCalledWith('w', 'oc25');
  });
  it('list count and Tickets-tab count come from one fixture through fetchDoorNight', async () => {
    stripe.row = { charges_enabled: true };
    door.mockResolvedValue(OK(37));
    view(choice([row('a', '2026-12-04')]));
    await waitFor(() => expect(screen.getByText('37 sold')).toBeTruthy());
    const tab = await door('a', null);
    expect(`${tab.totalCount} sold`).toBe(screen.getByText('37 sold').textContent);
  });
  it('read error with no rows: only the error card with Try again, never the none face', () => {
    const retry = vi.fn();
    const c = { ...(choice([], 'owner', true) as object), retry } as never;
    view(c);
    expect(screen.getByTestId('r4-home-error')).toBeTruthy();
    expect(screen.queryByText('Add your first night')).toBeNull();
    expect(screen.queryByText('No nights yet.')).toBeNull();
    const btn = screen.getByRole('button', { name: 'Try again' });
    btn.click();
    expect(retry).toHaveBeenCalled();
  });
  it('stripe read pending: skeleton, not the selling face', () => {
    stripe.pending = true;
    view(choice([row('a', '2026-12-04')]));
    expect(screen.getByTestId('r4-home-skeleton')).toBeTruthy();
    expect(screen.queryByTestId('r4-home-card')).toBeNull();
  });
  it('stripe read failed: treated as sales on', () => {
    stripe.ok = false;
    view(choice([row('a', '2026-12-04')]));
    expect(screen.getByTestId('r4-home').getAttribute('data-face')).toBe('selling');
  });
  it('tonight face; the one button opens the door', () => {
    stripe.row = { charges_enabled: true };
    door.mockResolvedValue(OK(3));
    const Here = () => { const l = useLocation(); return <div data-testid="at">{l.pathname}</div>; };
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><R4HomeV2 c={choice([row('a', '2026-12-01')])} clock="night" last={null} /><Routes><Route path="*" element={<Here />} /></Routes></MemoryRouter></QueryClientProvider>);
    expect(screen.getByTestId('r4-home').getAttribute('data-face')).toBe('tonight');
    const b = screen.getByTestId('r4-home-primary') as HTMLButtonElement;
    expect(b.textContent).toBe('Open door scanner');
    b.click();
    return waitFor(() => expect(screen.getByTestId('at').textContent).toMatch(/door/));
  });
  it('day after face', () => {
    stripe.row = { charges_enabled: true };
    door.mockResolvedValue(OK(3));
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><R4HomeV2 c={choice([row('a', '2026-12-04')])} clock="after" last={{ seriesId: 'z', name: 'Thu Night', cameIn: 40, sold: 55 }} /></MemoryRouter></QueryClientProvider>);
    expect(screen.getByTestId('r4-home').getAttribute('data-face')).toBe('after');
    expect(screen.getByTestId('r4-home-big').textContent).toBe('40');
    expect(screen.getByTestId('r4-home-primary').textContent).toBe('Share your next night');
  });
});
