// @vitest-environment jsdom
/** Pick date through the real useMapList, list, sheet and map card: only the data, the map canvas and the taps are stubs. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';

const h = vi.hoisted(() => ({
  geo: { status: 'idle', reason: null, coords: null as null | { lat: number; lng: number }, accuracy: null, canRetry: true, request: vi.fn(), clear: vi.fn() },
  map: vi.fn(), tap: vi.fn(), fests: [] as object[],
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  const on = ['homePolish', 'homeFeedLook', 'homeOneRow', 'homeFestivalRows', 'nearMe'];
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => on.includes(k as string) || t[k as keyof typeof t] }) };
});
vi.mock('@/hooks/useGeolocation', () => ({ useGeolocation: () => h.geo }));
vi.mock('@/hooks/useUpcomingFestivalsGlobal', () => ({ useUpcomingFestivalsGlobal: () => ({ data: h.fests }) }));
vi.mock('@/lib/homeTaps', () => ({ recordHomeTap: h.tap, listenHomeTaps: () => () => {} }));
vi.mock('../EventMap', () => ({ default: (p: object) => { h.map(p); return null; } }));

import HomeMapCard from '../HomeMapCard';
import HomeMapShell from '../HomeMapShell';
import { CityMapScreen } from '../CityMapScreen';
import { AllEventsList } from '../cards/AllEventsList';
import { useMapList } from '../useMapList';
import type { MapEvent } from '../mapTypes';
import { installJsdomPolyfills } from '../../../../tests/client/jsdomPolyfills';

const today = '2026-12-28';
const ev = (id: string, date: string, o: Partial<MapEvent> = {}): MapEvent => ({
  occurrence_id: id, event_id: id, name: id, cover_image_url: null, venue_name: `at ${id}`, area: null, city_slug: 'london-gb',
  lat: 51.5, lng: -0.1, instance_date: date, start_time: `${date} 20:00:00+00`, end_time: `${date} 23:00:00+00`, type: 'standard',
  has_party: true, has_class: false, class_start: null, class_end: null, party_start: null, party_end: null, created_at: null,
  updated_at: null, freshness_kind: null, is_cancelled: false, cancellation_reason_label: null, ...o,
} as MapEvent);
const rows = [
  ev('Monday Social', today),
  ev('Wed Social', '2026-12-30', { lat: 51.6 }),
  ev('Wed Off', '2026-12-30', { lat: 51.7, is_cancelled: true }),
  ev('Bristol Fest', '2026-12-30', { type: 'festival', city_slug: 'bristol-gb', lat: 51.4, lng: -2.6 }),
];

let state: ReturnType<typeof useMapList>;
// Hands the hook's state out of a render; a direct assignment there fails the hook lint.
const grab = (s: ReturnType<typeof useMapList>) => {
  state = s;
};
const Home = ({ events, city, feed, onRetry }: { events: MapEvent[]; city: string; feed?: 'loading' | 'error'; onRetry?: () => void }) => {
  grab(useMapList(events, { citySlug: city, today }));
  const l = useLocation();
  return (
    <>
      <output data-testid="at">{l.search}</output>
      <HomeMapCard state={state} cityName="London" citySlug={city} />
      <AllEventsList state={state} showSearchEmpty feed={feed} onRetry={onRetry} />
    </>
  );
};
const show = (at = '/', props: Partial<Parameters<typeof Home>[0]> = {}) =>
  render(<MemoryRouter initialEntries={[at]}><Home events={rows} city="london-gb" {...props} /></MemoryRouter>);
/** The day in the address is applied one tick after the first paint. */
const showDay = async (...a: Parameters<typeof show>) => {
  const r = show(...a);
  await act(async () => {});
  return r;
};
const sheet = () => screen.queryByRole('dialog', { name: 'Pick a date' });
const at = () => screen.getByTestId('at').textContent;
const pick = async (name: string) => {
  fireEvent.click(within(sheet() as HTMLElement).getByRole('button', { name }));
  await waitFor(() => expect(sheet()).toBeNull());
  // The router applies the new address just after the sheet goes.
  await screen.findByText(name, { selector: '.hm-poster-word' });
};
const lastMap = () => h.map.mock.calls.at(-1)?.[0] as { visible: string[]; nearFit: { venues: { lat: number }[] } | null };

beforeEach(() => {
  installJsdomPolyfills();
  Object.assign(h.geo, { status: 'idle', coords: null });
  vi.clearAllMocks();
  localStorage.clear();
  window.history.replaceState(null, '');
});
afterEach(cleanup);

describe('Pick date', () => {
  it('filters the list and the pins, names the day, keeps other address values; All clears', async () => {
    show('/?utm=x');
    fireEvent.click(screen.getByText('Pick date'));
    await pick('Wed 30 Dec');
    expect(at()).toBe('?utm=x&day=2026-12-30');
    expect(screen.queryByText('Monday Social')).toBeNull();
    expect(screen.getByText('Wed Social')).toBeTruthy();
    expect(screen.getByText('Bristol Fest')).toBeTruthy();
    // A night that is off stays in the list but gets no pin (P828).
    expect([...lastMap().visible]).toEqual(['Wed Social']);
    expect(screen.getByText('1 on Wed 30 Dec \u00b7 1 venue')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Open the full map/ }).getAttribute('href')).toBe('/city/london-gb/map?day=2026-12-30');
    expect(h.tap.mock.calls.filter(([k]) => k === 'date_picked')).toHaveLength(1);
    fireEvent.click(screen.getByText('Wed 30 Dec', { selector: '.hm-poster-word' }));
    expect(sheet()).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(sheet()).toBeNull());
    fireEvent.click(screen.getByText('All'));
    await waitFor(() => expect(at()).toBe('?utm=x'));
    expect(screen.getByText('Monday Social')).toBeTruthy();
  });
  it.each(['Escape', 'Close', 'backdrop', 'Back'])('%s closes the sheet and leaves no history entry', async (how) => {
    show();
    const before = window.history.state;
    fireEvent.click(screen.getByText('Pick date'));
    expect(window.history.state?.dateSheet).toBe(true);
    if (how === 'Escape') fireEvent.keyDown(window, { key: 'Escape' });
    if (how === 'Close') fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    if (how === 'backdrop') fireEvent.click((sheet() as HTMLElement).parentElement as HTMLElement);
    if (how === 'Back') act(() => window.history.back());
    await waitFor(() => expect(sheet()).toBeNull());
    expect(window.history.state).toEqual(before);
    expect(at()).toBe('');
  });
  it('days without events cannot be picked; the arrows stop at today and today+90', () => {
    show();
    fireEvent.click(screen.getByText('Pick date'));
    const btn = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
    expect([btn('Tue 29 Dec').disabled, btn('Wed 30 Dec').disabled, btn('Previous month').disabled]).toEqual([true, false, true]);
    for (let i = 0; i < 3; i++) fireEvent.click(btn('Next month'));
    expect(screen.getByText('March 2027')).toBeTruthy();
    expect(btn('Next month').disabled).toBe(true);
  });
  it('clears Near me and cancels a location request in flight', async () => {
    h.geo.status = 'loading';
    show();
    fireEvent.click(screen.getByText('Near me'));
    await screen.findByText(/^Finding/);
    fireEvent.click(screen.getByText('Pick date'));
    await pick('Wed 30 Dec');
    expect(h.geo.clear).toHaveBeenCalled();
    expect(screen.getByText('Near me').getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText('Wed 30 Dec', { selector: '.hm-poster-word' }).getAttribute('aria-pressed')).toBe('true');
  });
});

describe('the address', () => {
  it('a day in it opens on that day', async () => {
    await showDay('/?day=2026-12-30');
    expect(screen.queryByText('Monday Social')).toBeNull();
  });
  it.each(['2026-12-27', '2026-02-31', 'x'])('%s means All', async (d) => {
    await showDay(`/?day=${d}`);
    expect(screen.getByText('Monday Social')).toBeTruthy();
    expect(screen.getByText('All').getAttribute('aria-pressed')).toBe('true');
  });
  it('is not read in the first render, which must match the server', async () => {
    const { renderToString } = await import('react-dom/server');
    const html = renderToString(<MemoryRouter initialEntries={['/?day=2026-12-30']}><Home events={rows} city="london-gb" /></MemoryRouter>);
    expect(html).toContain('Monday Social');
    expect(html).toContain('Pick date');
    expect(html).not.toContain('?day=2026-12-30"');
  });
});

describe('nothing to show', () => {
  it('a day with nothing: says so, and Show all dates clears it', async () => {
    await showDay('/?day=2027-01-05');
    expect(screen.getByText('Nothing on Tue 5 Jan')).toBeTruthy();
    fireEvent.click(screen.getByText('Show all dates'));
    await screen.findByText('Monday Social');
  });
  it('B1: a search with a day picked is not a dead end', async () => {
    await showDay('/?day=2026-12-30');
    act(() => state.setQ('Monday'));
    expect(screen.getByText('No events match your search.')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Filter and sort events' })).toBeTruthy();
    fireEvent.click(screen.getByText('Search all dates'));
    await screen.findByText('Monday Social');
  });
  it('a new city keeps the row, with Coming soon under it', async () => {
    show('/', { events: [], city: 'bristol-gb' });
    expect(screen.getByText('Pick date')).toBeTruthy();
    expect(await screen.findByText('Coming soon')).toBeTruthy();
  });
  it('feed loading: no day can be tapped. Feed failed: Try again', () => {
    const { unmount } = show('/', { events: [], feed: 'loading' });
    fireEvent.click(screen.getByText('Pick date'));
    expect((screen.getByRole('button', { name: 'Wed 30 Dec' }) as HTMLButtonElement).disabled).toBe(true);
    unmount();
    const onRetry = vi.fn();
    show('/', { events: [], feed: 'error', onRetry });
    fireEvent.click(screen.getByText('Pick date'));
    const box = within(sheet() as HTMLElement);
    expect(box.getByText('Could not load dates')).toBeTruthy();
    fireEvent.click(box.getByText('Try again'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

it('search under All finds festivals in other cities, and the desktop count is the rows shown', () => {
  const fest = ['2027-01-02', '2027-01-03'].map((d) => ev(`f${d}`, d, { event_id: 'f', name: 'Leeds Fest', type: 'festival', city_slug: 'leeds-gb' }));
  const Shell = () => {
    grab(useMapList([...rows, ...fest], { citySlug: 'london-gb', today }));
    return <HomeMapShell state={state} cityName="London" citySlug={null} />;
  };
  const { container } = render(<MemoryRouter><Shell /></MemoryRouter>);
  expect(screen.queryByText('Leeds Fest')).toBeNull();
  act(() => state.setQ('fest'));
  expect(container.querySelectorAll('.hm-look-row')).toHaveLength(2);
  expect(container.textContent).toMatch(/2 (matches|results|events match)|2 match/);
});

it('the "today" chip agrees with the list: a cancelled night and another city are not counted', () => {
  show('/', { events: [ev('Off', today, { is_cancelled: true }), ev('Fest', today, { type: 'festival', city_slug: 'leeds-gb' }), rows[1]] });
  expect(screen.getByText(/^Nothing on today \u00b7 /)).toBeTruthy();
  // The computer layout's big date (hidden below 1024px by CSS, which jsdom ignores) repeats the count.
  expect(screen.getByText('0 events', { ignore: '.hm-bigdate *' })).toBeTruthy();
});

it('B3: Near me frames only venues the map is drawing', async () => {
  Object.assign(h.geo, { status: 'granted', coords: { lat: 51.5, lng: -0.1 } });
  show();
  act(() => state.setQ('Wed Social'));
  expect(lastMap().nearFit?.venues.map((v) => v.lat)).toEqual([51.6]);
});

it('the menu links are counted from home', () => {
  render(<MemoryRouter><MenuOnHome /></MemoryRouter>);
  fireEvent.click(screen.getByText('to parties'));
  fireEvent.click(screen.getByText('to classes'));
  fireEvent.click(screen.getByText('footer parties'));
  expect(h.tap.mock.calls.map(([k]) => k).filter((k) => /^menu_/.test(k))).toEqual(['menu_parties', 'menu_classes']);
});
const MenuOnHome = () => {
  grab(useMapList(rows, { citySlug: 'london-gb', today }));
  const stay = (e: React.MouseEvent) => e.preventDefault();
  return (
    <>
      <HomeMapShell state={state} cityName="London" citySlug={null} />
      <div role="dialog" aria-label="Menu"><a href="/parties" onClick={stay}>to parties</a><a href="/classes" onClick={stay}>to classes</a></div>
      <a href="/parties" onClick={stay}>footer parties</a>
    </>
  );
};

it.each([['?day=2026-12-28&from=later', true], ['?day=2026-12-28', false]])('the big map %s: says it shows ten days = %s', (search, says) => {
  render(
    <MemoryRouter initialEntries={[`/city/london-gb/map${search}`]}>
      <CityMapScreen emptyTown={false} emptyText="" emptyLabel="" emptyHref="/" days={[{ key: today, top: 'Today', bottom: '28 Dec', empty: false }]} dayKey={today} onDay={() => {}} status="1 place" map={null} card={null} hint="" />
    </MemoryRouter>,
  );
  expect(!!screen.queryByText('The map shows the next 10 days')).toBe(says);
});

it('a cancelled row keeps its fade: the slide-in never ends on full opacity', () => {
  const css = readFileSync(resolve(__dirname, '../homeMap.css'), 'utf8');
  expect(css).toMatch(/@keyframes hm-row-in \{ from \{[^}]*\} to \{ transform: none \} \}/);
  show();
  expect(screen.getByText('Wed Off').closest('.hm-look-row')?.className).toContain('opacity-60');
});
