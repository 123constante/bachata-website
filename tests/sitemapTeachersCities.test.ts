// @vitest-environment node
/**
 * The teachers directory is one page per ACTIVE city (/city/<slug>/teachers),
 * so the sitemap lists exactly those -- never the bare /teachers (a redirect)
 * and never an inactive city --.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  flags: { organisersDirectory: false, organiserDetail: false, teacherDetail: false },
  quietFails: false,
  cities: [
    { slug: 'london-gb', name: 'London', is_active: true },
    { slug: 'manchester-gb', name: 'Manchester', is_active: true },
    { slug: 'paris-fr', name: 'Paris', is_active: true },
    { slug: 'rome-it', name: 'Rome', is_active: true },
    { slug: 'madrid-es', name: 'Madrid', is_active: false },
  ],
}));

vi.mock('@/integrations/supabase/client', () => {
  const builder = (table: string): Record<string, unknown> => {
    const eqs: [string, unknown][] = [];
    let window: [number, number] = [0, Infinity];
    const b: Record<string, unknown> = {};
    for (const m of ['select', 'neq', 'order', 'limit', 'not']) b[m] = () => b;
    b.eq = (k: string, v: unknown) => { eqs.push([k, v]); return b; };
    b.range = (from: number, to: number) => ((window = [from, to]), b);
    b.then = (resolve: (v: unknown) => unknown) => {
      const rows = table === 'cities'
        ? h.cities.filter((r) => eqs.every(([k, v]) => (r as Record<string, unknown>)[k] === v))
        : [];
      return Promise.resolve({ data: rows.slice(window[0], window[1] + 1), error: null }).then(resolve);
    };
    return b;
  };
  // list_quiet_city_slugs_v1 names Manchester; h.quietFails makes the read fail.
  const rpc = (fn: string) => Promise.resolve(fn !== 'list_quiet_city_slugs_v1'
    ? { data: [], error: null }
    : h.quietFails ? { data: null, error: { message: 'boom' } } : { data: ['manchester-gb'], error: null });
  // getSupabase refuses a client without `auth`.
  return { supabase: { from: (t: string) => builder(t), rpc, auth: {} } };
});
vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));

async function teacherLocs(): Promise<string[]> {
  const { loader } = await import('../app/routes/sitemap');
  const xml = await (await loader()).text();
  return [...xml.matchAll(/<loc>([^<]*teachers[^<]*)<\/loc>/g)].map((m) => m[1].replace('https://www.bachatacalendar.co.uk', ''));
}

describe('sitemap: teachers directory per active city', () => {
  it('one URL per active city, no bare /teachers, no inactive city', async () => {
    expect(await teacherLocs()).toEqual(['london-gb', 'manchester-gb', 'paris-fr', 'rome-it'].map((c) => `/city/${c}/teachers`));
  });

  it('a listed city with nothing on in 90 days has no home URL', async () => {
    const { loader } = await import('../app/routes/sitemap');
    const xml = await (await loader()).text();
    expect(xml).not.toContain('/city/manchester-gb</loc>');
    expect(xml).toContain('/city/manchester-gb/teachers</loc>');
    expect(xml).toContain('/city/paris-fr</loc>');
    expect(xml).toContain('/city/rome-it</loc>');
  });

  it('a failed quiet-city read keeps every home URL', async () => {
    h.quietFails = true;
    const { loader } = await import('../app/routes/sitemap');
    const xml = await (await loader()).text();
    h.quietFails = false;
    expect(xml).toContain('/city/manchester-gb</loc>');
  });

});
