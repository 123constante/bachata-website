// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const share = vi.hoisted(() => vi.fn());
const f = vi.hoisted(() => ({ organiserMatchMyEvents: false }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
vi.mock('../../dash/shareLinks', async (orig) => ({ ...(await orig<typeof import('../../dash/shareLinks')>()), shareText: share }));
vi.mock('../../tickets/data', () => ({ organiserOfSeries: () => null }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserLookEvents' ? true : k === 'organiserMatchMyEvents' ? f.organiserMatchMyEvents : (t as Record<string | symbol, unknown>)[k]) }) };
});
import { R4Events } from '../R4Events';

const ev = { today: '2026-12-11', page: { id: 'o1', role: 'owner', series: [] }, loading: false, error: false, noPage: false, retry: () => {}, eventId: null, event: null, choose: () => {}, rows: [] as unknown[] };
vi.mock('../EventChoice', () => ({ useEventChoice: () => ev }));
vi.mock('../r4Notices', () => ({ confirmationOf: () => null, HomeNotices: () => null, RemovedToast: () => null, useNoPageRedirect: () => ({ loading: false, to: null }) }));

const row = (id: string, name: string, date: string, upcoming: number, extra = {}) => ({ id, name, lifecycle: 'live', kind: upcoming > 1 ? 'weekly' : 'one', status: { key: 'live', past: false, label: 'Live' }, next: { date, status: 'scheduled' }, nextTime: '9pm', nextStart: '21:00', place: null, upcoming, publicEventRef: id, cover: 'x', ...extra });
const wrap = () => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><R4Events /></MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); share.mockReset(); f.organiserMatchMyEvents = false; ev.rows = []; });

describe('organiserMatchMyEvents', () => {
  it('flag off: the old Events DOM', () => {
    ev.rows = [row('a', 'Bachata Fridays', '2026-12-18', 3)];
    const { container } = wrap();
    expect(container.querySelector('[data-me]')).toBeNull();
    expect(screen.getByTestId('r4-events-card')).toBeTruthy();
  });
  it('flag on: chips, Edit every Friday, tiles, Next party, Share', () => {
    f.organiserMatchMyEvents = true;
    ev.rows = [row('a', 'Bachata Fridays', '2026-12-11', 3), row('b', 'Sunday Social', '2026-12-13', 2), row('c', 'Christmas Social', '2026-12-19', 1)];
    wrap();
    const chips = screen.getAllByTestId('r4me-chip').map((x) => x.textContent);
    expect(chips).toEqual(['Fridays', 'Sundays']);
    expect(screen.getByText('Edit every Friday')).toBeTruthy();
    expect(screen.getByText('Or one event')).toBeTruthy();
    expect(screen.getByText('Next party')).toBeTruthy();
    expect(screen.getByText('Christmas Social')).toBeTruthy();
    fireEvent.click(screen.getByText('Sundays'));
    expect(screen.getByText('Edit every Sunday')).toBeTruthy();
    fireEvent.click(screen.getByTestId('r4me-share'));
    expect(share).toHaveBeenCalled();
  });
  it('draft: Draft pill and Put it live instead of Share', () => {
    f.organiserMatchMyEvents = true;
    ev.rows = [row('a', 'Bachata Fridays', '2026-12-11', 3, { lifecycle: 'draft', status: { key: 'draft', past: false, label: 'Draft' } }), row('b', 'Sunday Social', '2026-12-13', 2)];
    wrap();
    expect(screen.getByText('Draft')).toBeTruthy();
    expect(screen.getByText('Put it live')).toBeTruthy();
    expect(screen.queryByTestId('r4me-share')).toBeNull();
  });
  it('one one-off event: no chips, Share, one row', () => {
    f.organiserMatchMyEvents = true;
    ev.rows = [row('c', 'Winter social', '2026-12-19', 1)];
    wrap();
    expect(screen.queryByTestId('r4me-chips')).toBeNull();
    expect(screen.getByText('Sat 19 Dec')).toBeTruthy();
    expect(screen.getByTestId('r4me-share')).toBeTruthy();
  });
  it('no events: says so and offers + New event', () => {
    f.organiserMatchMyEvents = true;
    wrap();
    expect(screen.getByText('No events yet.')).toBeTruthy();
    expect(screen.getByText('+ New event')).toBeTruthy();
  });
  it('hides the Settings link bar on the flag-on screen', () => {
    expect(readFileSync(join(__dirname, '..', 'r4EventsMatch.css'), 'utf8')).toMatch(/\.r4me \.p3-grace-bar \{ display: none; \}/);
  });
});
