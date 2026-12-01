// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const door = vi.hoisted(() => vi.fn());
const stripe = vi.hoisted(() => ({ row: null as unknown, ok: true }));
vi.mock('../../dash/pastNights', () => ({ fetchDoorNight: door }));
vi.mock('../../tickets/data', () => ({ useStripe: () => ({ query: { isSuccess: stripe.ok, data: stripe.row } }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserTicketing' || k === 'organiserHomeV2' ? true : (t as Record<string | symbol, unknown>)[k]) }) };
});
import { R4HomeV2 } from '../R4HomeV2';

const row = (id: string, date: string, extra = {}) => ({ id, name: `Ev ${id}`, lifecycle: 'live', next: { date, status: 'scheduled' }, nextTime: '9pm', nextStart: '21:00', publicEventRef: id, ...extra });
const choice = (rows: unknown[], role = 'owner') => ({ loading: false, error: false, noPage: false, retry: () => {}, page: { id: 'o1', role }, rows, today: '2026-12-01', eventId: null, event: null, choose: () => {} }) as never;
const view = (c: never, clock: 'before' | 'night' | 'after' = 'before') => render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter><R4HomeV2 c={c} clock={clock} last={null} /></MemoryRouter></QueryClientProvider>,
);
const OK = (n: number) => ({ result: 'ok', totalCount: n, inCount: 0 });
afterEach(() => { cleanup(); door.mockReset(); stripe.row = null; stripe.ok = true; });

describe('R4HomeV2 render', () => {
  it('sales off owner: hero, tags, no door reads', () => {
    view(choice([row('a', '2026-12-04')]));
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
  it('manager with sales off: no hero, no numbers', () => {
    view(choice([row('a', '2026-12-04')], 'manager'));
    expect(screen.queryByText('Turn on ticket sales')).toBeNull();
    expect(screen.queryByTestId('r4-home-big')).toBeNull();
  });
});
