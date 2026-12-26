// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  dancers: [] as Array<Record<string, unknown>>,
}));

vi.mock('@/integrations/supabase/client', () => {
  const builder = (table: string): Record<string, unknown> => {
    let window: [number, number] = [0, Infinity];
    const b: Record<string, unknown> = {};
    for (const m of ['select', 'neq', 'order', 'limit', 'not', 'eq']) b[m] = () => b;
    b.range = (from: number, to: number) => ((window = [from, to]), b);
    b.then = (resolve: (v: unknown) => unknown) => {
      const rows = table === 'dancer_profiles' ? h.dancers : [];
      return Promise.resolve({ data: rows.slice(window[0], window[1] + 1), error: null }).then(resolve);
    };
    return b;
  };
  return { supabase: { from: (t: string) => builder(t), rpc: () => Promise.resolve({ data: [], error: null }) } };
});
vi.mock('@/lib/publicDancerNames', () => ({ withPublicNames: async (rows: unknown[]) => rows }));
vi.mock('@/lib/featureFlags', () => ({
  flags: { organisersDirectory: false, organiserDetail: false, teacherDetail: false },
}));

import { isThinDancerProfile } from '@/lib/seo/thinDancerProfile';
import { buildSeoForRoute } from '@/lib/seo/buildSeoForRoute';

describe('thin dancer profile rule', () => {
  it('matrix: sitemap and page agree', async () => {
    h.dancers = [
      { id: 'a', slug: 'photo-one', first_name: 'Ana', avatar_url: 'https://x/a.jpg', updated_at: '2026-11-01T00:00:00Z' },
      { id: 'b', slug: 'thin-null', first_name: 'Bo', avatar_url: null, updated_at: '2026-11-02T00:00:00Z' },
      { id: 'c', slug: 'thin-space', first_name: 'Cy', avatar_url: '   ', updated_at: '2026-11-03T00:00:00Z' },
    ];
    const { loader } = await import('../app/routes/sitemap');
    const xml = await (await loader()).text();
    expect(xml).toContain('/dancers/photo-one');
    expect(xml).not.toContain('/dancers/thin-null');
    expect(xml).not.toContain('/dancers/thin-space');
    expect(xml).toMatch(/\/dancers\/photo-one<\/loc>\s*<lastmod>2026-11-01<\/lastmod>/);
    // static routes carry no lastmod
    const statics = xml.split('<url>').filter((u) => u.includes('<loc>') && !u.includes('/dancers/'));
    expect(statics.length).toBeGreaterThan(3);
    for (const u of statics) expect(u).not.toContain('<lastmod>');
  });

  it('page noindex follows the same rule', () => {
    expect(isThinDancerProfile({ avatar_url: null })).toBe(true);
    expect(isThinDancerProfile({ avatar_url: '  ' })).toBe(true);
    expect(isThinDancerProfile({ avatar_url: 'https://x/a.jpg' })).toBe(false);
    const seo = (n: boolean, name?: string) => buildSeoForRoute('dancer.detail', { entityName: name, noindex: n });
    expect(seo(true, 'Bo').noindex).toBe(true);
    expect(seo(false, 'Ana').noindex).toBeFalsy();
    expect(seo(false, undefined).noindex).toBe(true);
  });
});
