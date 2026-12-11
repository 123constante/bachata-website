// @vitest-environment node
/** www /festival/<slug|uuid> -> ONE 301 to the short address (EVENT_SUBDOMAIN_LINKS). */
import { describe, it, expect, vi, afterEach } from 'vitest';

const UUID = '00000000-0000-4000-8000-0000000000f3';
const OCC = '11111111-1111-4111-8111-111111111111';
const st = vi.hoisted(() => ({
  ref: { id: 'x', slug: 'coolfest', arrivedViaUuid: false } as {
    id: string | null; slug: string | null; arrivedViaUuid: boolean;
  },
}));

vi.mock('../app/detailLoader', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../app/detailLoader')>();
  return {
    ...actual,
    resolveEntityInLoader: async () => st.ref,
    resolveOgCardImage: async () => 'https://example.test/card.jpg',
  };
});
vi.mock('../app/lib/hiddenEventResponse', () => ({
  hiddenEventResponse: async () => new Response('gone', { status: 404 }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: async () => ({ data: {}, error: null }) },
}));
vi.mock('@/modules/event-page/festivalEventQuery', () => ({
  festivalEventQueryKey: (id: string) => ['festival-event', id],
  fetchFestivalEventRow: async () => ({ id: UUID, name: 'F', city: 'London' }),
}));
vi.mock('@/modules/event-page/useFestivalDetailQuery', () => ({
  festivalDetailQueryKey: (id: string) => ['festival-detail', id],
  fetchFestivalDetail: async () => ({ eventId: UUID, dates: { timezone: 'Europe/London' } }),
}));

const BUDGET = 60_000;
const run = async (url: string, param: string, headers: Record<string, string> = {}) => {
  const { loader } = await import('../app/routes/festival');
  try {
    return { ok: await loader({ params: { id: param }, request: new Request(url, { headers }), context: {} as never } as never) };
  } catch (e) {
    return { thrown: e as Response };
  }
};

afterEach(() => {
  vi.unstubAllEnvs();
  st.ref = { id: 'x', slug: 'coolfest', arrivedViaUuid: false };
});

describe('/festival 301 to short address', () => {
  it('slug on www, switch ON -> one 301 to the subdomain', async () => {
    vi.stubEnv('EVENT_SUBDOMAIN_LINKS', 'true');
    const r = await run('https://www.bachatacalendar.co.uk/festival/coolfest', 'coolfest');
    expect(r.thrown?.status).toBe(301);
    expect(r.thrown?.headers.get('location')).toBe('https://coolfest.bachatacalendar.co.uk/');
  }, BUDGET);

  it('uuid on www -> same single hop (no slug detour)', async () => {
    vi.stubEnv('EVENT_SUBDOMAIN_LINKS', 'true');
    st.ref = { id: UUID, slug: 'coolfest', arrivedViaUuid: true };
    const r = await run(`https://www.bachatacalendar.co.uk/festival/${UUID}`, UUID);
    expect(r.thrown?.headers.get('location')).toBe('https://coolfest.bachatacalendar.co.uk/');
  }, BUDGET);

  it('keeps occurrenceId, drops junk query', async () => {
    vi.stubEnv('EVENT_SUBDOMAIN_LINKS', 'true');
    const r = await run(`https://www.bachatacalendar.co.uk/festival/coolfest?occurrenceId=${OCC}&utm=1`, 'coolfest');
    expect(r.thrown?.headers.get('location')).toBe(`https://coolfest.bachatacalendar.co.uk/?occurrenceId=${OCC}`);
  }, BUDGET);

  it('x-forwarded-host www wins over the URL host', async () => {
    vi.stubEnv('EVENT_SUBDOMAIN_LINKS', 'true');
    const r = await run('https://internal.vercel.app/festival/coolfest', 'coolfest', {
      'x-forwarded-host': 'www.bachatacalendar.co.uk',
    });
    expect(r.thrown?.status).toBe(301);
  }, BUDGET);

  it('switch OFF -> no redirect (200 data)', async () => {
    const r = await run('https://www.bachatacalendar.co.uk/festival/coolfest', 'coolfest');
    expect(r.thrown).toBeUndefined();
    expect(r.ok).toBeDefined();
  }, BUDGET);

  it('switch OFF + uuid -> today\'s uuid->slug 301 on /festival', async () => {
    st.ref = { id: UUID, slug: 'coolfest', arrivedViaUuid: true };
    const r = await run(`https://www.bachatacalendar.co.uk/festival/${UUID}`, UUID);
    expect(r.thrown?.headers.get('location')).toBe('/festival/coolfest');
  }, BUDGET);

  it('*.vercel.app host -> unchanged', async () => {
    vi.stubEnv('EVENT_SUBDOMAIN_LINKS', 'true');
    const r = await run('https://bachata-x.vercel.app/festival/coolfest', 'coolfest');
    expect(r.thrown).toBeUndefined();
  }, BUDGET);

  it('subdomain host -> unchanged', async () => {
    vi.stubEnv('EVENT_SUBDOMAIN_LINKS', 'true');
    const r = await run('https://coolfest.bachatacalendar.co.uk/festival/coolfest', 'coolfest');
    expect(r.thrown).toBeUndefined();
  }, BUDGET);

  it('slug that is not a valid label (dash) -> unchanged', async () => {
    vi.stubEnv('EVENT_SUBDOMAIN_LINKS', 'true');
    st.ref = { id: 'x', slug: 'cool-fest', arrivedViaUuid: false };
    const r = await run('https://www.bachatacalendar.co.uk/festival/x', 'x');
    expect(r.thrown).toBeUndefined();
  }, BUDGET);

  it('hidden festival still 404, never redirected', async () => {
    vi.stubEnv('EVENT_SUBDOMAIN_LINKS', 'true');
    st.ref = { id: null, slug: 'coolfest', arrivedViaUuid: false };
    const r = await run('https://www.bachatacalendar.co.uk/festival/coolfest', 'coolfest');
    expect(r.thrown?.status).toBe(404);
  }, BUDGET);
});
