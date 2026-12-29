// @vitest-environment jsdom
/** /venues on real row shapes: the page, its states, the address, and Back. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { Outlet, RouterProvider, createMemoryRouter } from 'react-router-dom';
import { installJsdomPolyfills } from '../../../../tests/client/jsdomPolyfills';
import { ScrollToTop } from '@/components/ScrollToTop';

const h = vi.hoisted(() => ({ fetch: vi.fn(), submit: vi.fn() }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: null }) }));
vi.mock('@/lib/seo', () => ({ useSeo: () => {}, buildSeoForRoute: () => ({}) }));
vi.mock('@/lib/featureFlags', async (orig) => ({ flags: { ...(await orig<typeof import('@/lib/featureFlags')>()).flags, organisersDirectory: true } }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.submit }));
vi.mock('@/services/venuePublicService', () => ({ fetchPublicVenuesList: h.fetch }));

import Venues from '@/pages/Venues';

const LONG = 'Marigold Social Club and Rooftop Terrace at the Old Market';
const venue = (id: string, over: Record<string, unknown> = {}) => ({
  id, slug: id, name: `Venue ${id}`, cover_image: `https://x.test/${id}.jpg`, city_name: 'London', postcode: 'SE11 5HL',
  nearest_station: 'Vauxhall', nearest_station_minutes: 5, nearest_station_mode: 'metro', day_pattern: [], next_event_iso: null, next_event_name: null, ...over,
});
const on = (date: string, time: string | null, name = `Night ${date}`) => ({ week_events: [{ date, time, name }] });
const ROWS = [
  venue('tonight', on('2026-12-28', '20:00')),
  venue('tba', { ...on('2026-12-28', null), nearest_station: null }),
  venue('two', { week_events: [{ date: '2026-12-29', time: '21:00', name: 'Late' }, { date: '2026-12-29', time: '18:00', name: 'Early' }] }),
  venue('fest', { week_events: ['2026-12-30', '2026-12-31', '2027-01-01'].map((date) => ({ date, time: '12:00', name: 'Festival' })) }),
  venue('long', { name: LONG, ...on('2027-01-02', '20:00', 'Midweek Bachata with live percussion and guests') }),
  venue('far', { postcode: 'W6 9YD', day_pattern: ['Thursday'], next_event_iso: '2027-01-14 19:30:00', next_event_name: 'Far Night' }),
  venue('last', on('2027-01-03', '20:00')),
  venue('quiet', { cover_image: null, nearest_station_minutes: null }),
  venue('nopost', { postcode: null, next_event_iso: '2026-12-27 22:00:00', next_event_name: 'Ran past midnight' }),
  venue('leeds', { city_name: 'Leeds', ...on('2026-12-28', '20:00') }),
];

let visits = 0;
function mount(at = '/venues') {
  const [pathname, search] = at.split('?');
  const router = createMemoryRouter([{ element: <><ScrollToTop /><Outlet /></>, children: [
    { path: '/venues', element: <Venues /> }, { path: '/city/:slug/venues', element: <Venues /> }, { path: '*', element: <p>Other page</p> },
  ] }], { initialEntries: [{ pathname, search: search ? `?${search}` : '', key: `visit-${++visits}` }] });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return { router, client, ...render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>) };
}
const link = (id: string) => [...document.querySelectorAll<HTMLElement>(`a[href="/venue-entity/${id}"]`)];
const shows = (el: Element) => !el.closest('[hidden]');
const shown = () => [...document.querySelectorAll('.vl-card')].filter(shows).map((a) => a.getAttribute('href')!.slice(14));
const search = (r: { state: { location: { search: string } } }) => r.state.location.search;

beforeEach(() => {
  installJsdomPolyfills();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date('2026-12-28T12:00:00Z'));
  h.fetch.mockReset().mockResolvedValue(ROWS);
  h.submit.mockReset();
  Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true });
  window.scrollTo = vi.fn((_x: number, y: number) => { (window as { scrollY: number }).scrollY = y; window.dispatchEvent(new Event('scroll')); }) as never;
});
afterEach(() => { cleanup(); onlineManager.setOnline(true); vi.useRealTimers(); });

describe('/venues list', () => {
  it('all of tonight, then the first five; the rest and the quiet venues are in the page but hidden, with no photo', async () => {
    mount();
    await screen.findByText('Coming up');
    expect(shown()).toEqual(['tba', 'tonight', 'two', 'fest', 'fest', 'fest', 'long']);
    for (const id of ['last', 'far', 'quiet', 'nopost']) {
      expect(link(id)).toHaveLength(1);
      expect(shows(link(id)[0])).toBe(false);
      expect(link(id)[0].querySelector('img')).toBeNull();
    }
    expect(link('leeds')).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Show more venues' }));
    expect(shown().slice(-2)).toEqual(['last', 'far']);
    expect(link('last')[0].querySelector('img')?.getAttribute('loading')).toBe('lazy');
    expect(screen.queryByRole('button', { name: 'Show more venues' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Quiet venues' }));
    expect(shows(link('quiet')[0]) && shows(link('nopost')[0])).toBe(true);
  });
  it('the first two photos load at once, the rest lazily', async () => {
    mount();
    await screen.findByText('Coming up');
    expect([...document.querySelectorAll('.vl-card img')].map((i) => i.getAttribute('loading'))).toEqual(['eager', 'eager', 'lazy', 'lazy', 'lazy', 'lazy', 'lazy']);
  });
  it('card words: earlier of two events, no time yet, long name, walk line only with a station', async () => {
    mount();
    await screen.findByText('Coming up');
    expect(link('two')[0].textContent).toContain('Early');
    expect(link('two')[0].textContent).toContain('5 minutes walk to Vauxhall station');
    expect(link('tba')[0].querySelector('.vl-ton')?.textContent).toBe('Tonight');
    expect(link('tonight')[0].querySelector('.vl-ton')?.textContent).toMatch(/^Tonight.*from 20:00$/);
    expect(link('tba')[0].querySelector('.wk')).toBeNull();
    expect(link('quiet')[0].textContent).toContain('Near Vauxhall station');
    expect(screen.getByText(LONG)).toBeTruthy();
  });
  it('tonight link, three cards, small links', async () => {
    mount();
    await screen.findByText('Coming up');
    const hrefs = (box: Element) => [...box.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(screen.getByRole('link', { name: /on tonight/ }).getAttribute('href')).toBe('/tonight');
    expect(hrefs(document.querySelector('.vl-strip')!)).toEqual(['/dancers', '/djs', '/organisers']);
    expect(hrefs(document.querySelector('.vl-small')!)).toEqual(['/teachers', '/vendors', '/videographers']);
  });
});

describe('area and date', () => {
  it('tap picks, tap again clears, both kept in the address', async () => {
    const { router } = mount();
    const west = await screen.findByRole('button', { name: 'West London' });
    fireEvent.click(west);
    await waitFor(() => expect(search(router)).toBe('?area=West'));
    fireEvent.click(screen.getByRole('button', { name: 'Thursday 31 Dec' }));
    await waitFor(() => expect(search(router)).toBe('?area=West&date=2026-12-31'));
    expect(screen.getByText('Usually dances Thursdays')).toBeTruthy();
    expect(screen.getByText('Next event Thu 14 Jan')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Thursday 31 Dec' }));
    fireEvent.click(screen.getByRole('button', { name: 'West London' }));
    await waitFor(() => expect(search(router)).toBe(''));
  });
  it('an address with both opens on them; Clear drops both', async () => {
    const { router } = mount('/venues?area=South&date=2026-12-31');
    await screen.findByRole('heading', { name: /^Thursday/ });
    expect(shown()).toEqual(['fest']);
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    await waitFor(() => expect(search(router)).toBe(''));
  });
  it.each(['2026-12-27', '2027-01-04', 'junk'])('date=%s in the address is ignored', async (date) => {
    mount(`/venues?date=${date}`);
    await screen.findByText('Coming up');
    expect(document.querySelector('.vl-day.on')).toBeNull();
  });
});

describe('pinned date strip', () => {
  it.each([[0, '60px'], [46, '106px']])('sits under the header and a %spx section row', async (navHeight, top) => {
    const nav = document.body.appendChild(Object.assign(document.createElement('nav'), { id: 'app-nav' }));
    Object.defineProperty(nav, 'offsetHeight', { value: navHeight });
    mount();
    await screen.findByText('Coming up');
    expect(document.querySelector<HTMLElement>('body > .vl-pinned')?.style.top).toBe(top);
    nav.remove();
  });

  it('follows the header up when the phone nav row 2 hides, and down when it returns', async () => {
    const realMatch = window.matchMedia;
    window.matchMedia = ((q: string) => ({ ...realMatch(q), matches: q === '(max-width: 767.98px)' })) as typeof window.matchMedia;
    mount();
    await screen.findByText('Coming up');
    const top = () => document.querySelector<HTMLElement>('body > .vl-pinned')?.style.top;
    act(() => { document.documentElement.classList.add('nv3-hidden'); });
    await waitFor(() => expect(top()).toBe('48px'));
    act(() => { document.documentElement.classList.remove('nv3-hidden'); });
    await waitFor(() => expect(top()).toBe('60px'));
    window.matchMedia = realMatch;
  });
});

describe('other states', () => {
  it('another city: its venues, no areas, its own tonight link', async () => {
    mount('/city/leeds-gb/venues');
    await screen.findByText('Coming up');
    expect(shown()).toEqual(['leeds']);
    expect(document.querySelector('.vl-chips')).toBeNull();
    expect(document.body.textContent).not.toContain('London');
    expect(screen.getByRole('link', { name: /on tonight/ }).getAttribute('href')).toBe('/city/leeds-gb/tonight');
  });
  it('failed: Try again loads, and the area and date are still chosen', async () => {
    h.fetch.mockRejectedValueOnce(new Error('no'));
    const { router } = mount('/venues?area=South&date=2026-12-31');
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    await screen.findByRole('heading', { name: /^Thursday/ });
    expect(search(router)).toBe('?area=South&date=2026-12-31');
  });
  it('offline from the start: says it could not load, not a skeleton or an empty city', async () => {
    onlineManager.setOnline(false);
    mount();
    expect(await screen.findByText(/load venues/)).toBeTruthy();
    expect(h.fetch).not.toHaveBeenCalled();
  });
  it('a failed refresh keeps the list on screen', async () => {
    const { client } = mount();
    await screen.findByText('Coming up');
    h.fetch.mockRejectedValueOnce(new Error('no'));
    await act(() => client.refetchQueries({ queryKey: ['venues-directory'] }));
    expect(screen.getByText('Coming up')).toBeTruthy();
  });
  it('empty London', async () => {
    h.fetch.mockResolvedValue([]);
    mount();
    expect(await screen.findByText('No venues listed in London yet.')).toBeTruthy();
  });
  it('empty city: Tell us opens the form; a second tap while sending sends nothing; an error keeps the words', async () => {
    mount('/city/bristol-gb/venues');
    await screen.findByText('Coming soon');
    fireEvent.click(screen.getByRole('button', { name: 'Tell us' }));
    const form = (await screen.findByLabelText('Your name')).closest('form')!;
    const [name, phone, url] = [...form.querySelectorAll('input')];
    fireEvent.change(name, { target: { value: 'Ana' } });
    fireEvent.change(phone, { target: { value: '0700' } });
    fireEvent.change(url, { target: { value: 'https://x.test/e' } });
    let answer!: (v: unknown) => void;
    h.submit.mockReturnValue(new Promise((r) => { answer = r; }));
    const send = within(form).getByRole('button');
    fireEvent.click(send);
    await waitFor(() => expect(h.submit).toHaveBeenCalledTimes(1));
    expect((send as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(send);
    await act(async () => answer({ data: { ok: false, error: 'rate_limited' }, error: null }));
    expect(h.submit).toHaveBeenCalledTimes(1);
    expect(h.submit.mock.calls[0][1].p_payload.section).toBe('venue_detail');
    expect(within(form).getByRole('alert')).toBeTruthy();
    expect(name.value).toBe('Ana');
  });
});

describe('Back', () => {
  const scrollTo = (y: number) => { (window as { scrollY: number }).scrollY = y; fireEvent.scroll(window); };
  async function leave() {
    const m = mount('/venues?area=South');
    fireEvent.click(await screen.findByRole('button', { name: /Quiet venues/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Show more venues' }));
    scrollTo(900);
    fireEvent.click(link('quiet')[0]);
    await screen.findByText('Other page');
    expect(window.scrollY).toBe(0);
    return m;
  }
  const isOpen = () => shows(link('quiet')[0]);

  it('returns to the position, Show more and the open Quiet list', async () => {
    const { router } = await leave();
    await act(() => router.navigate(-1));
    expect(window.scrollY).toBe(900);
    expect(isOpen()).toBe(true);
    expect(screen.queryByRole('button', { name: 'Show more venues' })).toBeNull();
    expect(search(router)).toBe('?area=South');
  });
  it('waits for the rows when they have to load again', async () => {
    const { router, client } = await leave();
    client.clear();
    let answer!: (v: unknown) => void;
    h.fetch.mockReturnValue(new Promise((r) => { answer = r; }));
    await act(() => router.navigate(-1));
    fireEvent.scroll(window);
    expect(window.scrollY).toBe(0);
    await act(async () => { answer(ROWS); await vi.advanceTimersByTimeAsync(20); });
    expect(window.scrollY).toBe(900);
  });
  it('a new visit starts at the top with the lists closed', async () => {
    const { router } = await leave();
    await act(() => router.navigate('/venues?area=South'));
    expect(window.scrollY).toBe(0);
    expect(isOpen()).toBe(false);
  });
});
