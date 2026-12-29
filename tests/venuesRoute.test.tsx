// @vitest-environment jsdom
/** /venues and /city/:slug/venues as the server sends them: head, cards, search data, the London 301, hydration. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { act } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { installJsdomPolyfills } from './client/jsdomPolyfills';

const h = vi.hoisted(() => ({ fetch: vi.fn(), real: vi.fn(), stored: null as string | null }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: h.stored }) }));
vi.mock('@/services/venuePublicService', () => ({ fetchPublicVenuesList: h.fetch }));
vi.mock('@/lib/cityValidity', () => ({ isRealCitySlug: h.real }));

// Fresh for every test: InitialVisiblePageTransition remembers that a page has mounted, and a server
// render is always a first one.
let cityRoute: typeof import('../app/routes/city.venues');
let listRoute: typeof import('../app/routes/list.venues');
// The app's own client, never a plain one: it packs dehydrated data in its own format.
let makeClient: typeof import('@/App').createServerQueryClient;

const ORIGIN = 'https://www.bachatacalendar.co.uk';
// Shapes from production, 2026-12-29.
const venue = (slug: string, over: Record<string, unknown> = {}) => ({
  id: `id-${slug}`, slug, name: `Venue ${slug}`, cover_image: `https://x.test/${slug}.webp`, city_name: 'London', postcode: 'SE11 5HL',
  nearest_station: 'Vauxhall Station', nearest_station_minutes: 5, nearest_station_mode: 'metro', day_pattern: [], next_event_iso: null, next_event_name: null, week_events: [], ...over,
});
const ROWS = [
  venue('a-quiet', { cover_image: null, nearest_station: null }),
  venue('later', { next_event_iso: '2027-01-12 19:30:00', next_event_name: 'Rogue Bachata' }),
  venue('today', { week_events: [{ date: '2026-12-29', time: '19:30', name: 'Bachata Playground' }, { date: '2026-12-31', time: null, name: null }] }),
  venue('brum', { city_name: 'Birmingham', week_events: [{ date: '2026-12-31', time: '20:00', name: 'NYE Fest' }] }),
  venue('pest', { city_name: 'Budapest', nearest_station: 'Budapest', nearest_station_mode: 'airport' }),
];
const LONDON_ORDER = ['today', 'later', 'a-quiet'];

type Answer = { data: RouteData; init: { status?: number; headers: Record<string, string> } };
type RouteData = Parameters<typeof import('../app/components/VenuesRoute').VenuesRouteView>[0]['data'];
const load = (at: string): Promise<Answer> => {
  const slug = at.match(/^\/city\/([^/]+)/)?.[1];
  const args = { params: slug ? { slug } : {}, request: new Request(ORIGIN + at), context: {} } as never;
  return (slug ? cityRoute.loader(args) : listRoute.loader(args)) as never;
};
const head = (at: string, data: unknown) => {
  const slug = at.match(/^\/city\/([^/]+)/)?.[1];
  const tags = (slug ? cityRoute.meta({ params: { slug }, data } as never) : listRoute.meta({} as never)) as Array<Record<string, string>>;
  return {
    title: tags.find((t) => t.title)!.title,
    description: tags.find((t) => t.name === 'description')!.content,
    canonical: tags.find((t) => t.rel === 'canonical')!.href,
    robots: tags.find((t) => t.name === 'robots')?.content,
  };
};
function app(at: string, data: unknown) {
  const router = createMemoryRouter([
    { id: 'list', path: '/venues', Component: listRoute.default, loader: () => data },
    { id: 'city', path: '/city/:slug/venues', Component: cityRoute.default, loader: () => data },
  ], { initialEntries: [at], hydrationData: { loaderData: at.startsWith('/city') ? { city: data } : { list: data } } });
  return <QueryClientProvider client={makeClient()}><RouterProvider router={router} /></QueryClientProvider>;
}
const serve = async (at: string) => {
  const answer = await load(at);
  const html = renderToString(app(at, answer.data));
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const ld = [...doc.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent!));
  return { answer, html, doc, ld, head: head(at, answer.data) };
};
const hrefs = (doc: Document) => [...doc.querySelectorAll('a')].map((a) => a.getAttribute('href')!.replace('/venue-entity/', ''));

let root: Root | null = null;
beforeEach(async () => {
  vi.resetModules();
  h.stored = null;
  cityRoute = await import('../app/routes/city.venues');
  listRoute = await import('../app/routes/list.venues');
  makeClient = (await import('@/App')).createServerQueryClient;
  installJsdomPolyfills();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date('2026-12-29T12:00:00Z'));
  h.fetch.mockReset().mockResolvedValue(ROWS);
  h.real.mockReset().mockImplementation(async (s: string) => s === 'birmingham-gb' || s === 'leeds-gb');
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ''; vi.useRealTimers(); vi.restoreAllMocks(); });

describe('/venues server HTML', () => {
  it('one H1, every London venue once in screen order, full dates, station, photo, areas sentence', async () => {
    const { doc, html } = await serve('/venues');
    expect([...doc.querySelectorAll('h1')].map((e) => e.textContent)).toEqual(['Bachata venues in London']);
    expect(hrefs(doc)).toEqual(LONDON_ORDER);
    const card = doc.querySelector('a[href="/venue-entity/today"]')!;
    expect(card.textContent).toContain('Venue today');
    expect(card.textContent).toContain('Tuesday 29 December, 19:30: Bachata Playground');
    expect(card.textContent).toContain('Thursday 31 December: Upcoming event');
    expect(card.textContent).toContain('5 minutes walk to Vauxhall station');
    expect(card.querySelector('img')!.getAttribute('src')).toBe('https://x.test/today.webp');
    expect(doc.body.textContent).toContain('Bachata venues across Central, North, East, South and West London');
    expect(html).not.toMatch(/Today|Tonight|Tomorrow/);
  });

  it('BreadcrumbList and ItemList: names and absolute URLs in the same order', async () => {
    const { ld } = await serve('/venues');
    expect(ld.map((x) => x['@type'])).toEqual(['BreadcrumbList', 'ItemList']);
    expect(ld[0].itemListElement.at(-1)).toMatchObject({ name: 'Venues', item: `${ORIGIN}/venues` });
    expect(ld[1].itemListElement).toEqual(LONDON_ORDER.map((s, i) => (
      { '@type': 'ListItem', position: i + 1, name: `Venue ${s}`, url: `${ORIGIN}/venue-entity/${s}` })));
  });

  it('head: title, description, and canonical /venues', async () => {
    expect(head('/venues', null)).toEqual({
      title: 'Bachata Venues in London | Bachata Calendar',
      description: "Find bachata venues in London by area and date. See each venue's next event, a photo and the walk from the nearest station.",
      canonical: `${ORIGIN}/venues`, robots: undefined,
    });
  });

  it('cached no longer than London midnight', async () => {
    vi.setSystemTime(new Date('2026-12-29T23:50:00Z'));
    const { answer } = await serve('/venues');
    const bound = Object.entries(answer.init.headers).find(([k]) => k !== 'Vercel-Cache-Tag')![1];
    expect(+bound).toBeGreaterThan(590);
    expect(+bound).toBeLessThanOrEqual(600);
  });
});

describe('London 301', () => {
  it.each([
    ['/city/london-gb/venues', '/venues'],
    ['/city/London-GB/venues?area=South&date=2026-12-31', '/venues?area=South&date=2026-12-31'],
  ])('%s -> %s', async (from, to) => {
    const res = await load(from).then(() => null, (e: Response) => e);
    expect(res!.status).toBe(301);
    expect(res!.headers.get('Location')).toBe(to);
    expect(h.fetch).not.toHaveBeenCalled();
  });
});

describe('another city', () => {
  it('Birmingham: its own title, canonical, venues; nothing says London', async () => {
    const s = await serve('/city/birmingham-gb/venues');
    expect(s.head).toEqual({
      title: 'Bachata Venues in Birmingham | Bachata Calendar',
      description: "Bachata venues in Birmingham. See each venue's next event, a photo and the walk from the nearest station.",
      canonical: `${ORIGIN}/city/birmingham-gb/venues`, robots: undefined,
    });
    expect(hrefs(s.doc)).toEqual(['brum']);
    expect(s.doc.querySelector('h1')!.textContent).toBe('Bachata venues in Birmingham');
    expect(s.doc.body.textContent).not.toContain('London');
    expect(s.answer.init.status).toBeUndefined();
  });

  it('no station in the city: no walk in the description', async () => {
    h.real.mockResolvedValue(true);
    const s = await serve('/city/budapest-hu/venues');
    expect(s.head.description).toBe("Bachata venues in Budapest. See each venue's next event and a photo.");
  });

  it('not a switched-on city: 404, noindex, never London', async () => {
    const s = await serve('/city/nowhere-xx/venues');
    expect(s.answer.init.status).toBe(404);
    expect(s.head).toMatchObject({ title: 'Bachata Venues in Nowhere | Bachata Calendar', canonical: `${ORIGIN}/city/nowhere-xx/venues` });
    expect(s.head.robots).toContain('noindex');
  });

  it('city check failed: the page still answers, noindex, cached at most a minute', async () => {
    h.real.mockRejectedValue(new Error('down'));
    const s = await serve('/city/birmingham-gb/venues');
    expect(s.answer.init.status).toBeUndefined();
    expect(s.head.robots).toContain('noindex');
    expect(Object.values(s.answer.init.headers)).toContain('60');
  });
});

async function hydrate(at: string) {
  const { answer, html } = await serve(at);
  document.body.innerHTML = `<div id="r">${html}</div>`;
  const recovered: unknown[] = [];
  vi.mocked(console.error).mockClear();
  await act(async () => {
    root = hydrateRoot(document.getElementById('r')!, app(at, answer.data), { onRecoverableError: (e) => recovered.push(e) });
  });
  return { recovered, answer };
}

describe('hydration', () => {
  it.each(['/venues', '/venues?area=South&date=2026-12-31', '/city/birmingham-gb/venues'])('%s: no mismatch, then the screen with the rows at once', async (at) => {
    const { recovered } = await hydrate(at);
    expect(recovered).toEqual([]);
    expect(vi.mocked(console.error).mock.calls.filter((c) => /hydrat|did not match/i.test(String(c[0])))).toEqual([]);
    expect(document.querySelector('.vl-week')).toBeTruthy();
    expect(document.querySelectorAll('h1').length).toBe(1);
    expect(document.querySelectorAll('script[type="application/ld+json"]').length).toBe(2);
    expect(document.body.textContent).not.toContain('Loading venues');
    if (at.includes('area=')) expect(document.querySelector('.vl-chip.on')!.textContent).toBe('South');
  });

  it('a visitor whose saved city is Birmingham still gets London at /venues, where the old London link lands', async () => {
    h.stored = 'birmingham-gb';
    await hydrate('/venues');
    expect(document.querySelector('h1')!.textContent).toBe('Bachata venues in London');
    expect(document.querySelector('a[href="/venue-entity/today"]')).toBeTruthy();
    expect(document.querySelector('a[href="/venue-entity/brum"]')).toBeNull();
  });

  it('server read failed: the page answers, uncached for long, and the screen says so when it fails too', async () => {
    h.fetch.mockRejectedValue(new Error('no signal'));
    const { recovered, answer } = await hydrate('/venues');
    expect(recovered).toEqual([]);
    expect(Object.values(answer.init.headers)).toContain('60');
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    expect(document.body.textContent).toContain('Couldn\u2019t load venues.');
  });

  it('server rows empty: the screen loads the list itself', async () => {
    h.fetch.mockResolvedValueOnce([]);
    await hydrate('/venues');
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    expect(h.fetch).toHaveBeenCalledTimes(2);
    expect(document.querySelector('a[href="/venue-entity/today"]')).toBeTruthy();
  });
});

describe('area and date taps never reload from the server', () => {
  it.each([['/venues', '/venues?area=South', false], ['/', '/venues', true]])('%s -> %s', (a, b, want) => {
    const args = { currentUrl: new URL(a, ORIGIN), nextUrl: new URL(b, ORIGIN) };
    expect(listRoute.shouldRevalidate(args)).toBe(want);
    expect(cityRoute.shouldRevalidate(args)).toBe(want);
  });
});
