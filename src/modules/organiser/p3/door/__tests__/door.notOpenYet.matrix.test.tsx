// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nightNotOpenYet, type ListedNight } from '@/lib/doorNight';

const ws = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/modules/organiser/shared/runCommands', () => ({ useEventWorkspace: () => ws.current }));
vi.mock('../data', async (orig) => ({
  ...(await orig<typeof import('../data')>()),
  fetchDoorList: vi.fn(async () => ({ result: 'ok', rows: [], truncated: false, inCount: 0, totalCount: 0, loadedAt: 0 })),
}));
import { DoorScreen } from '../DoorScreen';

const NOW = new Date('2027-01-01T12:00:00Z');
const night = (id: string, date: string, runs = true): ListedNight => ({ id, date, start: `${date}T19:30:00+00:00`, runs });
const OPEN = { festival: false, hasMore: false };

describe('nightNotOpenYet', () => {
  it.each([
    ['next night days away', [night('a', '2027-01-05')], OPEN, 'a'],
    ['a night is on today', [night('a', '2027-01-01'), night('b', '2027-01-08')], OPEN, null],
    ['cancelled night skipped', [night('a', '2027-01-01', false), night('b', '2027-01-08')], OPEN, 'b'],
    ['every night over', [night('a', '2026-12-01')], OPEN, null],
    ['no dates', [], OPEN, null],
    ['night at the edge of a cut-off page', [night('a', '2027-01-05')], { festival: false, hasMore: true }, null],
    ['festival already running', [night('a', '2026-12-30'), night('b', '2027-01-05')], { festival: true, hasMore: false }, null],
    ['festival not started', [night('a', '2027-01-05')], { festival: true, hasMore: false }, 'a'],
  ] as const)('%s', (_n, nights, o, want) => expect(nightNotOpenYet([...nights], o, NOW)?.id ?? null).toBe(want));
});

const read = (date: string, timezone: string | null = null) => ({
  isPending: false, fetchStatus: 'idle',
  data: {
    series: { name: 'Made-up Night', format: 'weekly', timezone }, hasMore: false,
    dates: [{ id: 'a', occurrence_date: date, materialised_start_utc: `${date}T19:30:00+00:00`, lifecycle_status: 'scheduled' }],
  },
});
const client = new QueryClient();
const tree = () => (
  <QueryClientProvider client={client}>
    <MemoryRouter initialEntries={['/events/ser-1/door']}><Routes><Route path="/events/:seriesId/door" element={<DoorScreen r4 />} /></Routes></MemoryRouter>
  </QueryClientProvider>
);
const show = () => render(tree());

describe('live door screen before the night', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NOW); });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it('days before: says when check-in opens, with no scan, code box or list', () => {
    ws.current = read('2027-01-05');
    show();
    expect(screen.getByTestId('door-not-open').textContent).toBe('NOT OPEN YETCheck in opens on Tue 5 January.');
    expect(screen.queryByTestId('door-tab-scan')).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByTestId('door-back')).toBeTruthy();
  });
  it('on the night: the door as before', () => {
    ws.current = read('2027-01-01');
    show();
    expect(screen.queryByTestId('door-not-open')).toBeNull();
    expect(screen.getByTestId('door-tab-scan')).toBeTruthy();
  });
  it('Mumbai: open once the night\u2019s day has started there, while London would still wait', () => {
    vi.setSystemTime(new Date('2027-01-01T20:00:00Z'));
    ws.current = read('2027-01-02', 'Asia/Kolkata');
    show();
    expect(screen.queryByTestId('door-not-open')).toBeNull();
  });
  it('New York: not open yet while London is already on the day', () => {
    vi.setSystemTime(new Date('2027-01-02T02:00:00Z'));
    ws.current = read('2027-01-02', 'America/New_York');
    show();
    expect(screen.getByTestId('door-not-open').textContent).toContain('Sat 2 January');
  });
  it('a failed event read: the door as before', () => {
    ws.current = { isPending: false, fetchStatus: 'idle', isError: true, data: undefined };
    show();
    expect(screen.getByTestId('door-tab-scan')).toBeTruthy();
  });
  it('event read still loading: no scanner yet', () => {
    ws.current = { isPending: true, fetchStatus: 'fetching', data: undefined };
    show();
    expect(screen.getByTestId('door-loading')).toBeTruthy();
    expect(screen.queryByTestId('door-tab-scan')).toBeNull();
    expect(screen.getByTestId('door-back')).toBeTruthy();
  });
  it('a retry after a failed read never takes the open scanner away', () => {
    ws.current = { isPending: false, fetchStatus: 'idle', isError: true, data: undefined };
    const view = show();
    const tab = screen.getByTestId('door-tab-scan');
    ws.current = { isPending: true, fetchStatus: 'fetching', data: undefined };
    view.rerender(tree());
    expect(screen.getByTestId('door-tab-scan')).toBe(tab);
  });
});
