// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

/* ev-cancel item 5: a cancelled date stays on the strip as a tile that says "Cancelled" (flag organiserMatchEventPage). */
const h = vi.hoisted(() => ({ on: false, dates: [] as { d: string; s: string }[], upcoming: 3, kind: 'weekly', next: { date: '2026-12-11', status: 'scheduled' } as { date: string; status: string } | null, shared: [] as string[] }));
vi.mock('../../dash/shareLinks', async (orig) => ({ ...(await orig<typeof import('../../dash/shareLinks')>()), shareText: async (_t: string, text: string) => { h.shared.push(text); return 'copied'; } }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...(await orig<typeof import('@/lib/londonDate')>()), londonTodayKey: () => '2026-12-11' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? h.on : t[k as string]) }) };
});
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
vi.mock('../../tickets/data', () => ({
  organiserOfSeries: () => (h.dates.length === 0 ? undefined : { series: { next_dates: h.dates.map((x) => ({ occurrence_date: x.d, occurrence_id: `o-${x.d}`, lifecycle_status: x.s })) } }),
}));
vi.mock('../EventChoice', () => ({ useEventChoice: () => ev() }));
vi.mock('../r4Notices', () => ({ confirmationOf: () => null, HomeNotices: () => null, RemovedToast: () => null, useNoPageRedirect: () => ({ loading: false, to: null }) }));
import { R4EventsMatch } from '../R4EventsMatch';

const row = () => ({ id: 'a', name: 'Bachata Fridays', lifecycle: 'live', kind: h.kind, status: { key: 'live', past: false, label: 'Live' }, next: h.next, nextTime: '9pm', nextStart: '21:00', place: null, upcoming: h.upcoming, publicEventRef: 'a', cover: 'x' });
const ev = () => ({ today: '2026-12-11', page: { id: 'o1', role: 'owner', series: [] }, loading: false, error: false, noPage: false, retry: () => {}, eventId: null, event: null, choose: () => {}, rows: [row()] as unknown[] });
afterEach(() => { cleanup(); h.on = false; h.upcoming = 3; h.kind = 'weekly'; h.next = { date: '2026-12-11', status: 'scheduled' }; h.shared = []; });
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
  it('flag on: share caption skips a cancelled first night', async () => {
    h.on = true; h.dates = [{ d: '2026-12-11', s: 'cancelled' }, { d: '2026-12-18', s: 'scheduled' }, { d: '2026-12-25', s: 'scheduled' }];
    ui();
    fireEvent.click(screen.getByTestId('r4me-share'));
    await waitFor(() => expect(h.shared).toHaveLength(1));
    expect(h.shared[0]).toContain('18');
    expect(h.shared[0]).not.toContain('11 Dec');
  });
  it('flag on: share with every coming night cancelled leaves the date empty', async () => {
    h.on = true; h.dates = [{ d: '2026-12-11', s: 'cancelled' }, { d: '2026-12-18', s: 'cancelled' }, { d: '2026-12-25', s: 'cancelled' }];
    ui();
    fireEvent.click(screen.getByTestId('r4me-share'));
    await waitFor(() => expect(h.shared).toHaveLength(1));
    expect(h.shared[0]).toMatch(/^Bachata Fridays, \./);
  });
  it('flag on: a lone one-off row with a cancelled night says Cancelled', () => {
    h.on = true; h.kind = 'oneoff'; h.upcoming = 1; h.dates = []; h.next = { date: '2026-12-18', status: 'cancelled' };
    ui();
    const r = screen.getByTestId('r4-event-row');
    expect(r.textContent).toContain('18');
    expect(r.textContent).toContain('Cancelled');
    expect(r.textContent).not.toContain('Dec');
  });
  it('flag on: a lone one-off row that is not cancelled keeps its month', () => {
    h.on = true; h.kind = 'oneoff'; h.upcoming = 1; h.dates = []; h.next = { date: '2026-12-18', status: 'scheduled' };
    ui();
    const r = screen.getByTestId('r4-event-row');
    expect(r.textContent).toContain('Dec');
    expect(r.textContent).not.toContain('Cancelled');
  });
});
