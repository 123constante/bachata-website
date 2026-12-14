// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

/* ev-cancel item 5: a cancelled date stays on the strip as a tile that says "Cancelled" (flag organiserMatchEventPage). */
const h = vi.hoisted(() => ({ on: false, dates: [] as { d: string; s: string }[], upcoming: 3 }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...(await orig<typeof import('@/lib/londonDate')>()), londonTodayKey: () => '2026-12-11' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? h.on : t[k as string]) }) };
});
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
vi.mock('../../tickets/data', () => ({
  organiserOfSeries: () => ({ series: { next_dates: h.dates.map((x) => ({ occurrence_date: x.d, occurrence_id: `o-${x.d}`, lifecycle_status: x.s })) } }),
}));
vi.mock('../EventChoice', () => ({ useEventChoice: () => ev() }));
vi.mock('../r4Notices', () => ({ confirmationOf: () => null, HomeNotices: () => null, RemovedToast: () => null, useNoPageRedirect: () => ({ loading: false, to: null }) }));
import { R4EventsMatch } from '../R4EventsMatch';

const row = () => ({ id: 'a', name: 'Bachata Fridays', lifecycle: 'live', kind: 'weekly', status: { key: 'live', past: false, label: 'Live' }, next: { date: '2026-12-11', status: 'scheduled' }, nextTime: '9pm', nextStart: '21:00', place: null, upcoming: h.upcoming, publicEventRef: 'a', cover: 'x' });
const ev = () => ({ today: '2026-12-11', page: { id: 'o1', role: 'owner', series: [] }, loading: false, error: false, noPage: false, retry: () => {}, eventId: null, event: null, choose: () => {}, rows: [row()] as unknown[] });
afterEach(() => { cleanup(); h.on = false; h.upcoming = 3; });
const ui = () => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><R4EventsMatch c={ev() as never} redirect={{ loading: false, to: null }} confirmation={null} /></MemoryRouter></QueryClientProvider>);
const tiles = () => screen.queryAllByTestId('r4me-tile');

describe('ev-cancel: cancelled tiles (item 5)', () => {
  const series = [{ d: '2026-12-11', s: 'scheduled' }, { d: '2026-12-18', s: 'cancelled' }, { d: '2026-12-25', s: 'scheduled' }];
  it('flag on: the cancelled date is a tile saying Cancelled, linking to that date', () => {
    h.on = true; h.dates = series;
    ui();
    expect(tiles()).toHaveLength(3);
    const t = tiles().find((x) => x.getAttribute('data-date') === '2026-12-18')!;
    expect(t.textContent).toContain('18');
    expect(t.textContent).toContain('Cancelled');
    expect(t.textContent).not.toContain('Dec');
    expect(t.getAttribute('href')).toContain('o-2026-12-18');
    expect(screen.getAllByTestId('r4me-tile-cancelled')).toHaveLength(1);
  });
  it('flag on: a cancelled date still counts toward the series test', () => {
    h.on = true; h.upcoming = 1; h.dates = [{ d: '2026-12-11', s: 'scheduled' }, { d: '2026-12-18', s: 'cancelled' }];
    ui();
    expect(screen.queryByTestId('r4me-dates')).toBeTruthy();
    expect(tiles()).toHaveLength(2);
  });
  it('flag off: cancelled dates are dropped as today', () => {
    h.dates = series;
    ui();
    expect(tiles()).toHaveLength(2);
    expect(screen.queryByTestId('r4me-tile-cancelled')).toBeNull();
  });
});
