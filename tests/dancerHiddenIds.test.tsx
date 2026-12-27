// @vitest-environment jsdom
// B100: the hidden test dancers stay out of the lists and the sitemap, and their pages are noindex.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const HIDDEN = 'hidden-1';
const SHOWN = 'shown-1';
const RPC = 'dancer_directory_hidden_ids_v1';

const state = vi.hoisted(() => ({
  hidden: { data: [] as unknown, error: null as unknown },
  calls: 0,
}));

const row = (id: string, name: string) => ({
  id, slug: id, first_name: name, surname: null, avatar_url: 'a.jpg', nationality: null,
  dance_role: null, cities: null, dancing_role_details: null, updated_at: '2026-12-01T00:00:00Z',
});

vi.mock('@/integrations/supabase/client', () => {
  const query = (table: string) => {
    let from = 0;
    let id: string | null = null;
    const rows = () => (table === 'dancer_profiles' ? [row(HIDDEN, 'Hilda'), row(SHOWN, 'Shona')] : []);
    const q: Record<string, unknown> = {};
    for (const m of ['select', 'neq', 'order', 'limit', 'not', 'or']) q[m] = () => q;
    q.eq = (column: string, value: string) => { if (column === 'id') id = value; return q; };
    q.range = (start: number) => { from = start; return q; };
    q.maybeSingle = async () => ({ data: rows().find((r) => r.id === id) ?? null, error: null });
    q.then = (resolve: (v: unknown) => unknown) =>
      Promise.resolve({ data: rows().slice(from, from + 100), error: null }).then(resolve);
    return q;
  };
  return {
    supabase: {
      from: query,
      // get_all_profiles_v1 is chained (in/order/order/range); every other call is awaited.
      rpc: (name: string) => {
        if (name === 'get_all_profiles_v1') {
          const chain = {
            in: () => chain,
            order: () => chain,
            range: async () => ({ data: [{ profile_id: HIDDEN }, { profile_id: SHOWN }], error: null }),
          };
          return chain;
        }
        if (name === RPC) { state.calls += 1; return Promise.resolve(state.hidden); }
        return Promise.resolve({ data: [], error: null });
      },
    },
  };
});

vi.mock('@/lib/publicDancerNames', () => ({
  withPublicNames: async <T,>(rows: T[]) => rows,
}));
vi.mock('@/modules/profile/dancerPublicProfile', () => ({
  DANCER_PUBLIC_COLS: 'id',
  attachPublicDancerName: async (r: unknown) => r,
  mapDancerPublicProfile: (r: { first_name: string }) => ({ displayName: r.first_name, city: null }),
}));
vi.mock('@/modules/dancer-app/public-page/loadPublicPage', () => ({
  DEGRADED_EDGE_TTL_SECONDS: 60,
  PUBLIC_PAGE_DEADLINE_MS: 1000,
  loadPublicPageV2: async () => ({ page: null, degraded: false }),
}));
vi.mock('../app/detailLoader', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../app/detailLoader')>()),
  resolveEntityInLoader: async (_qc: unknown, _table: string, id: string) => ({ id, slug: id }),
  redirectUuidToSlug: () => {},
}));
vi.mock('@/pages/DancerProfile', () => ({ default: () => null }));

vi.mock('@/modules/person-page/badges', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/modules/person-page/badges')>()),
  usePeopleBadges: () => ({ badges: new Map(), isLoading: false, isError: false }),
}));
vi.mock('@/modules/person-page/wall/lists', () => ({
  MEDIA_BOOKING_HREF: '/x',
  DancersWall: ({ dancers, isLoading }: { dancers: Array<{ first_name: string }>; isLoading: boolean }) =>
    isLoading ? <p>loading</p> : <ul>{dancers.map((d) => <li key={d.first_name}>{d.first_name}</li>)}</ul>,
}));
vi.mock('@/modules/person-page/restore/StateBoxes', () => ({ LoadFailedBox: () => <p>load failed</p> }));
vi.mock('@/modules/people-directory/PeopleChips', () => ({ PeopleChips: () => null }));
vi.mock('@/components/layout/GlobalLayout', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/ScrollReveal', () => ({
  ScrollReveal: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london-gb' }) }));
vi.mock('@/lib/featureFlags', () => ({ flags: {} }));

import Dancers from '@/pages/Dancers';
import { fetchCommunityProfiles } from '@/modules/community-page/communityModel';
import { loadDancerRows } from '../app/lib/peopleListRows';
import { loader as sitemapLoader } from '../app/routes/sitemap';
import { headers as dancerHeaders, loader as dancerLoader, meta } from '../app/routes/dancers';

const failed = { data: null, error: new Error('down') };
const loadProfile = async (id: string) =>
  (await dancerLoader({ params: { id }, request: new Request(`https://x.test/dancers/${id}`) } as never)) as unknown as {
    data: { noindex: boolean; entityName: string };
    init: { headers: Record<string, string> };
  };
const robots = (data: unknown) =>
  (meta({ data } as never) as Array<{ name?: string; content?: string }>).find((m) => m.name === 'robots')?.content ?? '';

beforeEach(() => {
  cleanup();
  state.hidden = { data: [HIDDEN], error: null };
  state.calls = 0;
});

describe('hidden dancers', () => {
  it('are absent from the server rows, read once', async () => {
    expect((await loadDancerRows()).map((r) => r.name)).toEqual(['Shona']);
    expect(state.calls).toBe(1);
  });

  it('are absent from the client page list', async () => {
    render(<MemoryRouter><Dancers /></MemoryRouter>);
    await screen.findByText('Shona');
    expect(screen.queryByText('Hilda')).toBeNull();
    expect(state.calls).toBe(1);
  });

  it('are absent from the sitemap dancer URLs', async () => {
    const xml = await (await sitemapLoader()).text();
    expect(xml).toContain(`/dancers/${SHOWN}</loc>`);
    expect(xml).not.toContain(`/dancers/${HIDDEN}</loc>`);
    expect(state.calls).toBe(1);
  });

  it('have a noindex page; an ordinary dancer with a photo does not', async () => {
    expect(robots((await loadProfile(HIDDEN)).data)).toContain('noindex');
    const ordinary = await loadProfile(SHOWN);
    expect(ordinary.data.noindex).toBe(false);
    expect(robots(ordinary.data)).not.toContain('noindex');
  });
});

describe('a failed hidden-ids read', () => {
  beforeEach(() => { state.hidden = failed; });

  it('gives the server list its failed-read result, never unfiltered rows', async () => {
    expect(await loadDancerRows()).toEqual([]);
  });

  it('shows the client page failure box, never unfiltered rows', async () => {
    render(<MemoryRouter><Dancers /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText('load failed')).toBeTruthy());
    expect(screen.queryByText('Hilda')).toBeNull();
    expect(screen.queryByText('Shona')).toBeNull();
  });

  it('fails the sitemap', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(sitemapLoader()).rejects.toMatchObject({ status: 500 });
  });

  it('still renders the profile page, cached briefly', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const page = await loadProfile(SHOWN);
    expect(page.data.entityName).toBe('Shona');
    expect(page.data.noindex).toBe(false);
    const ttl = (p: { init: { headers: Record<string, string> } }) =>
      Number(/s-maxage=(\d+)/.exec(new Headers(dancerHeaders({ loaderHeaders: new Headers(p.init.headers) } as never) as HeadersInit).get('Vercel-CDN-Cache-Control') ?? '')?.[1]);
    expect(ttl(page)).toBeLessThanOrEqual(60);
    state.hidden = { data: [], error: null };
    expect(ttl(await loadProfile(SHOWN))).toBeGreaterThan(60);
  });
});

// The live /dancers page renders CommunityPage, which has its own read.
describe('community page read', () => {
  it('drops hidden profiles', async () => {
    state.hidden = { data: [HIDDEN], error: null };
    await expect(fetchCommunityProfiles()).resolves.toEqual([{ profile_id: SHOWN }]);
  });

  it('fails when the hidden-ids read fails', async () => {
    state.hidden = { data: null, error: new Error('down') };
    await expect(fetchCommunityProfiles()).rejects.toThrow('down');
  });
});
