// @vitest-environment jsdom
/**
 * B13 (event style labels reach p_styles), B18 (true counts from section_counts),
 * B99 (no links to missing pages). RPCs mocked; shapes as answered on prod.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';

const flagState = vi.hoisted(() => ({ searchV5: true, searchV7: true, teacherDetail: true }));
const rpc = vi.hoisted(() => vi.fn());

vi.mock('@/lib/featureFlags', () => ({ flags: flagState }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ rpc }) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/lib/festivalsList', () => ({
  fetchPublicFestivalsList: async () => [],
  filterUpcomingFestivals: (rows: unknown[]) => rows,
}));
vi.mock('@/lib/searchClickTelemetry', () => ({ recordSearchResultClick: vi.fn() }));
vi.mock('@/lib/seo', () => ({ useSeo: () => undefined, buildSeoForRoute: () => ({}) }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london' }) }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
// The real drawer is vaul (no layout in jsdom): render its content inline.
vi.mock('@/components/ui/drawer', () => {
  const Pass = ({ children }: { children: ReactNode }) => <div>{children}</div>;
  return { Drawer: Pass, DrawerContent: Pass, DrawerClose: Pass, DrawerTitle: Pass };
});

import SearchResults from '@/pages/SearchResults';
import { ExplorePanel } from '@/components/search/explore/ExplorePanel';
import { VenueBlock } from '@/modules/event-page/bento/blocks/VenueBlock';
import { searchPublicV3 } from '@/lib/searchRpc';

const STYLES = ['Bachata', 'Sensual Bachata', 'Dominican Bachata', 'Salsa', 'Kizomba', 'Urban Kiz', 'Zouk', 'Brazilian Zouk'];

const envelope = (over: Record<string, unknown> = {}) => ({
  query: 'sam', events: [], organisers: [], venues: [], vendors: [], cities: [], people: [],
  teachers: [], djs: [], dancers: [], total_count: 0, did_you_mean: null, ...over,
});
const answer = (over: Record<string, unknown> = {}) => rpc.mockImplementation(async (fn: string) => ({
  data: fn.startsWith('search_public') ? envelope(over) : [], error: null,
}));
const venues = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `v${i}`, name: `Hall ${i}`, photo_url: null, address: null }));
const person = (over: Record<string, unknown> = {}) => ({
  id: 'p1', first_name: 'Sam', surname: 'Lee', display_name: 'Sam Lee', photo_url: null, avatar_url: null,
  slug: null, roles: ['dancer'], primary_role: 'dancer', ...over,
});

const wrap = (node: ReactNode, url = '/search?q=sam') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[url]}>{node}</MemoryRouter>
  </QueryClientProvider>,
);
const searchArgs = () => rpc.mock.calls.filter((c) => String(c[0]).startsWith('search_public')).map((c) => c[1]);

beforeEach(() => { flagState.searchV7 = true; rpc.mockReset(); answer(); });
afterEach(cleanup);

describe('B13: event style labels reach p_styles', () => {
  it.each(STYLES)('/search: %s', async (style) => {
    wrap(<SearchResults />);
    fireEvent.click(screen.getByRole('button', { name: style }));
    await waitFor(() => expect(searchArgs().some((a) => a.p_styles?.join() === style)).toBe(true));
  });
  it.each(STYLES)('Explore: %s', async (style) => {
    wrap(<ExplorePanel citySlug="london" view="filters" onShowResults={vi.fn()} onNavigate={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: style }));
    await waitFor(() => expect(searchArgs().some((a) => a.p_styles?.join() === style)).toBe(true));
  });
  it('an old style in the URL still searches, and can be unticked', async () => {
    wrap(<SearchResults />, '/search?q=sam&styles=Salsa%20On1');
    await waitFor(() => expect(searchArgs()[0]?.p_styles).toEqual(['Salsa On1']));
    fireEvent.click(screen.getByRole('button', { name: 'Salsa On1' }));
    await waitFor(() => expect(searchArgs().at(-1)?.p_styles).toBeNull());
  });
});

describe('B18: true counts', () => {
  it('/search asks for 50 rows a section', async () => {
    wrap(<SearchResults />);
    await waitFor(() => expect(searchArgs()[0]?.p_section_limit).toBe(50));
  });
  it('totals come from section_counts, "x of y" when rows are short', async () => {
    answer({ venues: venues(50), total_count: 50, section_counts: { venues: 119, events: 0, organisers: 0, people: 0, vendors: 0, cities: 0 } });
    wrap(<SearchResults />);
    expect(await screen.findByText('(50 of 119)')).toBeTruthy();
    expect(screen.getByRole('tab', { name: /All\s*119/ })).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Venues\s*119/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Show 50 of 119 results' })).toBeTruthy();
  });
  it('without section_counts: today\'s numbers', async () => {
    answer({ venues: venues(3), total_count: 3 });
    wrap(<SearchResults />);
    expect(await screen.findByText('(3)')).toBeTruthy();
    expect(screen.getByRole('tab', { name: /All\s*3/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Show 3 results' })).toBeTruthy();
  });
  it('Explore button uses section_counts.events', async () => {
    answer({ event_count: 8, section_counts: { events: 119 } });
    wrap(<ExplorePanel citySlug="london" view="filters" onShowResults={vi.fn()} onNavigate={vi.fn()} />);
    expect(await screen.findByRole('button', { name: 'Show 119 events' })).toBeTruthy();
  });
});

describe('B99: no links to missing pages', () => {
  it.each([
    ['linkable false', { linkable: false, linkable_roles: [] }, null],
    ['linkable false, no role list', { linkable: false }, null],
    ['only a listed role is linked', { roles: ['dj', 'dancer'], primary_role: 'dj', linkable: false, linkable_roles: ['dancer'] }, '/dancers/p1'],
    ['missing flag', {}, '/dancers/p1'],
  ])('person row: %s', async (_n, over, href) => {
    answer({ people: [person(over)], total_count: 1 });
    wrap(<SearchResults />);
    const name = await screen.findByText((_t, el) => el?.textContent === 'Sam Lee' && el.className.includes('font-bold'));
    expect(name.closest('a')?.getAttribute('href') ?? null).toBe(href);
  });
  it.each([
    ['linkable false', { linkable: false }, null],
    ['missing flag', {}, '/teachers/p1'],
  ])('teacher card: %s', async (_n, over, href) => {
    flagState.searchV7 = false;
    answer({ teachers: [person(over)], total_count: 1 });
    wrap(<SearchResults />);
    const title = await screen.findByRole('heading', { level: 3 });
    expect(title.closest('a')?.getAttribute('href') ?? null).toBe(href);
  });
  it('overlay teacher row with linkable false goes to the search page, not the teacher page', async () => {
    flagState.searchV7 = false;
    answer({ teachers: [person({ linkable: false })] });
    const [row] = await searchPublicV3('sam', null);
    expect(row.href).toBe('/search?q=Sam%20Lee');
  });

  const location = (over: Record<string, unknown> = {}) => ({
    venueId: 'v1', venueName: 'The Table', address: '35 Battersea Rise', postcode: null, cityName: 'London',
    venueImageUrl: null, transportJson: null, ...over,
  }) as never;
  it('VenueBlock: linkable false is plain text', () => {
    const { container } = wrap(<VenueBlock location={location({ venueLinkable: false })} />);
    expect(screen.getByText('The Table')).toBeTruthy();
    expect(screen.getByTitle(/35 Battersea Rise/).className).not.toContain('underline');
    expect(container.querySelector('a')).toBeNull();
  });
  it('VenueBlock: missing flag still links', () => {
    const { container } = wrap(<VenueBlock location={location()} />);
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/venue-entity/v1');
  });
});
