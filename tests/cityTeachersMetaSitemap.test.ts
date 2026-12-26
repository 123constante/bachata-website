// @vitest-environment node
/**
 * Brief teachers-city-seo: each switched-on city's teachers page has its own head,
 * and the sitemap lists teacher pages from the public list reads.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Row = { entity_id: string; first_name: string | null; surname: string | null; hide_surname?: boolean };

const h = vi.hoisted(() => ({
  flags: { organisersDirectory: false, organiserDetail: false, teacherDetail: true },
  failCityRead: false,
  failList: null as string | null,
  calls: [] as string[],
  rpcs: [] as string[],
  cities: [
    { slug: 'london-gb', name: 'London', is_active: true },
    { slug: 'manchester-gb', name: 'Manchester', is_active: true },
    { slug: 'madrid-es', name: 'Madrid', is_active: false },
  ],
  lists: {} as Record<string, unknown[]>,
}));

vi.mock('@/integrations/supabase/client', () => {
  const builder = (table: string) => {
    const eqs: [string, unknown][] = [];
    let window: [number, number] = [0, Infinity];
    const b: Record<string, unknown> = {};
    for (const m of ['select', 'neq', 'order', 'limit', 'not', 'or', 'in']) b[m] = () => b;
    b.eq = (k: string, v: unknown) => { eqs.push([k, v]); return b; };
    b.range = (from: number, to: number) => ((window = [from, to]), b);
    b.then = (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) => {
      // Only the one-city read (by slug) is failed; the sitemap's own list of cities is not.
      const fail = table === 'cities' && h.failCityRead && eqs.some(([k]) => k === 'slug');
      const rows = table === 'cities'
        ? h.cities.filter((r) => eqs.every(([k, v]) => (r as Record<string, unknown>)[k] === v))
        : table === 'dancer_profiles'
          ? [{ id: 'id-ana', slug: 'ana-ruiz', first_name: 'Ana', updated_at: '2026-12-01T10:00:00Z', avatar_url: 'x' }]
          : [];
      const page = rows.slice(window[0], window[1] + 1);
      return Promise.resolve(fail ? { data: null, error: new Error('down') } : { data: page, error: null })
        .then(resolve, reject);
    };
    return b;
  };
  return {
    supabase: {
      from: (t: string) => builder(t),
      rpc: (fn: string, args?: { p_city_slug?: string; p_city_slugs?: string[] }) => {
        h.rpcs.push(fn);
        if (fn === 'get_public_teachers_lists_batch_v1') {
          h.calls.push(...args!.p_city_slugs!);
          return Promise.resolve({ data: args!.p_city_slugs!.map((city_slug) => (h.failList === city_slug
            ? { city_slug, ok: false, error: { code: 'P0001', message: 'down' } }
            : { city_slug, ok: true, data: h.lists[city_slug] ?? [] })), error: null });
        }
        const key = fn === 'get_public_teachers_list_v1' ? args!.p_city_slug!
          : fn === 'get_public_teachers_other_cities_v1' ? 'other' : null;
        if (!key) return Promise.resolve({ data: [], error: null });
        h.calls.push(key);
        return Promise.resolve(h.failList === key
          ? { data: null, error: new Error('down') }
          : { data: h.lists[key] ?? [], error: null });
      },
    },
  };
});
vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));
vi.mock('@/pages/Teachers', () => ({ default: () => null }));

const row = (id: string, first: string): Row => ({ entity_id: id, first_name: first, surname: null });
const ORIGIN = 'https://www.bachatacalendar.co.uk';

beforeEach(() => {
  h.flags.teacherDetail = true;
  h.failCityRead = false;
  h.failList = null;
  h.calls = [];
  h.rpcs = [];
  h.lists = {
    'london-gb': [row('id-ana', 'Ana'), row('id-bo', 'Bo')],
    'manchester-gb': [row('id-mo', 'Mo'), row('id-bo', 'Bo')],
    other: [row('id-mia', 'Mia'), row('id-noname', '123e4567-e89b-12d3-a456-426614174000')],
  };
});

async function page(slug: string) {
  const mod = await import('../app/routes/city.teachers');
  const params = { slug };
  const res = await mod.loader({ params, request: new Request(`${ORIGIN}/city/${slug}/teachers`), context: {} } as never) as unknown as {
    data: { city: { name: string } | null; rows: { name: string }[] };
    init: { headers: Record<string, string> };
  };
  const tags = mod.meta({ params, data: res.data } as never) as Array<Record<string, string>>;
  return {
    data: res.data,
    headers: res.init.headers,
    title: tags.find((t) => t.title)?.title,
    description: tags.find((t) => t.name === 'description')?.content,
    canonical: tags.find((t) => t.rel === 'canonical')?.href,
    noindex: !!tags.find((t) => t.name === 'robots')?.content?.includes('noindex'),
  };
}

describe('/city/<slug>/teachers head', () => {
  it.each([['london-gb', 'London'], ['manchester-gb', 'Manchester']])(
    'switched-on %s is indexed under its own name',
    async (slug, name) => {
      const p = await page(slug);
      expect(p.title).toBe(`Bachata Teachers in ${name} | Bachata Calendar`);
      expect(p.description).toBe(`See who teaches bachata in ${name}, and pick yours.`);
      expect(p.canonical).toBe(`${ORIGIN}/city/${slug}/teachers`);
      expect(p.noindex).toBe(false);
    },
  );

  it('a non-London city serves its own teachers to the server list', async () => {
    const p = await page('manchester-gb');
    expect(p.data.city?.name).toBe('Manchester');
    expect(p.data.rows.map((r) => r.name)).toEqual(['Mo', 'Bo']);
    expect(h.calls).toEqual(['manchester-gb']);
  });

  it('its server heading names that city', async () => {
    const { createElement } = await import('react');
    const { renderToString } = await import('react-dom/server');
    const { createMemoryRouter, RouterProvider } = await import('react-router');
    const mod = await import('../app/routes/city.teachers');
    const router = createMemoryRouter(
      [{ id: 'c', path: '/city/:slug/teachers', element: createElement(mod.default) }],
      {
        initialEntries: ['/city/manchester-gb/teachers'],
        hydrationData: { loaderData: { c: { city: h.cities[1], rows: [] } } },
      },
    );
    const html = renderToString(createElement(RouterProvider, { router }));
    expect(html).toContain('Bachata teachers in Manchester');
    expect(html).not.toContain('London');
  });

  it('a failed city list read: still indexed, empty list, short edge cache', async () => {
    h.failList = 'manchester-gb';
    const p = await page('manchester-gb');
    expect(p.noindex).toBe(false);
    expect(p.data.rows).toEqual([]);
    expect(Object.values(p.headers)).toContain('60');
  });

  it.each(['madrid-es', 'nowhere-xx'])('%s is noindex with a self canonical', async (slug) => {
    const p = await page(slug);
    expect(p.noindex).toBe(true);
    expect(p.canonical).toBe(`${ORIGIN}/city/${slug}/teachers`);
  });

  it('city read failure: London stays indexed, others noindex, neither cached for an hour', async () => {
    h.failCityRead = true;
    const london = await page('london-gb');
    expect(london.noindex).toBe(false);
    expect(london.title).toBe('Bachata Teachers in London | Bachata Calendar');
    const other = await page('manchester-gb');
    expect(other.noindex).toBe(true);
    expect(other.canonical).toBe(`${ORIGIN}/city/manchester-gb/teachers`);
    expect(Object.values(other.headers)).toContain('60');
  });
});

async function teacherLinks(): Promise<string[]> {
  const { loader } = await import('../app/routes/sitemap');
  const res = await loader();
  expect(res.status).toBe(200);
  return [...(await res.text()).matchAll(/<loc>([^<]*\/teachers\/[^<]*)<\/loc>/g)].map((m) => m[1].replace(ORIGIN, ''));
}

describe('sitemap teacher links', () => {
  it('every switched-on city plus other cities, once each, slug when known, no noindex page', async () => {
    expect(await teacherLinks()).toEqual(['/teachers/ana-ruiz', '/teachers/id-bo', '/teachers/id-mo', '/teachers/id-mia']);
    expect(h.calls.sort()).toEqual(['london-gb', 'manchester-gb', 'other']);
  });

  it.each(['manchester-gb', 'other'])('a failed %s read omits teacher links, sitemap still served', async (key) => {
    h.failList = key;
    expect(await teacherLinks()).toEqual([]);
  });

  it('the city lists are one call, however many cities', async () => {
    await teacherLinks();
    expect([...h.calls].sort()).toEqual(['london-gb', 'manchester-gb', 'other']);
    expect(h.rpcs.filter((f) => f.startsWith('get_public_teachers_lis'))).toEqual(['get_public_teachers_lists_batch_v1']);
  });

  it('teacherDetail off: no teacher links and no list reads', async () => {
    h.flags.teacherDetail = false;
    expect(await teacherLinks()).toEqual([]);
    expect(h.calls).toEqual([]);
  });
});
