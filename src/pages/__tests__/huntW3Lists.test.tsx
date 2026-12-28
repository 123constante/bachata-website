// @vitest-environment jsdom
/** Hunt wave 3, directory and search: B19, B20, B22, B96, B105. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { installJsdomPolyfills } from '../../../tests/client/jsdomPolyfills';

const h = vi.hoisted(() => ({
  videographers: [] as unknown[],
  venues: [] as unknown[],
  vendors: [] as unknown[],
  directory: vi.fn(),
}));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/modules/people-directory/PeopleChips', () => ({ PeopleChips: () => null, peopleChipRows: () => [] }));
vi.mock('@/lib/seo', () => ({ useSeo: () => {}, buildSeoForRoute: () => ({}) }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: null }) }));
vi.mock('@/integrations/supabase/client', () => {
  const chain: Record<string, unknown> = {};
  chain.select = () => chain;
  chain.eq = () => chain;
  chain.order = () => Promise.resolve({ data: h.videographers, error: null });
  return { supabase: { from: () => chain, rpc: () => Promise.resolve({ data: [{ id: 'v1', business_name: 'Shop', product_categories: ['Shoes'] }], error: null }) } };
});
vi.mock('@/services/venuePublicService', async (orig) => ({
  ...(await orig<typeof import('@/services/venuePublicService')>()),
  fetchPublicVenuesList: async () => h.venues,
}));
vi.mock('@/hooks/vendor/useVendorDirectory', () => ({
  useVendorDirectory: (args: unknown) => {
    h.directory(args);
    return { vendors: h.vendors, total: h.vendors.length, loading: false, error: null };
  },
}));
vi.mock('@/hooks/useSearchResults', () => ({
  ALL_CITIES: 'all',
  useSearchResults: () => ({ data: undefined, isLoading: false, error: null }),
}));
vi.mock('@/modules/person-page/badges', () => ({ usePeopleBadges: () => ({ badges: new Map() }) }));

import Videographers from '../Videographers';
import Venues from '../Venues';
import SearchResults, { FILTER_PARAMS } from '../SearchResults';
import Vendors from '../Vendors';
import VendorDetail from '../VendorDetail';

const seenUrl = vi.fn();
const url = () => seenUrl.mock.lastCall?.[0] as string;
const Where = () => {
  const l = useLocation();
  seenUrl(l.pathname + l.search);
  return null;
};
const mount = (at: string, path: string, page: ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[at]}>
        <Routes><Route path={path} element={page} /></Routes>
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => { installJsdomPolyfills(); h.videographers = []; h.venues = []; h.vendors = []; h.directory.mockClear(); });
afterEach(cleanup);

describe('hunt_w3_b19_fixed videographers', () => {
  const row = (over: object) => ({ id: 'a', business_name: 'Films', website: null, instagram: null, videography_styles: [], ...over });
  it.each([
    ['website', { website: 'films.example' }, 'https://films.example/'],
    ['instagram link', { instagram: 'https://www.instagram.com/films' }, 'https://instagram.com/films'],
    ['instagram handle', { instagram: '@films.ldn' }, 'https://instagram.com/films.ldn'],
  ])('View Portfolio links to the %s', async (_n, over, href) => {
    h.videographers = [row(over)];
    mount('/videographers', '/videographers', <Videographers />);
    expect((await screen.findByRole('link', { name: /View Portfolio/ })).getAttribute('href')).toBe(href);
  });
  it('has no dead button or tab', async () => {
    h.videographers = [row({ website: 'javascript:alert(1)' })];
    mount('/videographers', '/videographers', <Videographers />);
    await screen.findByText('Films');
    expect(screen.queryAllByRole('button')).toEqual([]);
    expect(screen.queryByText(/View Portfolio/)).toBeNull();
  });
});

describe('hunt_w3_b20_fixed venues outside London', () => {
  const venue = (city_name: string, postcode: string | null) => ({
    id: city_name, slug: city_name, name: `Room ${city_name}`, city_name, postcode, address: null, nearest_station: null,
    day_pattern: [], upcoming_event_count: 0, next_event_iso: null,
  });
  it.each([
    ['birmingham-gb', 'Birmingham', 'B43 5AA'],
    ['budapest-hu', 'Budapest', '1051'],
  ])('%s never says London', async (slug, name, postcode) => {
    h.venues = [venue(name, postcode)];
    const { container } = mount(`/city/${slug}/venues`, '/city/:slug/venues', <Venues />);
    await screen.findByText(`Room ${name}`);
    expect(container.textContent).not.toContain('London');
    // The page of 2026-12-28 has an area picker for London only; the city's name heads the list.
    expect(screen.queryByRole('group', { name: 'Pick an area' })).toBeNull();
    expect(container.textContent).not.toContain('your area');
    expect(screen.getByRole('heading', { name: `Coming up ${name}` })).toBeTruthy();
  });
});

describe('hunt_w3_b22_fixed search Clear all', () => {
  it('counts level and clears every filter param', async () => {
    const values: Record<(typeof FILTER_PARAMS)[number], string> = {
      time: 'all', eformat: 'course', ecat: 'party', styles: 'Sensual', from: '2026-01-01', to: '2026-02-01', city: 'all', level: 'mixed',
    };
    mount(`/search?${new URLSearchParams({ q: 'x', type: 'events', ...values })}`, '/search', <SearchResults />);
    const filters = screen.getByRole('button', { name: /Filters/ });
    expect(filters.textContent).toContain('7'); // from + to is one group
    fireEvent.click(filters);
    fireEvent.click(await screen.findByText('Clear all'));
    await waitFor(() => expect(url()).toBe('/search?q=x&type=events'));
  });
});

describe('hunt_w3_b96_fixed vendor links', () => {
  it('Vendors reads the filters from the URL and writes them back', async () => {
    mount('/vendors?category=Shoes&city=Leeds&search=ab&page=2', '/vendors', <Vendors />);
    expect(h.directory).toHaveBeenLastCalledWith(expect.objectContaining({ category: 'Shoes', city: 'Leeds', search: 'ab', page: 2 }));
    fireEvent.change(screen.getByPlaceholderText('Filter by category'), { target: { value: 'Hats ' } });
    expect((screen.getByPlaceholderText('Filter by category') as HTMLInputElement).value).toBe('Hats ');
    await waitFor(() => expect(url()).toContain('category=Hats+'));
  });
  it.each([
    ['Search by business name', 'search'],
    ['Filter by city', 'city'],
    ['Filter by category', 'category'],
  ])('typing in "%s" on page 2 goes back to page 1', async (placeholder, key) => {
    mount('/vendors?page=2', '/vendors', <Vendors />);
    fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value: 'sho' } });
    expect(h.directory).toHaveBeenLastCalledWith(expect.objectContaining({ [key]: 'sho', page: 1 }));
    await waitFor(() => expect(url()).toBe(`/vendors?${key}=sho`));
  });
  it.each([['products', 'Products'], ['nonsense', 'Overview']])('?tab=%s opens %s', async (tab, label) => {
    mount(`/vendors/v1?tab=${tab}`, '/vendors/:id', <VendorDetail />);
    expect((await screen.findByRole('tab', { name: label })).getAttribute('aria-selected')).toBe('true');
  });
  it('every query key linked to a vendor page is read by it', () => {
    const src = (f: string) => readFileSync(`src/pages/${f}.tsx`, 'utf8');
    const all = src('Vendors') + src('VendorDetail');
    for (const [, path, key] of all.matchAll(/[`"'](\/vendors(?:\/\$\{[^}]+\})?)\?(\w+)=/g)) {
      const target = src(path === '/vendors' ? 'Vendors' : 'VendorDetail');
      expect(target, `${path}?${key}`).toMatch(new RegExp(`\\.get\\(["']${key}["']\\)`));
    }
  });
});

describe('hunt_w3_b105_fixed vendors empty states', () => {
  it.each([
    ['/vendors', 'No vendors listed yet.'],
    ['/vendors?category=Shoes', 'No vendors found for the current filters.'],
    ['/vendors?page=9', 'No vendors found for the current filters.'],
  ])('%s says %s, with no pager', (at, text) => {
    mount(at, '/vendors', <Vendors />);
    expect(screen.getByText(text)).toBeTruthy();
    expect(screen.queryByText(/Page \d+ of/)).toBeNull();
  });
  it('the filtered state resets', async () => {
    mount('/vendors?category=Shoes', '/vendors', <Vendors />);
    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    await waitFor(() => expect(url()).toBe('/vendors'));
  });
});
