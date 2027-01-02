// @vitest-environment jsdom
import { R4_NO_JOBS } from '../useR4Jobs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const door = vi.hoisted(() => vi.fn());
const share = vi.hoisted(() => vi.fn());
const f = vi.hoisted(() => ({ organiserMatchHome: false }));
const stripe = vi.hoisted(() => ({ row: null as unknown }));
const home = vi.hoisted(() => ({ dates: null as unknown[] | null }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
vi.mock('../../dash/pastNights', () => ({ fetchDoorNight: door }));
vi.mock('../../dash/shareLinks', async (orig) => ({ ...(await orig<typeof import('../../dash/shareLinks')>()), shareText: share }));
vi.mock('@/modules/organiser/shared/profileProgress', () => ({ PROFILE_WIZARD_PATH: '/account/o/complete', useProfileProgress: () => ({ data: { publishReady: false, requiredLeft: 3 } }) }));
vi.mock('../../tickets/data', () => ({ organiserOfSeries: () => (home.dates ? { series: { next_dates: home.dates } } : null), useStripe: () => ({ query: { isSuccess: true, isPending: false, data: stripe.row } }) }));
const paid = vi.hoisted(() => ({ fetch: vi.fn(async (): Promise<boolean> => true) }));
vi.mock('../../../tickets/ticketsApi', async (orig) => ({ ...(await orig<typeof import('../../../tickets/ticketsApi')>()), fetchHasPaidTicket: paid.fetch }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserTicketing' || k === 'organiserHomeV2' ? true : k === 'organiserMatchHome' ? f.organiserMatchHome : (t as Record<string | symbol, unknown>)[k]) }) };
});
import { R4HomeV2 } from '../R4HomeV2';
import { R4HomeMatch } from '../R4HomeMatch';

const row = (id: string, date: string, extra = {}) => ({ id, name: `Ev ${id}`, lifecycle: 'live', status: { key: 'live', past: false, label: 'Live' }, next: { date, status: 'scheduled' }, nextTime: '9pm', nextStart: '21:00', publicEventRef: id, cover: 'x', ...extra });
const choice = (rows: unknown[]) => ({ loading: false, error: false, noPage: false, retry: () => {}, page: { id: 'o1', role: 'owner', series: (rows as Array<{ id: string }>).map((r) => ({ id: r.id })) }, rows, today: '2026-12-11', eventId: null, event: null, choose: () => {} }) as never;
const last = { seriesId: 'z', name: 'Last One', cameIn: 9, sold: 12 };
const wrap = (el: React.ReactNode) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{el}</MemoryRouter></QueryClientProvider>);
const match = (c: never, clock: 'before' | 'night' | 'after' = 'before', l: typeof last | null = null) => wrap(<R4HomeMatch c={c} clock={clock} last={l} jobs={R4_NO_JOBS} />);
afterEach(() => { cleanup(); door.mockReset(); share.mockReset(); stripe.row = null; home.dates = null; f.organiserMatchHome = false; });

describe('organiserMatchHome', () => {
  it('flag off: R4HomeV2 keeps its DOM (no match markup)', () => {
    const { container } = wrap(<R4HomeV2 c={choice([row('a', '2026-12-14')])} clock="before" last={null} />);
    expect(container.querySelector('[data-mh]')).toBeNull();
    expect(container.querySelector('.r4mh')).toBeNull();
    expect(screen.getByTestId('r4-home').getAttribute('data-v2')).toBe('1');
  });
  it('tonight: scan card, "N of M are in", ghost button', async () => {
    stripe.row = { charges_enabled: true };
    door.mockResolvedValue({ result: 'ok', totalCount: 12, inCount: 9 });
    match(choice([row('a', '2026-12-11')]), 'night');
    expect(screen.getByTestId('r4-home-title').textContent).toBe('Scan tickets at the door');
    await waitFor(() => expect(screen.getByTestId('r4-home-tiles').textContent).toBe('9In12Sold'));
    expect(screen.getByTestId('r4-home-primary').textContent).toBe('Open door mode');
    expect(screen.getByText('See who is in')).toBeTruthy();
    fireEvent.click(screen.getByTestId('r4-home-more'));
    expect(screen.getByTestId('r4-home-more-panel').textContent).toContain('Coming up');
    expect(screen.getByText('3 answers left')).toBeTruthy();
  });
  it('after: send-the-next-one card with came-in and sold', () => {
    stripe.row = { charges_enabled: true };
    match(choice([row('a', '2026-12-18')]), 'after', last);
    expect(screen.getByTestId('r4-home-title').textContent).toBe('Send the next one to your group chats');
    expect(screen.getByTestId('r4-home-tiles').textContent).toBe('9Came in');
    expect(screen.getByTestId('r4-home-primary').textContent).toBe('Share your next event');
  });
  it('sales off: tag instead of a sold number', async () => {
    match(choice([row('a', '2026-12-14')]));
    await screen.findByText('Turn on ticket sales');
    expect(screen.getByTestId('r4-home-primary').textContent).toBe('Set up payouts');
    fireEvent.click(screen.getByTestId('r4-home-more'));
    expect(screen.getByText('Sales off', { exact: false })).toBeTruthy();
    expect(screen.getByTestId('r4v2-row').textContent).not.toMatch(/\d+ sold/);
    expect(door).not.toHaveBeenCalled();
  });
  it('row Share calls shareText', async () => {
    stripe.row = { charges_enabled: true };
    door.mockResolvedValue({ result: 'ok', totalCount: 4, inCount: 0 });
    match(choice([row('a', '2026-12-14')]));
    fireEvent.click(screen.getByTestId('r4-home-more'));
    await waitFor(() => expect(screen.getByTestId('r4v2-row').textContent).toMatch(/^Ev aMon 14 Dec \u00b7 4 soldShare$/));
    expect(screen.getAllByTestId('r4v2-list').length).toBe(1);
    fireEvent.click(screen.getByTestId('r4mh-share'));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(share.mock.calls[0][0]).toBe('Ev a');
  });
  it('a festival on its second day is still tonight', () => {
    stripe.row = { charges_enabled: true };
    home.dates = [{ occurrence_id: 'o1', occurrence_date: '2026-12-10', end_date: '2026-12-12', lifecycle_status: 'scheduled' }];
    match(choice([row('a', '2026-12-10', { next: null })]), 'before');
    expect(screen.getByTestId('r4-home-title').textContent).toBe('Scan tickets at the door');
  });
  it('draft night without a cover: put-it-live card asks for the photo', () => {
    stripe.row = { charges_enabled: true };
    match(choice([row('a', '2026-12-11', { lifecycle: 'draft', cover: null })]), 'night');
    expect(screen.getByTestId('r4-home-title').textContent).toBe('Put it live to sell tickets');
    expect(screen.getByTestId('r4-home-primary').textContent).toBe('Add a cover photo');
  });
});
