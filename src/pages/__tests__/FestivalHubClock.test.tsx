// @vitest-environment jsdom
/** /festivals redraws once a minute at most, not every second, and still catches up. Both looks. */
import { Profiler, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { installJsdomPolyfills } from '../../../tests/client/jsdomPolyfills';
import { FESTIVALS_LIST_QUERY_KEY } from '@/lib/festivalsList';

const h = vi.hoisted(() => ({ flags: {} as Record<string, boolean> }));
vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ rpc: async () => ({ data: [], error: null }) }) }));
vi.mock('@/lib/listImpressions', () => ({ useListImpressions: () => () => () => {} }));
vi.mock('@/lib/goingCheckin', () => ({ GOING_CHECKIN_ENABLED: true }));
vi.mock('@/pages/festivalHubNights', () => ({
  festivalNightQueryKey: (id: string) => ['night', id],
  fetchFestivalNight: async () => null,
}));
// The going row decides "ended" from the clock it is handed, so show that clock.
vi.mock('@/pages/FestivalHubGoing', () => ({
  FestivalGoing: ({ now }: { now: Date | null }) => <span data-testid="going-now">{now?.toISOString() ?? 'none'}</span>,
}));

import FestivalHub from '../FestivalHub';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

let commits = 0;

const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

const setVisibility = async (state: 'hidden' | 'visible') => {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
};

const show = async (nowIso: string, grid: boolean) => {
  h.flags.festivalCardGrid = grid;
  installJsdomPolyfills();
  vi.useFakeTimers({ now: new Date(nowIso) });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(FESTIVALS_LIST_QUERY_KEY, [
    { id: 'f1', name: 'Fest', city: 'London', date: '2027-05-01', start_time: null, poster_url: null, end_date: '2027-05-01' },
  ]);
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Profiler id="hub" onRender={() => { commits += 1; }}><FestivalHub /></Profiler>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await tick(1100);
};

const clock = () => screen.getByTestId('going-now').textContent;

describe.each([
  ['poster grid', true, 'Tomorrow', 'Today'],
  ['old list', false, '0d 1h', 'Now!'],
] as const)('FestivalHub clock, %s', (_look, grid, before, after) => {
  it('does not redraw during 10 quiet seconds', async () => {
    await show('2027-04-30T12:00:00Z', grid);
    commits = 0;
    for (let i = 0; i < 10; i += 1) await tick(1000);
    expect(commits).toBe(0);
  });

  it('moves the clock on after a minute', async () => {
    await show('2027-04-30T12:00:00Z', grid);
    expect(clock()).toBe('2027-04-30T12:00:00.000Z');
    await tick(60_000);
    expect(clock()).toBe('2027-04-30T12:01:00.000Z');
  });

  it('turns over at London midnight and then drops the finished festival', async () => {
    await show('2027-04-30T22:00:00Z', grid);
    expect(screen.getByText(before)).toBeTruthy();
    await tick(61 * 60_000);
    expect(screen.getByText(after)).toBeTruthy();
    await tick(24 * 60 * 60_000);
    expect(screen.queryByText('Fest')).toBeNull();
  });

  it('stops while the tab is hidden and catches up on return', async () => {
    await show('2027-04-30T22:00:00Z', grid);
    await tick(60_000);
    await setVisibility('hidden');
    // Same London day, so a clock that moved here could only be the minute timer.
    vi.setSystemTime(new Date('2027-04-30T22:30:00Z'));
    await tick(5 * 60_000);
    expect(clock()).toBe('2027-04-30T22:01:00.000Z');
    await setVisibility('visible');
    expect(clock()).toBe('2027-04-30T22:35:00.000Z');
  });
});
