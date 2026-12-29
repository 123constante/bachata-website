import { describe, it, expect, afterEach, beforeAll, beforeEach, vi } from 'vitest';

/**
 * READ-PATH gate for the city canonical rule.
 *
 * app/cityCanonical.test.ts proves the RULE. This proves middleware.ts actually
 * CALLS it -- that the self-canonical listing reaches fetchCityMeta and that
 * cityCanonicalPath's answer reaches the emitted <link rel="canonical">. A rule
 * can be perfectly correct and never wired to the response; that gap is exactly
 * how /city/:slug/map shipped with the SPA and the edge declaring different
 * canonicals for the same URL.
 *
 * middleware.ts is imported DYNAMICALLY (in beforeAll, not at top level) because
 * its SUPABASE_* consts are read at module evaluation: a static import would
 * capture the empty defaults and every case would fall out at the `if
 * (!SUPABASE_URL ...) return next()` guard while still looking like a pass.
 */

type Mw = (request: Request) => Promise<Response>;
let middleware: Mw;

const CITY_ROW = {
  name: 'London',
  description: 'The London bachata scene, all in one place.',
  hero_image_url: 'https://cdn.example/london.jpg',
};

beforeAll(async () => {
  process.env.SUPABASE_URL = 'https://stub.supabase.co';
  process.env.SUPABASE_ANON_KEY = 'stub-anon-key';
  process.env.SITE_URL = 'https://www.bachatacalendar.co.uk';
  middleware = (await import('../middleware')).default as Mw;
  // 60s, and the number is MEASURED, not padded. On a cold Vite cache
  // (`rm -rf node_modules/.vite`) transforming middleware.ts and its
  // @vercel/edge chain costs ~24s, and this hook then dies on vitest's 10s
  // default with "Hook timed out in 10000ms" -- the whole file scoring zero
  // while the suite still reports the OTHER files' tests as passed. Sampled
  // 1-in-4 warm before the raise, and 1-in-1 cold. The budget buys a one-off
  // module transform; every assertion below is pure and runs in single-digit
  // milliseconds, so this cannot mask a slow test.
}, 60_000);

beforeEach(() => {
  // Every outbound call is stubbed. If the stub is ever bypassed the request
  // goes to stub.supabase.co, supabaseFetch swallows the failure and returns
  // null, and the assertions below fail on a next() instead of a card -- so a
  // leak is loud rather than a silent live call.
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify([CITY_ROW]), { status: 200 })),
  );
});

afterEach(() => {
  // vitest isolates test FILES, so this is hygiene rather than a fix for an
  // observed leak -- but a global fetch stub left standing is the one thing in
  // this file that could ever be blamed for a sibling spec's timeout, and
  // ruling that out cheaply is worth four lines.
  vi.unstubAllGlobals();
});

const GOOGLEBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const WHATSAPP = 'WhatsApp/2.23.20.0';

async function get(
  path: string,
  ua: string,
): Promise<{ status: number; next: string | null; robots: string | null; body: string }> {
  const res = await middleware(
    new Request(`https://www.bachatacalendar.co.uk${path}`, { headers: { 'user-agent': ua } }),
  );
  // `next` is what actually distinguishes a pass-through. next() returns a 200
  // with a ZERO-LENGTH body (probed), so asserting only "no canonical in the
  // body" passes by ABSENCE -- it would hold just as well for an empty error
  // response. The header is the positive fact.
  return {
    status: res.status,
    next: res.headers.get('x-middleware-next'),
    robots: res.headers.get('x-robots-tag'),
    body: await res.text(),
  };
}

const canonicalOf = (html: string): string | null => {
  const m = html.match(/<link rel="canonical" href="([^"]*)" \/>/);
  return m ? m[1] : null;
};
const titleOf = (html: string): string | null => {
  const m = html.match(/<title>([^<]*)<\/title>/);
  return m ? m[1] : null;
};

describe('/city/:slug/map is served as ITSELF', () => {
  it('emits a self canonical to a search bot, not the homepage', async () => {
    const { body } = await get('/city/london-gb/map', GOOGLEBOT);
    expect(canonicalOf(body)).toBe('https://www.bachatacalendar.co.uk/city/london-gb/map');
  });

  it('emits the MAP card, not the city card', async () => {
    const { body } = await get('/city/london-gb/map', GOOGLEBOT);
    expect(titleOf(body)).toBe('Bachata Map of London');
    // The city's own DB description describes the homepage; the map page must
    // not be indexed under it.
    expect(body).not.toContain(CITY_ROW.description);
    expect(body).toContain('Where to dance bachata in London: pick a day and see the venues with something on.');
  });

  it('gives a social bot the same corrected card', async () => {
    // A shared /city/:slug/map link should preview as the map, not the city.
    const { body } = await get('/city/london-gb/map', WHATSAPP);
    expect(titleOf(body)).toBe('Bachata Map of London');
    expect(canonicalOf(body)).toBe('https://www.bachatacalendar.co.uk/city/london-gb/map');
  });

  it('echoes the real slug rather than defaulting to London', async () => {
    const { body } = await get('/city/new-york-us/map', GOOGLEBOT);
    expect(canonicalOf(body)).toBe('https://www.bachatacalendar.co.uk/city/new-york-us/map');
  });

  it('titles the card from the SLUG, not from the DB row', async () => {
    // The stub returns name: 'London' for EVERY slug on purpose. If the edge
    // ever goes back to reading cities.name, this URL is titled "Bachata Map of
    // London" and this case reds -- which is the divergence from
    // src/pages/CityMap.tsx (cityDisplayFromSlug) that the copy-pinning spec
    // alone could not see, because it fed both sides the same ready-made name.
    const { body } = await get('/city/new-york-us/map', GOOGLEBOT);
    expect(titleOf(body)).toBe('Bachata Map of New York');
    expect(body).toContain('Where to dance bachata in New York');
  });
});

describe('the rest of the city rule is unchanged', () => {
  it('still consolidates a city-prefixed clean listing onto the clean route', async () => {
    const { body } = await get('/city/london-gb/parties', GOOGLEBOT);
    expect(canonicalOf(body)).toBe('https://www.bachatacalendar.co.uk/parties');
    expect(titleOf(body)).toBe('Bachata in London');
  });

  it('still sends a search bot on a bare city through to the real page', async () => {
    const { next, body, status } = await get('/city/london-gb', GOOGLEBOT);
    expect(next).toBe('1');
    expect(status).toBe(200);
    expect(body).toHaveLength(0);
  });

  it('does NOT pass a self-canonical subpage through', async () => {
    // The inverse of the case above, and the one that would catch a
    // pass-through added for search bots without the decision being taken:
    // /city/:slug/map is deliberately still served the edge card, because
    // next() here yields a ZERO-BYTE document (routes/catchall.tsx renders
    // null on the server), not the SSR'd page. See
    // queued-city-map-ssr-route.md for the fix that changes this.
    const { next, body } = await get('/city/london-gb/map', GOOGLEBOT);
    expect(next).toBeNull();
    expect(body.length).toBeGreaterThan(0);
  });

  it('still gives a social bot the city card on a bare city', async () => {
    const { body } = await get('/city/london-gb', WHATSAPP);
    expect(titleOf(body)).toBe('Bachata in London');
    expect(canonicalOf(body)).toBe('https://www.bachatacalendar.co.uk/city/london-gb');
  });

  it('returns a noindex 404 for an unknown city subpath', async () => {
    const { body, status, robots } = await get('/city/london-gb/not-a-route', GOOGLEBOT);
    expect(status).toBe(404);
    expect(robots).toBe('noindex');
    expect(body).toContain('<title>Not found</title>');
  });

  it('still consolidates /city/:slug/classes onto /classes', async () => {
    const { body, robots } = await get('/city/london-gb/classes', GOOGLEBOT);
    expect(canonicalOf(body)).toBe('https://www.bachatacalendar.co.uk/classes');
    expect(titleOf(body)).toBe('Bachata in London');
    expect(robots).toBeNull();
    expect(body).not.toContain('name="robots"');
  });

  it('returns a noindex 404 for a deeper city path', async () => {
    const { body, status, robots } = await get('/city/london-gb/map/anything', GOOGLEBOT);
    expect(status).toBe(404);
    expect(robots).toBe('noindex');
    expect(body).toContain('<title>Not found</title>');
  });
});

// B1 (critique of PR #1049): the per-city teachers directory is a DISTINCT
// page. Social bots read the teachers card; search bots now go straight to the
// SSR page (next()), which owns the self canonical and head itself.
describe('/city/:slug/teachers is served as ITSELF', () => {
  it('passes Googlebot through to the SSR page (no stub)', async () => {
    const { next, body, status } = await get('/city/london-gb/teachers', GOOGLEBOT);
    expect(next).toBe('1');
    expect(status).toBe(200);
    expect(body).toBe('');
  });

  it('emits the TEACHERS card, not the city card, for a social bot', async () => {
    const { body, next } = await get('/city/london-gb/teachers', WHATSAPP);
    expect(next).toBeNull();
    expect(titleOf(body)).toBe('Bachata Teachers in London');
    expect(body).not.toContain(CITY_ROW.description);
  });

  it('gives a social bot the self canonical, NOT /teachers', async () => {
    const { body } = await get('/city/london-gb/teachers', WHATSAPP);
    expect(canonicalOf(body)).toBe('https://www.bachatacalendar.co.uk/city/london-gb/teachers');
    expect(canonicalOf(body)).not.toBe('https://www.bachatacalendar.co.uk/teachers');
  });

  it('titles the card from the DB row, as the page does', async () => {
    // The stub answers name: 'London' for every slug. /map titles from the slug
    // ("New York"); teachers must take the row, like src/pages/Teachers.tsx.
    const { body } = await get('/city/new-york-us/teachers', WHATSAPP);
    expect(titleOf(body)).toBe('Bachata Teachers in London');
  });

  it('is indexable for a social bot (no robots tag)', async () => {
    const { body, robots } = await get('/city/london-gb/teachers', WHATSAPP);
    expect(robots).toBeNull();
    expect(body).not.toContain('name="robots"');
    expect(canonicalOf(body)).toBe('https://www.bachatacalendar.co.uk/city/london-gb/teachers');
  });
});

// The venues page: London moved to /venues (app/routes/city.venues.tsx answers the 301), so no bot may
// get a card first. Any other city is its own page.
describe('/city/:slug/venues', () => {
  it.each([['Googlebot', GOOGLEBOT], ['WhatsApp', WHATSAPP]])('London: %s is passed through to the 301', async (_n, ua) => {
    const { next, body } = await get('/city/london-gb/venues?area=South&date=2026-12-31', ua);
    expect(next).toBe('1');
    expect(body).toBe('');
  });

  it('Birmingham: Googlebot gets the server page', async () => {
    expect((await get('/city/birmingham-gb/venues', GOOGLEBOT)).next).toBe('1');
  });

  it('Birmingham: a social bot gets its own card, never London', async () => {
    const { body } = await get('/city/birmingham-gb/venues', WHATSAPP);
    expect(titleOf(body)).toBe('Bachata Venues in Birmingham');
    expect(canonicalOf(body)).toBe('https://www.bachatacalendar.co.uk/city/birmingham-gb/venues');
    expect(body).not.toContain('London');
  });
});

describe('teacher share card name', () => {
  it.each([
    ['La Reina', 'La Reina'],
    [null, 'Ana Ruiz'],
    [undefined, 'Ana Ruiz'],
  ])('display_name %s -> %s', async (display_name, name) => {
    const row = { id: 'x', first_name: 'Ana', surname: 'Ruiz', display_name, city: 'Madrid', photo_url: null };
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify([row]), { status: 200 })));
    const { body } = await get('/teachers/0f8fad5b-d9cb-469f-a165-70867728950e', WHATSAPP);
    expect(titleOf(body)).toBe(`${name} - Bachata Teacher, Madrid | Bachata Calendar`);
  });
});
