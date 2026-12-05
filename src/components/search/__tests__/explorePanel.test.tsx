// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, act, renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

type Ev = { id: string; name: string; poster_url: string | null; city_slug: string; event_type: string; start_time: string; category: string; derived_level: string | null; is_ended?: boolean };

const h = vi.hoisted(() => ({
  flags: { navV2: false, searchExplore: true, searchV5: true, searchV6: false, searchV7: false },
  mobile: true,
  db: { events: [] as Ev[], fail: false, failResultsOnly: false },
  rpc: vi.fn(),
  click: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => h.mobile }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london-gb' }) }));
vi.mock('@/hooks/useSearchDiscoveryRows', () => ({ useSearchDiscoveryRows: () => ({ data: { people: [], events: [] }, isLoading: false }) }));
vi.mock('@/hooks/usePublicSearch', () => ({
  usePublicSearch: (q: string) => ({ results: [], isLoading: false, hasQuery: q.trim().length > 0, term: q.trim() }),
  usePublicSearchFull: () => ({ results: [], isLoading: false, isError: false, refetch: () => undefined }),
}));
vi.mock('../DiscoveryPanel', () => ({ DiscoveryPanel: () => <div>DiscoveryPanelStub</div> }));
vi.mock('@/lib/searchClickTelemetry', () => ({ recordSearchResultClick: h.click }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc } }));
vi.mock('react-router-dom', async (orig) => ({ ...(await orig<typeof import('react-router-dom')>()), useNavigate: () => h.navigate }));

import { SearchOverlay } from '../SearchOverlay';
import { useSearchResults } from '@/hooks/useSearchResults';
import {
  EMPTY_EXPLORE, groupByDay, hasAnyLevel, pillsFor, removePill, showButton, toSearchOpts, toggleStyle, toggleType, whenRange,
  type ExploreState,
} from '../explore/exploreFilters';

const ev = (i: number, over: Partial<Ev> = {}): Ev => ({
  id: `e${i}`, name: `Night ${i}`, poster_url: `https://x/p${i}.jpg`, city_slug: 'london-gb', event_type: 'event',
  start_time: `2026-12-${String(10 + (i % 15)).padStart(2, '0')}T21:30:00+00:00`, category: i % 2 ? 'party' : 'class', derived_level: null, ...over,
});

function fakeRpc(fn: string, args: Record<string, unknown>) {
  if (h.db.fail || (h.db.failResultsOnly && (args.p_section_limit as number) > 8)) return Promise.resolve({ data: null, error: { message: 'boom' } });
  const cats = args.p_category as string[] | null;
  const all = h.db.events.filter((e) => !e.is_ended && (!cats || cats.includes(e.category)));
  return Promise.resolve({ data: { query: '', events: all.slice(0, Math.max(Math.min((args.p_section_limit as number) ?? 12, 50), 1)), event_count: all.length }, error: null, fn });
}

let qc: QueryClient;
function mount(onClose = vi.fn()) {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const utils = render(<QueryClientProvider client={qc}><MemoryRouter><SearchOverlay open onClose={onClose} /></MemoryRouter></QueryClientProvider>);
  return { onClose, ...utils };
}
const go = () => screen.getByTestId('explore-go') as HTMLButtonElement;
const v8Calls = () => h.rpc.mock.calls.filter((c) => c[0] === 'search_public_v8');

beforeEach(() => {
  h.flags.navV2 = false; h.flags.searchExplore = true; h.mobile = true;
  h.db.events = Array.from({ length: 5 }, (_, i) => ev(i + 1));
  h.db.fail = false; h.db.failResultsOnly = false;
  h.rpc.mockReset(); h.rpc.mockImplementation(fakeRpc);
  h.click.mockReset(); h.navigate.mockReset();
  window.matchMedia = window.matchMedia || ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList);
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

// ---------------------------------------------------------------- pure helpers
describe('exploreFilters (pure)', () => {
  it.each([
    ['loading', 'loading', 9, 'Show events', false],
    ['error', 'error', 0, 'Show events', false],
    ['zero', 'ready', 0, 'No events match', true],
    ['one', 'ready', 1, 'Show 1 event', false],
    ['many', 'ready', 42, 'Show 42 events', false],
  ] as const)('count button: %s', (_n, status, n, label, disabled) => {
    const b = showButton(status, n);
    expect(b.label).toBe(label);
    expect(b.disabled).toBe(disabled);
    expect(b.reason !== null).toBe(disabled);
  });

  it('pills follow the picks and each one removes itself', () => {
    let s: ExploreState = toggleStyle(toggleType(toggleType({ ...EMPTY_EXPLORE, level: 'mixed', when: 'weekend', allCities: true }, 'party'), 'festival'), 'Kizomba');
    expect(pillsFor(s).map((p) => p.label)).toEqual(['Mixed', 'Party', 'Festival', 'Kizomba', 'This weekend', 'All cities']);
    for (const p of pillsFor(s)) s = removePill(s, p.id);
    expect(s).toEqual(EMPTY_EXPLORE);
    expect(pillsFor(EMPTY_EXPLORE)).toEqual([]);
  });

  it('type tiles split into genre (categories) and shape (formats)', () => {
    const o = toSearchOpts(toggleType(toggleType(EMPTY_EXPLORE, 'workshop'), 'course'));
    expect(o).toMatchObject({ explore: true, categories: ['workshop'], formats: ['course'], levels: [], dateFrom: null, dateTo: null });
    expect(o.citySlugOverride).toBeUndefined();
    expect(toSearchOpts({ ...EMPTY_EXPLORE, allCities: true }).citySlugOverride).toBe('all');
    expect(toSearchOpts({ ...EMPTY_EXPLORE, level: 'strong' }).levels).toEqual(['strong']);
  });

  // London days, 12:00 UTC. 2026-12-02 Wed, 12-05 Sat, 12-06 Sun.
  it.each([
    ['weekend from a Wednesday', 'weekend', '2026-12-02T12:00:00Z', '2026-12-04', '2026-12-06'],
    ['weekend on a Saturday keeps today', 'weekend', '2026-12-05T12:00:00Z', '2026-12-05', '2026-12-06'],
    ['weekend on a Sunday', 'weekend', '2026-12-06T12:00:00Z', '2026-12-06', '2026-12-06'],
    ['next 7 days', 'week', '2026-12-05T12:00:00Z', '2026-12-05', '2026-12-11'],
    ['this month (December)', 'month', '2026-12-05T12:00:00Z', '2026-12-05', '2026-12-31'],
    ['this month (Feb)', 'month', '2027-02-10T12:00:00Z', '2027-02-10', '2027-02-28'],
    ['upcoming', 'upcoming', '2026-12-05T12:00:00Z', null, null],
  ] as const)('when range: %s', (_n, when, now, from, to) => {
    expect(whenRange({ ...EMPTY_EXPLORE, when }, new Date(now))).toEqual({ from, to });
  });

  it('Pick dates: a past From is clamped to today (London); a future From is kept', () => {
    const now = new Date('2026-12-05T12:00:00Z');
    const base = { ...EMPTY_EXPLORE, when: 'dates' as const };
    expect(whenRange({ ...base, dateFrom: '2026-11-01', dateTo: '2026-12-20' }, now)).toEqual({ from: '2026-12-05', to: '2026-12-20' });
    expect(whenRange({ ...base, dateFrom: null, dateTo: '2026-12-20' }, now)).toEqual({ from: '2026-12-05', to: '2026-12-20' });
    expect(whenRange({ ...base, dateFrom: '2026-12-12', dateTo: null }, now)).toEqual({ from: '2026-12-12', to: null });
    expect(whenRange(base, now)).toEqual({ from: null, to: null });
  });

  it('Pick dates with no dates adds no pill; with dates the range label uses an en dash', () => {
    expect(pillsFor({ ...EMPTY_EXPLORE, when: 'dates' })).toEqual([]);
    const [p] = pillsFor({ ...EMPTY_EXPLORE, when: 'dates', dateFrom: '2026-12-12', dateTo: '2026-12-14' });
    expect(p.label).toContain('\u2013');
  });

  it('London rollover: 00:30 GMT on the 6th is already the 6th', () => {
    expect(whenRange({ ...EMPTY_EXPLORE, when: 'week' }, new Date('2026-12-06T00:30:00Z')).from).toBe('2026-12-06');
  });

  it('day groups: Tonight, Tomorrow, then dates; ended series dropped', () => {
    const now = new Date('2026-12-05T12:00:00Z');
    const g = groupByDay([
      ev(1, { start_time: '2026-12-05T21:30:00+00:00' }) as never,
      ev(2, { start_time: '2026-12-05T23:00:00+00:00' }) as never,
      ev(3, { start_time: '2026-12-06T20:00:00+00:00' }) as never,
      ev(4, { start_time: '2026-12-09T20:00:00+00:00' }) as never,
      ev(5, { is_ended: true }) as never,
    ], now);
    expect(g.map((x) => [x.label, x.sub, x.events.length])).toEqual([
      ['Tonight', 'Sat 5 Dec', 2], ['Tomorrow', 'Sun 6 Dec', 1], ['Wed 9 Dec', null, 1],
    ]);
  });

  it.each([
    ['every probe event unrated', [{ derived_level: null }, { derived_level: null }], false],
    ['one rated', [{ derived_level: null }, { derived_level: 'mixed' }], true],
    ['no events', [], false],
  ])('level row: %s', (_n, events, shown) => { expect(hasAnyLevel(events)).toBe(shown); });
});

// ---------------------------------------------------------------- hook
describe('useSearchResults explore option', () => {
  const wrap = (c: QueryClient) => ({ children }: { children: ReactNode }) => <QueryClientProvider client={c}>{children}</QueryClientProvider>;

  it('flag-off path: key and RPC unchanged, empty query does not run', async () => {
    const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderHook(() => useSearchResults('', 'london-gb'), { wrapper: wrap(c) });
    renderHook(() => useSearchResults('salsa', 'london-gb'), { wrapper: wrap(c) });
    await waitFor(() => expect(h.rpc).toHaveBeenCalledTimes(1));
    expect(h.rpc.mock.calls[0][0]).toBe('search_public_v5');
    expect(c.getQueryCache().getAll().map((q) => q.queryKey)).toEqual([
      ['search-results', '', 'london-gb', false, null, null, null, null, null, null, true],
      ['search-results', 'salsa', 'london-gb', false, null, null, null, null, null, null, true],
    ]);
  });

  it('explore: v8 on an empty query, explore tail, event_count passed through', async () => {
    const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { result } = renderHook(() => useSearchResults('', 'london-gb', { explore: true, categories: ['party'] }), { wrapper: wrap(c) });
    await waitFor(() => expect(result.current.data?.event_count).toBe(3));
    expect(h.rpc.mock.calls[0][0]).toBe('search_public_v8');
    expect(h.rpc.mock.calls[0][1]).toMatchObject({ p_query: '', p_city_slug: 'london-gb', p_section_limit: 8, p_include_past: false, p_category: ['party'] });
    expect(c.getQueryCache().getAll()[0].queryKey).toContain('explore');
  });
});

// ---------------------------------------------------------------- overlay
describe('SearchOverlay + Explore', () => {
  it.each([
    ['flag OFF, phone', false, true],
    ['flag ON, computer', true, false],
  ])('%s: today’s overlay, no Explore and no v8 call', async (_n, flag, mobile) => {
    h.flags.searchExplore = flag; h.mobile = mobile;
    mount();
    expect(screen.getByText('DiscoveryPanelStub')).toBeTruthy();
    expect(screen.queryByTestId('explore-filters')).toBeNull();
    expect(screen.getByLabelText('Close search')).toBeTruthy();
    expect(v8Calls()).toHaveLength(0);
  });

  it('flag ON phone: opens clean, keyboard closed, count shown, Level hidden when unrated', async () => {
    mount();
    expect(screen.getByTestId('explore-filters')).toBeTruthy();
    expect(document.activeElement).not.toBe(screen.getByRole('combobox'));
    expect(go().textContent).toBe('Show events');
    await waitFor(() => expect(go().textContent).toBe('Show 5 events'));
    expect(screen.queryByText('Level')).toBeNull();
    for (const t of ['Party', 'Class', 'Workshop', 'Masterclass', 'Festival', 'Course', 'Bachata Sensual', 'Upcoming', 'This weekend', 'Next 7 days', 'This month', 'London']) expect(screen.getByText(t)).toBeTruthy();
    expect(screen.getByText('Teachers').closest('a')?.getAttribute('href')).toBe('/teachers');
    expect(screen.getByText('DJs').closest('a')?.getAttribute('href')).toBe('/djs');
    expect(screen.getByText('Organisers').closest('a')?.getAttribute('href')).toBe('/organisers');
    expect(screen.queryByText('Venues')).toBeNull();
    expect(screen.queryByText('Cities')).toBeNull();
  });

  it('Level row shows when one probe event is rated', async () => {
    h.db.events[2].derived_level = 'mixed';
    mount();
    await waitFor(() => expect(screen.getByText('Level')).toBeTruthy());
    expect(screen.getByText('Beginner')).toBeTruthy();
  });

  it('picks change the button after one debounced request; 0 disables with reason; Reset', async () => {
    mount();
    await waitFor(() => expect(go().textContent).toBe('Show 5 events'));
    const before = v8Calls().length;
    fireEvent.click(screen.getByText('Party'));
    fireEvent.click(screen.getByText('Class'));
    fireEvent.click(screen.getByText('Class'));
    expect(go().textContent).toBe('Show events');
    await waitFor(() => expect(go().textContent).toBe('Show 3 events'));
    expect(v8Calls().length - before).toBe(1);
    fireEvent.click(screen.getByText('Workshop'));
    fireEvent.click(screen.getByText('Party'));
    await waitFor(() => expect(go().textContent).toBe('No events match'));
    expect(go().disabled).toBe(true);
    expect(screen.getByTestId('explore-reason').textContent).toBe('Try removing a filter.');
    fireEvent.click(screen.getByText('Reset'));
    await waitFor(() => expect(go().textContent).toBe('Show 5 events'));
  });

  it('one event: "Show 1 event"; count error: "Show events" still opens results', async () => {
    h.db.events = [ev(1)];
    mount();
    await waitFor(() => expect(go().textContent).toBe('Show 1 event'));
    cleanup();
    h.db.fail = true;
    mount();
    await waitFor(() => expect(v8Calls().length).toBeGreaterThan(0));
    await new Promise((r) => setTimeout(r, 20));
    expect(go().textContent).toBe('Show events');
    expect(go().disabled).toBe(false);
    fireEvent.click(go());
    expect(screen.getByTestId('explore-results')).toBeTruthy();
    await waitFor(() => expect(screen.getByText('Could not load events')).toBeTruthy());
    h.db.fail = false;
    fireEvent.click(screen.getByText('Retry'));
    await waitFor(() => expect(screen.getByText('1 event')).toBeTruthy());
  });

  it('results: heading, pills, grid by day, poster/no poster, tap records + navigates', async () => {
    h.db.events[0].poster_url = null;
    mount();
    fireEvent.click(screen.getByText('Party'));
    await waitFor(() => expect(go().textContent).toBe('Show 3 events'));
    fireEvent.click(go());
    await waitFor(() => expect(screen.getByText('3 events')).toBeTruthy());
    expect(v8Calls().some((c) => c[1].p_section_limit === 50)).toBe(true);
    const grid = screen.getByTestId('explore-grid');
    expect(grid.querySelectorAll('button').length).toBe(3);
    expect(grid.querySelectorAll('img').length).toBe(2); // e1 has no poster: gradient only
    expect(screen.getByLabelText('Remove Party')).toBeTruthy();
    fireEvent.click(screen.getByText('Night 1'));
    expect(h.click).toHaveBeenCalledWith(expect.objectContaining({ kind: 'event', id: 'e1', position: 1, source: 'explore', query: 'Party' }));
    expect(h.navigate).toHaveBeenCalledWith('/event/e1', { replace: true });
  });

  it('removing the last pill shows all upcoming; empty results offer Reset', async () => {
    mount();
    fireEvent.click(screen.getByText('Party'));
    await waitFor(() => expect(go().textContent).toBe('Show 3 events'));
    fireEvent.click(go());
    await waitFor(() => expect(screen.getByText('3 events')).toBeTruthy());
    fireEvent.click(screen.getByLabelText('Remove Party'));
    await waitFor(() => expect(screen.getByText('5 events')).toBeTruthy());
    h.db.events = [];
    await act(async () => { await qc.invalidateQueries(); });
    await waitFor(() => expect(screen.getByText('No events match')).toBeTruthy());
    expect(screen.getByText('Reset filters')).toBeTruthy();
  });

  it('over 50: one request capped at 50, a "Showing the first 50 of N" line, no Show more', async () => {
    h.db.events = Array.from({ length: 230 }, (_, i) => ev(i + 1));
    mount();
    await waitFor(() => expect(go().textContent).toBe('Show 230 events'));
    fireEvent.click(go());
    await waitFor(() => expect(screen.getByTestId('explore-grid').querySelectorAll('button').length).toBe(50));
    expect(screen.getByText('Showing the first 50 of 230. Add a filter to narrow it down.')).toBeTruthy();
    expect(screen.queryByText('Show more')).toBeNull();
    expect(v8Calls().every((c) => (c[1].p_section_limit as number) <= 50)).toBe(true);
  });

  it('level row probe checks all 50 events: only the 9th rated, row visible', async () => {
    h.db.events = Array.from({ length: 12 }, (_, i) => ev(i + 1, i === 8 ? { derived_level: 'mixed' } : {}));
    mount();
    await waitFor(() => expect(screen.getByText('Mixed')).toBeTruthy());
  });

  it('city Change: all cities is a pill and sends p_city_slug null', async () => {
    mount();
    fireEvent.click(screen.getByText('Change'));
    expect(screen.getByText('All cities')).toBeTruthy();
    await waitFor(() => expect(v8Calls().some((c) => c[1].p_city_slug === null)).toBe(true));
  });

  it('Back order: results -> filters (picks kept) -> close; phone Back does the same', async () => {
    const { onClose } = mount();
    fireEvent.click(screen.getByText('Party'));
    fireEvent.click(go());
    expect(screen.getByTestId('explore-results')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Back to filters'));
    expect(screen.getByTestId('explore-filters')).toBeTruthy();
    expect(screen.getByText('Party').closest('button')?.getAttribute('aria-pressed')).toBe('true');
    // Phone Back from results.
    fireEvent.click(go());
    const pushes = vi.spyOn(window.history, 'pushState');
    act(() => { window.dispatchEvent(new PopStateEvent('popstate')); });
    expect(screen.getByTestId('explore-filters')).toBeTruthy();
    expect(pushes).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    act(() => { window.dispatchEvent(new PopStateEvent('popstate')); });
    expect(onClose).toHaveBeenCalledTimes(1);
    pushes.mockRestore();
  });

  it('closing drops picks: reopening starts clean', async () => {
    mount();
    fireEvent.click(screen.getByText('Party'));
    cleanup();
    mount();
    expect(screen.getByText('Party').closest('button')?.getAttribute('aria-pressed')).toBe('false');
  });

  it('typed search still works with the flag on, and picks survive it', async () => {
    mount();
    fireEvent.click(screen.getByText('Party'));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'salsa' } });
    expect(screen.getByText(/Search all for/)).toBeTruthy();
    expect(screen.getByTestId('explore-filters').className).toContain('hidden');
    fireEvent.click(screen.getByLabelText('Clear search'));
    // Clearing keeps the box focused: the Recent list shows, Explore stays mounted (hidden) until blur.
    fireEvent.blur(screen.getByRole('combobox'));
    expect(screen.getByTestId('explore-filters').className).not.toContain('hidden');
    expect(screen.getByText('Party').closest('button')?.getAttribute('aria-pressed')).toBe('true');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'salsa' } });
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
    expect(h.navigate).not.toHaveBeenCalled();
    expect(screen.getByTestId('search-enter-results')).toBeTruthy();
  });
});
