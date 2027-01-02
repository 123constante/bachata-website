// @vitest-environment jsdom
// Cities S3: the visitor's guessed city on "/", and the nearby view of a town with nothing on.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { createMemoryRouter, MemoryRouter, RouterProvider, useNavigate } from 'react-router-dom';

type Answer = { data: unknown; error: unknown };
const h = vi.hoisted(() => ({
  nearby: null as unknown as (args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>,
  calls: [] as { fn: string; args: Record<string, unknown> }[],
  active: false, user: null as { id: string } | null, chunkFails: false, map: [] as unknown[],
  tellUs: null as unknown as () => Promise<{ data: unknown; error: unknown }>,
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async (fn: string, args: Record<string, unknown>) => {
    h.calls.push({ fn, args });
    if (fn === 'is_valid_city_slug') return { data: h.active, error: null };
    if (fn === 'submit_listing_request_v1') return h.tellUs();
    return fn === 'city_nearby_v1' ? h.nearby(args) : { data: null, error: { message: 'no signal' } };
  },
}));
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: async () => ({ rpc: () => ({ range: async () => ({ data: [], error: null }) }) }),
}));
vi.mock('@/integrations/supabase/eventRpcs', () => ({ getCalendarEvents: async () => [], getMapEvents: async () => h.map }));
vi.mock('@/lib/lazyWithRetry', async (original) => {
  const real = await original<typeof import('@/lib/lazyWithRetry')>();
  return { ...real, safeDynamicImport: (f: () => Promise<unknown>) => (h.chunkFails ? Promise.reject(new Error('no signal')) : f()) };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, authStatus: 'ready' }) }));
vi.mock('@/components/HomeAnnounceBanner', () => ({ default: () => null }));
vi.mock('@/components/JoinAsk', () => ({ default: () => null }));
vi.mock('@/modules/home-map/HomeMapShell', () => ({ default: () => <p>feed</p> }));
const dots = vi.hoisted(() => [] as unknown[][]);
vi.mock('leaflet', () => {
  const layer = { addTo: () => layer, on: () => layer };
  const map = {
    attributionControl: { setPrefix: () => {} }, fitBounds: () => {}, setView: () => {}, remove: () => {},
    getSize: () => ({ x: 370, y: 232 }), latLngToContainerPoint: () => ({ x: 10, y: 10 }),
  };
  return { default: { map: () => map, tileLayer: () => layer, latLngBounds: () => ({}), divIcon: () => ({}), marker: () => layer, polyline: () => layer,
    circleMarker: (at: unknown[]) => { dots.push(at); return layer; } } };
});

import { CityProvider } from '@/contexts/CityContext';
import { cityNearby, isRealCitySlug, type CityNearby } from '@/lib/cityValidity';
import { NearbyPage, loadNearbyHome } from '@/pages/Index';
import type HomeRoute from '../../../../app/routes/home';
import { loader, meta } from '../../../../app/routes/home';
import { geoServerTiming } from '../../../../workers/geo';
import { festivalDates } from '../NearbyView';
import { OpenSavedCity, resetNearby, SCRIPT } from '../openSavedCity';

const near = (slug: string, name: string, km: number | null, week: number | null = 2) =>
  ({ slug, name, country_name: 'United Kingdom', country_code: 'GB', lat: 52, lng: -1, events_next_7d: week, km });
const fest = (id: string, extra: Record<string, unknown> = {}) => ({
  id, name: `Fest ${id}`, city_name: 'Budapest', country_name: 'Hungary', lat: 47.5, lng: 19, km: 1900,
  start_date: '2027-02-26', end_date: '2027-02-28', poster_url: null, ...extra,
});
const madrid = { slug: 'madrid-es', name: 'Madrid', country_name: 'Spain', country_code: 'ES', lat: 40.42, lng: -3.7 };
const answer = (extra: Record<string, unknown> = {}) =>
  ({ city: null, has_events_90d: false, near: [near('london-gb', 'London', 1264, 19), near('birmingham-gb', 'Birmingham', 1350, 1)], festivals: [fest('a')], ...extra }) as unknown as CityNearby;
const ok = (data: unknown) => async (): Promise<Answer> => ({ data, error: null });

const WAIT = 'data-city-wait';
const root = document.documentElement;
const MADRID = { country: 'ES', city: 'Madrid', lat: 40.4, lng: -3.7 };
const landOn = (guess: object | null, entry: Record<string, unknown> = {}) => {
  const serverTiming = guess ? [{ name: 'geo', description: encodeURIComponent(JSON.stringify(guess)) }] : [];
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type: 'navigate', redirectCount: 0, serverTiming, ...entry }] as never);
  new Function(SCRIPT)();
  return root.getAttribute(WAIT);
};
const Away = () => { const go = useNavigate(); return <button onClick={() => go(-1)}>back</button>; };
const home = () => {
  const go = vi.fn();
  const page = <CityProvider><OpenSavedCity go={go} load={loadNearbyHome} nearby={(f) => <NearbyPage {...f} />}><p>London home</p></OpenSavedCity></CityProvider>;
  const router = createMemoryRouter([{ path: '/', element: page }, { path: '*', element: <Away /> }]);
  render(<RouterProvider router={router} />);
  return { go, router };
};

beforeEach(() => {
  Object.assign(h, { nearby: ok(answer()), calls: [], active: false, user: null, chunkFails: false, map: [] });
  dots.length = 0;
  localStorage.clear(); sessionStorage.clear(); resetNearby(); root.removeAttribute(WAIT);
  delete (window as { __cityGuess?: unknown }).__cityGuess;
  delete (window as { __cityDoc?: unknown }).__cityDoc;
  window.history.replaceState(null, '', '/');
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

describe('reading the guess', () => {
  it('waits only for a guess far from London', () => {
    expect(landOn(MADRID)).toBe('guess');
    root.removeAttribute(WAIT);
    expect(landOn(null)).toBeNull();
    expect(landOn({ country: 'GB', city: 'Croydon', lat: 51.37, lng: -0.1 })).toBeNull();
    expect(landOn({ country: 'ES', city: 'Madrid' })).toBeNull();
  });
  it('a saved city wins and the guess is never read', () => {
    localStorage.setItem('activeCitySlug', 'bristol-gb');
    expect(landOn(MADRID)).toBe('');
    root.removeAttribute(WAIT);
    localStorage.setItem('activeCitySlug', 'london-gb');
    expect(landOn(MADRID)).toBeNull();
    expect((window as { __cityGuess?: unknown }).__cityGuess).toBeUndefined();
  });
  it('a crawler gets no guess, so London', () => {
    const header = geoServerTiming({ country: 'US', city: 'Mountain View', latitude: '37.4', longitude: '-122.1' }, 'Mozilla/5.0 (compatible; Googlebot/2.1)');
    expect(header).toBeNull();
    expect(landOn(header as null)).toBeNull();
  });
  it('a London link, arriving as a redirect or Back, stays London', () => {
    expect(landOn(MADRID, { redirectCount: 1 })).toBeNull();
    expect(landOn(MADRID, { type: 'back_forward' })).toBeNull();
  });
  it('reload, Back and a finished sign-up return to the nearby view', () => {
    sessionStorage.setItem('nearbyAt', 'default');
    expect(landOn(MADRID, { type: 'back_forward' })).toBe('guess');
    root.removeAttribute(WAIT);
    expect(landOn(MADRID, { redirectCount: 1 })).toBeNull();
    window.history.replaceState(null, '', '/?nearby=1');
    expect(landOn(MADRID, { redirectCount: 1 })).toBe('guess');
    root.removeAttribute(WAIT);
    localStorage.setItem('activeCitySlug', 'bristol-gb');
    expect(landOn(MADRID, { redirectCount: 1 })).toBeNull();
  });
  it.each(['pointerdown', 'wheel', 'touchmove', 'keydown'])('%s ends the wait', (type) => {
    landOn(MADRID);
    window.dispatchEvent(new Event(type));
    expect(root.hasAttribute(WAIT)).toBe(false);
  });
});

describe('"/" with a guess', () => {
  it('opens the home of a guessed city with events, saves nothing, and never shows London on the way', async () => {
    h.nearby = ok(answer({ city: { ...madrid, slug: 'bristol-gb' }, has_events_90d: true }));
    vi.useFakeTimers();
    landOn(MADRID);
    const { go } = home();
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(go).toHaveBeenCalledWith('/city/bristol-gb');
    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
    expect(root.getAttribute(WAIT)).toBe('leaving');
    expect(localStorage.getItem('activeCitySlug')).toBeNull();
    expect(h.calls).toEqual([{ fn: 'city_nearby_v1', args: { p_slug: null, p_lat: 40.4, p_lng: -3.7 } }]);
  });
  it('shows the nearby view for a town with nothing on; Back from a page returns to it', async () => {
    landOn(MADRID);
    const { go, router } = home();
    await screen.findByText('London, United Kingdom');
    expect(screen.getAllByText('Madrid').length).toBeGreaterThan(0);
    expect(screen.queryByText('London home')).toBeNull();
    await waitFor(() => expect(root.hasAttribute(WAIT)).toBe(false));
    expect(go).not.toHaveBeenCalled();
    expect(localStorage.getItem('activeCitySlug')).toBeNull();
    fireEvent.click(screen.getByText('Fest a'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/festival/a'));
    fireEvent.click(screen.getByText('back'));
    await screen.findByText('London, United Kingdom');
  });
  it('sign-up goes out and comes back to the nearby view; a plain move to "/" is London', async () => {
    landOn(MADRID);
    const { router } = home();
    fireEvent.click(await screen.findByText('Create free profile'));
    await waitFor(() => expect(router.state.location.pathname + router.state.location.search).toBe('/auth?mode=signup&returnTo=%2F%3Fnearby%3D1'));
    // The phone dropped the tab meanwhile: only storage is left, and this page load never drew "/".
    resetNearby();
    delete (window as { __cityDoc?: unknown }).__cityDoc;
    await act(async () => { await router.navigate('/?nearby=1'); });
    expect(screen.queryByText('London home')).toBeNull();
    await act(async () => { await router.navigate('/parties'); });
    await act(async () => { await router.navigate('/'); });
    expect(screen.getByText('London home')).toBeTruthy();
  });
  it('Back after the next page was reloaded still shows the nearby view', async () => {
    sessionStorage.setItem('nearbyAt', 'default');
    sessionStorage.setItem('nearbyFound', JSON.stringify({ data: answer(), guess: { city: 'Madrid', code: 'ES', country: 'Spain', lat: 40.4, lng: -3.7 } }));
    home();
    await screen.findByText('London, United Kingdom');
  });
  it('sign-up finished in another tab: loads "/" again for the guess; never over a saved city', async () => {
    const { go, router } = home();
    await act(async () => { await router.navigate('/parties'); });
    await act(async () => { await router.navigate('/?nearby=1'); });
    expect(go).toHaveBeenCalledWith('/?nearby=1');
    root.removeAttribute(WAIT);
    localStorage.setItem('activeCitySlug', 'bristol-gb');
    await act(async () => { await router.navigate('/parties'); });
    await act(async () => { await router.navigate('/?nearby=1'); });
    expect(go).toHaveBeenCalledTimes(1);
  });
  it('a London page clears an old mark, so its reload stays London', async () => {
    sessionStorage.setItem('nearbyAt', 'default');
    expect(landOn(MADRID, { redirectCount: 1 })).toBeNull();
    home();
    await waitFor(() => expect(sessionStorage.getItem('nearbyAt')).toBeNull());
    expect(screen.getByText('London home')).toBeTruthy();
  });
  it('tapping a city saves it and opens it', async () => {
    landOn(MADRID);
    const { router } = home();
    fireEvent.click(await screen.findByText('Birmingham, United Kingdom'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/city/birmingham-gb'));
    expect(localStorage.getItem('activeCitySlug')).toBe('birmingham-gb');
  });
  it('after 2 s it is London, and a late answer changes nothing', async () => {
    let late: (a: Answer) => void = () => {};
    h.nearby = () => new Promise((r) => { late = r; });
    vi.useFakeTimers();
    landOn(MADRID);
    const { go } = home();
    await act(async () => { await vi.advanceTimersByTimeAsync(1900); });
    expect(root.getAttribute(WAIT)).toBe('guess');
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    expect(root.hasAttribute(WAIT)).toBe(false);
    await act(async () => { late({ data: answer({ city: madrid, has_events_90d: true }), error: null }); await vi.advanceTimersByTimeAsync(10); });
    expect(go).not.toHaveBeenCalled();
    expect(screen.getByText('London home')).toBeTruthy();
  });
  it.each<[string, () => Promise<Answer>]>([
    ['the RPC is missing or there is no signal', async () => ({ data: null, error: { message: 'missing' } })],
    ['an empty answer', ok(null)],
    ['London itself', ok(answer({ city: { ...madrid, slug: 'london-gb' }, has_events_90d: true }))],
  ])('%s: London, no spinner', async (_name, reply) => {
    h.nearby = reply;
    landOn(MADRID);
    const { go } = home();
    await waitFor(() => expect(root.hasAttribute(WAIT)).toBe(false));
    expect(screen.getByText('London home')).toBeTruthy();
    expect(go).not.toHaveBeenCalled();
  });
});

describe('/city/<slug>', () => {
  type Loaded = { nearby?: CityNearby; checkedCitySlug?: string };
  const load = async (slug: string) => ((await loader({ params: { slug }, request: new Request(`https://x.test/city/${slug}`) } as never)) as unknown as { data: Loaded }).data;
  const robots = (data: unknown) => (meta({ data, params: {}, matches: [] } as never) as { name?: string }[]).filter((t) => t.name === 'robots');

  it('a town with nothing on: nearby data, noindex, and server HTML that names it', async () => {
    h.nearby = ok(answer({ city: madrid }));
    const data = await load('madrid-es');
    expect(data.nearby?.city?.name).toBe('Madrid');
    expect(data.checkedCitySlug).toBe('madrid-es');
    expect(robots(data)).toHaveLength(1);
    // A fresh copy, as on a server: the view's code is never loaded there.
    vi.resetModules();
    const { default: Route } = await import('../../../../app/routes/home');
    const { CityProvider: Provider } = await import('@/contexts/CityContext');
    const html = renderToString(<MemoryRouter initialEntries={['/city/madrid-es']}><Provider><Route {...({ loaderData: data, params: {} } as never as Parameters<typeof HomeRoute>[0])} /></Provider></MemoryRouter>);
    expect(html).toContain('Finding the closest bachata to');
    expect(html).toContain('Madrid');
    expect(html).not.toMatch(/not found/i);
  });
  it('a made-up or hidden slug is still not found, and so is any slug while the RPC is missing', async () => {
    h.nearby = ok(null);
    await expect(load('nowhere-xx')).rejects.toMatchObject({ status: 404 });
    h.nearby = async () => ({ data: null, error: { message: 'missing' } });
    await expect(load('madrid-es')).rejects.toMatchObject({ status: 404 });
  });
  it('a city with events is unchanged and never asks', async () => {
    h.active = true;
    h.map = [{ event_id: 'e', name: 'Night', is_cancelled: false, instance_date: '2099-01-01' }];
    const data = await load('bristol-gb');
    expect('nearby' in data).toBe(false);
    expect(robots(data)).toHaveLength(0);
    expect(h.calls.map((c) => c.fn)).toEqual(['is_valid_city_slug']);
  });
  it('a listed city: only cancelled nights is nearby, events later on is its home, a failed lookup is as before', async () => {
    h.active = true;
    h.map = [{ event_id: 'e', name: 'Night', is_cancelled: true }];
    h.nearby = ok(answer({ city: madrid }));
    expect((await load('madrid-es')).nearby).toBeTruthy();
    h.nearby = ok(answer({ city: madrid, has_events_90d: true }));
    expect((await load('madrid-es')).nearby).toBeUndefined();
    h.nearby = async () => ({ data: null, error: { message: 'down' } });
    expect((await load('madrid-es')).nearby).toBeUndefined();
  });
  it('festivals in the feed, abroad or in town, do not hide the nearby view', async () => {
    h.active = true;
    h.map = [
      { event_id: 'f', name: 'Fest abroad', format: 'festival', city_slug: 'budapest-hu', is_cancelled: false },
      { event_id: 'g', name: 'Fest here', type: 'festival', city_slug: 'madrid-es', is_cancelled: false },
    ];
    h.nearby = ok(answer({ city: madrid }));
    expect((await load('madrid-es')).nearby).toBeTruthy();
  });
  it('a lookup that hangs does not lose the city its home', async () => {
    h.active = true;
    h.nearby = () => new Promise(() => {});
    vi.useFakeTimers();
    const pending = load('leeds-gb');
    await vi.advanceTimersByTimeAsync(2600);
    const data = await pending;
    expect(data.nearby).toBeUndefined();
    expect(data.checkedCitySlug).toBe('leeds-gb');
  });
  it('the listing pages of a real empty town exist too', async () => {
    h.nearby = ok(answer({ city: madrid }));
    expect(await isRealCitySlug(' Madrid-ES ')).toBe(true);
    expect(h.calls[1].args.p_slug).toBe('madrid-es');
    h.nearby = ok([]);
    expect(await cityNearby({ slug: 'x' })).toBeNull();
  });
});

describe('the view', () => {
  const open = (data: CityNearby) => {
    const router = createMemoryRouter([{ path: '/city/madrid-es', element: <CityProvider checkedCitySlug="madrid-es"><NearbyPage data={data} /></CityProvider> }, { path: '*', element: <Away /> }], { initialEntries: ['/city/madrid-es'] });
    render(<RouterProvider router={router} />);
    return router;
  };
  it('a festival with no position: listed with no distance and no dot', async () => {
    open(answer({ city: madrid, near: [], festivals: [fest('a', { km: null, lat: null, lng: null })] }));
    await screen.findByText('Fest a');
    expect(screen.getByText('Budapest')).toBeTruthy();
    expect(screen.queryByText(/ km/)).toBeNull();
    expect(dots).toEqual([[40.42, -3.7]]);
  });
  it('nothing anywhere, and a town with no position: still says what to do', async () => {
    open(answer({ city: { ...madrid, lat: null, lng: null, country_code: null, country_name: null }, near: [near('x-gb', 'X', null, null)], festivals: [] }));
    expect(await screen.findByText('Know a night or a teacher there? Add it or tell us.')).toBeTruthy();
    expect(dots).toEqual([]);
  });
  it('no signal for the view itself: Try again, then it opens', async () => {
    vi.resetModules();
    const { NearbyPage: Page } = await import('@/pages/Index');
    const { CityProvider: Provider } = await import('@/contexts/CityContext');
    h.chunkFails = true;
    render(<MemoryRouter><Provider><Page data={answer({ city: madrid })} /></Provider></MemoryRouter>);
    const again = await screen.findByText('Try again');
    h.chunkFails = false;
    fireEvent.click(again);
    expect(await screen.findByText('Create free profile')).toBeTruthy();
  });
  it('Tell us: typed words stay after an error, and two taps send once', async () => {
    open(answer({ city: madrid }));
    fireEvent.click(await screen.findByText('Tell us'));
    const type = async (label: string, value: string) => fireEvent.change(await screen.findByLabelText(label, { exact: false }), { target: { value } });
    await type('Your name', 'Ana');
    await type('Phone', '+34 600 000 000');
    fireEvent.change(document.querySelector('input[inputmode=url]')!, { target: { value: 'https://example.com/night' } });
    let answerIt: (a: Answer) => void = () => {};
    h.tellUs = () => new Promise((r) => { answerIt = r; });
    const send = screen.getByText('Send my details');
    fireEvent.click(send);
    await waitFor(() => expect((send as HTMLButtonElement).disabled).toBe(true));
    fireEvent.click(send);
    const sent = () => h.calls.filter((c) => c.fn === 'submit_listing_request_v1');
    expect(sent()).toHaveLength(1);
    await act(async () => { answerIt({ data: null, error: { message: 'Failed to fetch' } }); });
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect((screen.getByLabelText('Your name') as HTMLInputElement).value).toBe('Ana');
  });
  it('all 40 festivals are listed', async () => {
    open(answer({ city: madrid, festivals: Array.from({ length: 40 }, (_, i) => fest(`n${i}`)) }));
    await screen.findByText('Fest n0');
    expect(screen.getAllByText(/^Fest n/)).toHaveLength(40);
  });
  it('signed in: no Create free profile; Add an event goes to the front door', async () => {
    h.user = { id: 'u' };
    const router = open(answer({ city: madrid }));
    fireEvent.click(await screen.findByText('+ Add an event'));
    expect(screen.queryByText('Create free profile')).toBeNull();
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/(add-events|start-organiser)$/));
  });
  it('sign-up comes back to this town', async () => {
    const router = open(answer({ city: madrid }));
    fireEvent.click(await screen.findByText('Create free profile'));
    await waitFor(() => expect(router.state.location.search).toBe('?mode=signup&returnTo=%2Fcity%2Fmadrid-es'));
  });
  it('writes the dates of one day, one month, two months and two years', () => {
    expect(festivalDates('2027-02-05', null)).toBe('5 Feb 2027');
    expect(festivalDates('2027-02-05', '2027-02-05')).toBe('5 Feb 2027');
    expect(festivalDates('2027-02-05', '2027-02-07')).toBe('5\u20137 Feb 2027');
    expect(festivalDates('2026-12-31', '2027-01-02')).toBe('31 Dec \u2013 2 Jan 2027');
  });
});
