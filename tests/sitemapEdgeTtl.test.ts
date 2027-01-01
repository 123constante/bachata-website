// @vitest-environment node
/**
 * /sitemap.xml's edge TTL must stay derived from edgeCacheControl()'s default,
 * not a hand-copied literal -- see app/routes/sitemap.tsx:208. A restated
 * `"public, s-maxage=3600, stale-while-revalidate=86400"` string can drift
 * silently the day EDGE_S_MAXAGE/EDGE_SWR are retuned in detailLoader.ts,
 * because nothing compares the two.
 *
 * Asserted by SENTINEL, not by value-equality against a freshly-computed
 * edgeCacheControl(): comparing to a fresh call proves only that the header
 * happens to match the function's CURRENT output, which a hardcoded literal
 * at today's values would also do -- catching only a future constant retune,
 * not a reversion to a hand-copied literal right now. Mocking edgeCacheControl()
 * to return a value no hardcoded literal could produce by accident proves the
 * loader actually CALLS it.
 */
import { describe, it, expect, vi } from 'vitest';

const SENTINEL = 'sentinel-edge-cache-control-9f3a';

vi.mock('../app/detailLoader', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../app/detailLoader')>();
  return { ...actual, edgeCacheControl: vi.fn(() => SENTINEL) };
});

// Chainable no-op query builder: each ALLOWED method returns the builder, and
// the builder resolves (via `then`) to an empty, error-free result -- enough
// for every fetcher in the sitemap loader to complete with zero rows.
//
// ALLOWED is a closed list rather than a permissive catch-all: a method the
// real PostgrestBuilder would reject must red here too, so anything outside it
// stays `undefined` and still makes the chain throw. The Proxy's only job is to
// RECORD the name on the way past. Without that record the failure is mute --
// app/routes/sitemap.tsx rethrows a bare `new Response(..., { status: 500 })`,
// discarding the cause, so the spec dies on a serialized `Response { status:
// 500 }` naming no method. That is how `.not()` (#329) got past this mock.
//
// `unmocked` is asserted BEFORE the header, because a missing method throws out
// of the loader and would otherwise end the test before the name is reported.
const ALLOWED = new Set(['select', 'neq', 'order', 'limit', 'not', 'eq', 'range']);
const unmocked = new Set<string>();

// Rows per table and per RPC; both start empty.
const tables: Record<string, unknown[]> = {};
const rpcs: Record<string, { data: unknown; error: unknown }> = {};
const ROW_CAP = 100; // the API returns at most this many rows per read

function query(table: string): Record<string, unknown> {
  let from = 0;
  const q: Record<string, unknown> = new Proxy(
    {},
    {
      get(_target, prop) {
        if (typeof prop !== 'string') return undefined;
        if (prop === 'then') {
          return (resolve: (value: unknown) => unknown) =>
            Promise.resolve({ data: (tables[table] ?? []).slice(from, from + ROW_CAP), error: null }).then(resolve);
        }
        if (prop === 'range') return (start: number) => ((from = start), q);
        if (ALLOWED.has(prop)) return () => q;
        unmocked.add(prop);
        return undefined;
      },
    },
  ) as Record<string, unknown>;
  return q;
}

// Top-level client surface: same closed-allowlist Proxy trick as emptyQuery
// above, and the same reason -- fetchEvents now calls db.rpc(), not just
// db.from(), and an unmocked top-level method must red here with its NAME
// recorded in `unmocked`, not as the loader's opaque rethrown 500 (exactly how
// `.not()` got past the query-builder mock before -- see #329 above).
const mockClient: Record<string, unknown> = new Proxy(
  {},
  {
    get(_target, prop) {
      if (typeof prop !== 'string') return undefined;
      if (prop === 'from') return query;
      // getSupabase (rpcLoose) refuses a client without `auth`.
      if (prop === 'auth') return {};
      if (prop === 'then') return undefined; // awaiting the client is not a loader call
      if (prop === 'rpc') return (name: string) => Promise.resolve(rpcs[name] ?? { data: [], error: null });
      unmocked.add(prop);
      return undefined;
    },
  },
) as Record<string, unknown>;

vi.mock('@/integrations/supabase/client', () => ({
  supabase: mockClient,
}));

// Every flag ON, so all six fetchers actually run. Under the shipped defaults
// three of them (fetchVenues, fetchOrganiserProfiles, fetchTeacherProfileIds)
// are skipped, and a builder method missing from ALLOWED in any of those three
// goes undetected: with the flags off, deleting 'neq' -- reached only by
// fetchVenues -- leaves this spec GREEN. The flags are read per-call inside the
// loader, so turning them on here costs nothing but a few more empty chains.
vi.mock('@/lib/featureFlags', () => ({
  flags: {
    organisersDirectory: true,
    organiserDetail: true,
    teacherDetail: true,
  },
}));

describe('sitemap edge TTL', () => {
  it('calls edgeCacheControl() -- not a restated literal -- for its header', async () => {
    const { loader } = await import('../app/routes/sitemap');

    let result: Response | undefined;
    let thrown: unknown;
    try {
      result = await loader();
    } catch (error) {
      thrown = error;
    }

    // First, so an unmocked builder method is REPORTED BY NAME rather than
    // surfacing as the loader's opaque rethrown 500.
    expect(
      [...unmocked],
      "loader called builder methods absent from the mock's ALLOWED set",
    ).toEqual([]);
    if (thrown) throw thrown;

    expect(result?.headers.get('Vercel-CDN-Cache-Control')).toBe(SENTINEL);
  });
});

describe('sitemap URLs', () => {
  const xml = async () => (await (await import('../app/routes/sitemap')).loader()).text();
  const at = (path: string) => `<loc>https://www.bachatacalendar.co.uk${path}</loc>`;

  it('lists DJs with a photo by slug, and survives a failed DJ read', async () => {
    tables.dancer_profiles = [{ id: 'd1', slug: 'dj-one', first_name: 'Ana', avatar_url: 'a.jpg' }];
    rpcs.list_public_djs_v1 = {
      data: [
        { id: 'd1', dj_name: 'DJ One', photo_url: ['a.jpg'] },
        { id: 'd2', dj_name: 'No Photo', photo_url: null },
      ],
      error: null,
    };
    const out = await xml();
    expect(out).toContain(at('/djs/dj-one'));
    expect(out).not.toContain('/djs/d2');

    rpcs.list_public_djs_v1 = { data: null, error: new Error('down') };
    const failed = await xml();
    expect(failed).not.toContain('/djs/dj-one');
    expect(failed).toContain(at('/djs'));
  });

  it('lists every active city once, London included', async () => {
    tables.cities = [{ slug: 'london-gb', name: 'London' }, { slug: 'leeds-gb', name: 'Leeds' }];
    const out = await xml();
    expect(out).toContain(at('/city/leeds-gb'));
    expect(out.split(at('/city/london-gb'))).toHaveLength(2);
  });

  it('pages through every dancer', async () => {
    tables.dancer_profiles = Array.from({ length: 620 }, (_, i) => ({ id: `p${i}`, slug: null, first_name: 'Bo', avatar_url: 'a.jpg' }));
    expect(await xml()).toContain(at('/dancers/p619'));
  });
});
