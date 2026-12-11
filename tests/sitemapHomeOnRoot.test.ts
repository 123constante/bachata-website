// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

const emptyQuery: Record<string, unknown> = new Proxy({}, {
  get(_t, prop) {
    if (prop === 'then') return (r: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(r);
    if (typeof prop === 'string' && ['select', 'neq', 'order', 'limit', 'not', 'eq'].includes(prop)) return () => emptyQuery;
    return undefined;
  },
}) as Record<string, unknown>;

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: () => emptyQuery, rpc: () => Promise.resolve({ data: [], error: null }) },
}));
vi.mock('@/lib/featureFlags', () => ({
  flags: { teachersDirectory: true, organisersDirectory: true, venueDetail: true, organiserDetail: true, teacherDetail: true },
}));

const ROOT = '<loc>https://www.bachatacalendar.co.uk/</loc>';
const LONDON = '<loc>https://www.bachatacalendar.co.uk/city/london-gb</loc>';

async function xml(): Promise<string> {
  const { loader } = await import('../app/routes/sitemap');
  return (await loader()).text();
}

describe('sitemap x HOME_ON_ROOT', () => {
  afterEach(() => { delete process.env.HOME_ON_ROOT; });

  it('OFF: lists /city/london-gb and not /', async () => {
    delete process.env.HOME_ON_ROOT;
    const x = await xml();
    expect(x).toContain(LONDON);
    expect(x).not.toContain(ROOT);
  });
  it('ON: lists / and not /city/london-gb, same priority, read per call', async () => {
    process.env.HOME_ON_ROOT = 'true';
    const x = await xml();
    expect(x).toContain(ROOT);
    expect(x).not.toContain(LONDON);
    expect(x).toMatch(/<loc>https:\/\/www\.bachatacalendar\.co\.uk\/<\/loc>\s*<changefreq>daily<\/changefreq>\s*<priority>1\.0<\/priority>/);
  });
});
