// @vitest-environment jsdom
/** A failed read is never "nothing here" (B16 B17 B34 B64 B108): every list and detail page, with a rejecting server. */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { installJsdomPolyfills } from '../../../tests/client/jsdomPolyfills';

type Reply = { data: unknown; error: unknown };
const h = vi.hoisted(() => ({ fails: (_: string): boolean => false, rows: {} as Record<string, unknown>, calls: [] as [string, unknown][], city: null as string | null }));
vi.mock('@/hooks/useAuth', async (original) => ({
  ...(await original<typeof import('@/hooks/useAuth')>()),
  useAuth: () => ({ user: null, isLoading: false, authStatus: 'ready' }),
}));
vi.mock('@/hooks/use-toast', () => { const toast = () => {}; return { useToast: () => ({ toast }), toast }; }); // stable, as the real one: Dancers' effect depends on it
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: h.city }) }));
vi.mock('@/lib/listImpressions', () => ({ useListImpressions: () => () => () => {} }));
const db = vi.hoisted(() => {
  const read = (name: string, args?: unknown) => {
    h.calls.push([name, args]);
    const reply = async (one: boolean): Promise<Reply> =>
      h.fails(name) ? { data: null, error: { message: 'Failed to fetch' } } : { data: h.rows[name] ?? (one || name.startsWith('resolve_') ? null : []), error: null };
    const chain: unknown = new Proxy({}, {
      get: (_t, key) => {
        if (key === 'then') return (ok: (r: Reply) => unknown, no: (e: unknown) => unknown) => reply(false).then(ok, no);
        if (key === 'maybeSingle' || key === 'single') return () => reply(true);
        return () => chain;
      },
    });
    return chain;
  };
  return { from: (t: string) => read(t), rpc: read, auth: { getSession: async () => ({ data: { session: null } }) } };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: db }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => db }));

import DJs from '@/pages/DJs';
import Dancers from '@/pages/Dancers';
import Videographers from '@/pages/Videographers';
import Organisers from '@/pages/Organisers';
import FestivalHub from '@/pages/FestivalHub';
import DancerProfile from '@/pages/DancerProfile';
import DJProfile from '@/pages/DJProfile';
import OrganiserProfile from '@/pages/OrganiserProfile';
import VenueEntity from '@/pages/VenueEntity';
import EventPage from '@/pages/EventPage';
import FestivalDetail from '@/pages/FestivalDetail';
import { DiscountPartners } from '@/components/DiscountPartners';
import { useEntitySlugOrId } from '@/lib/seo/useEntitySlugOrId';

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const show = (el: ReactNode, qc = client()) => render(
  <QueryClientProvider client={qc}>
    <MemoryRouter initialEntries={['/x/some-slug']}><Routes><Route path="/x/:id" element={el} /></Routes></MemoryRouter>
  </QueryClientProvider>,
);
const retries = () => screen.findAllByRole('button', { name: 'Try again' }, { timeout: 4000 });
const NOTHING = /on the wall yet|No Videographers|No organisers yet|Nothing listed|not found|could not find|doesn.t exist/i;

beforeEach(() => {
  installJsdomPolyfills();
  Object.assign(h, { fails: () => false, rows: {}, calls: [], city: null });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => { cleanup(); act(() => onlineManager.setOnline(true)); vi.restoreAllMocks(); });

const LISTS: [string, ReactNode][] = [
  ['DJs', <DJs />], ['Dancers', <Dancers />], ['Videographers', <Videographers />], ['Organisers', <Organisers />],
  ['FestivalHub', <FestivalHub />], ['DiscountPartners', <DiscountPartners />],
];
const DETAILS: [string, ReactNode][] = [
  ['DancerProfile', <DancerProfile />], ['DJProfile', <DJProfile />], ['OrganiserProfile', <OrganiserProfile />],
  ['VenueEntity', <VenueEntity />], ['EventPage', <EventPage />], ['FestivalDetail', <FestivalDetail />],
];

describe.each([...LISTS, ...DETAILS])('%s', (name, el) => {
  it('a failed read offers Try again, and the tap reads again', async () => {
    h.city = 'bristol-gb';
    h.fails = () => true;
    show(el);
    const [button] = await retries();
    expect(document.body.textContent).not.toMatch(NOTHING);
    expect(document.querySelector('meta[name="robots"][content*="noindex"]')).toBeNull();
    h.fails = () => false;
    // The dancers reply is one object, and an answer of any other shape is a failed read.
    if (name === 'Dancers') h.rows = { cities: [{ id: 'c1', name: 'London', slug: 'london-gb' }], get_dancers_directory_v1: { dancers: [], plans: null } };
    const before = h.calls.length;
    fireEvent.click(button);
    await waitFor(() => expect(h.calls.length).toBeGreaterThan(before));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull(), { timeout: 4000 });
  });

  it('no signal: the waiting read offers Try again too', async () => {
    act(() => onlineManager.setOnline(false));
    show(el);
    await retries();
    expect(document.body.textContent).not.toMatch(NOTHING);
  });
});

describe('/organisers helper reads (B17)', () => {
  const org = (id: string, name: string) => ({ id, slug: id, name, avatar_url: null, bio: null, organisation_category: null, city_id: null });
  beforeEach(() => { h.rows.organiser_profiles = [org('o2', 'Zeta Nights'), org('o1', 'Alma Social')]; });

  it.each(['get_organiser_next_event_dates', 'get_organiser_event_counts', 'get_organiser_last_event_dates_v1'])('%s failing never calls anyone quiet', async (rpc) => {
    h.fails = (n) => n === rpc;
    show(<Organisers />);
    await screen.findAllByText('Alma Social');
    await waitFor(() => expect(h.calls.some(([n]) => n === rpc)).toBe(true));
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(document.body.textContent).not.toContain('No events yet');
    if (rpc !== 'get_organiser_last_event_dates_v1') expect(document.body.textContent).not.toContain('Quiet for now');
    expect(document.body.textContent!.indexOf('Alma Social')).toBeLessThan(document.body.textContent!.indexOf('Zeta Nights'));
  });

  it('with every read in, a quiet organiser still says so', async () => {
    show(<Organisers />);
    expect((await screen.findAllByText('No events yet')).length).toBeGreaterThan(0);
  });

  it('no query on the page turns an error into an empty answer', () => {
    expect(readFileSync('src/pages/Organisers.tsx', 'utf8')).not.toMatch(/if \(error\) return/);
  });
});

it('/discounts lists the London organisers for a first visit with no stored city (B34)', async () => {
  h.rows.get_discount_partners_with_next_event = [{ id: 'p1', name: 'Alma Social', photo_url: null, city: 'London', instagram: null }];
  show(<DiscountPartners />);
  await screen.findByText('Alma Social');
  expect(h.calls).toContainEqual(['get_discount_partners_with_next_event', { p_city_slug: 'london-gb' }]);
});

describe('useEntitySlugOrId (B64)', () => {
  const TABLES = [['dancer_profiles', 'dancer_profiles'], ['venues', 'venues'], ['events', 'resolve_public_event_ref_v1'], ['organiser_profiles', 'resolve_public_organiser_ref_v1']] as const;
  it.each(TABLES)('%s: a failure is isError, a miss is notFound, a failed refetch keeps the id', async (table, read) => {
    const qc = client();
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    h.fails = () => true;
    const { result } = renderHook(() => useEntitySlugOrId('ana', table), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.notFound).toBe(false);

    h.fails = () => false;
    act(() => result.current.refetch());
    await waitFor(() => expect(result.current.notFound).toBe(true));
    expect(result.current.isError).toBe(false);

    h.rows[read] = { id: 'id-1', slug: 'ana' };
    act(() => result.current.refetch());
    await waitFor(() => expect(result.current.id).toBe('id-1'));
    h.fails = () => true;
    await act(async () => { await qc.refetchQueries(); });
    expect(result.current).toMatchObject({ id: 'id-1', isError: false, notFound: false });
  });
});
