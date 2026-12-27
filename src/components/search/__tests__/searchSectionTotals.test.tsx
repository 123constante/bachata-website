// @vitest-environment jsdom
// B18: section headers state how many match, not how many rows were fetched.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  city: 'london-gb',
  payload: {} as Record<string, unknown>,
  fests: [] as { id: string; name: string; city: string; date: string; start_time: null; poster_url: null }[],
}));

vi.mock('@/lib/featureFlags', () => ({ flags: { navV2: false, searchExplore: true, searchV7: false, teacherDetail: false } }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => true }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: h.city }) }));
vi.mock('@/hooks/useSearchDiscoveryRows', () => ({ useSearchDiscoveryRows: () => ({ data: { people: [], events: [] }, isLoading: false }) }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ rpc: async () => ({ data: h.payload, error: null }) }) }));
vi.mock('@/lib/festivalsList', () => ({ fetchPublicFestivalsList: async () => h.fests, filterUpcomingFestivals: (r: unknown[]) => r }));
vi.mock('@/lib/searchTelemetry', () => ({ recordSearchQuery: vi.fn(), recordSearchResultClick: vi.fn() }));
vi.mock('../DiscoveryPanel', () => ({ DiscoveryPanel: () => null }));
vi.mock('../explore/ExplorePanel', () => ({ ExplorePanel: () => null }));

import { SearchOverlay } from '../SearchOverlay';

const events = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `e${i}`, name: `Sam Party ${i}`, poster_url: null, city_slug: 'london-gb', event_type: 'party', start_time: null }));
const person = (id: string) => ({ id, first_name: 'Sam', surname: id, display_name: null, photo_url: null, avatar_url: null, slug: null });
const fest = (id: string, city: string) => ({ id, name: `Sam Fest ${id}`, city, date: '2999-01-01', start_time: null, poster_url: null });

const mount = () => {
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><SearchOverlay open onClose={vi.fn()} /></MemoryRouter></QueryClientProvider>);
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'sam' } });
};
const header = (testId: string, label: string) =>
  within(screen.getByTestId(testId)).getByText((_, el) => el?.tagName === 'DIV' && !!el.querySelector(':scope > small') && !!el.textContent?.startsWith(label)).textContent;

async function typing(label: string) {
  mount();
  await waitFor(() => expect(header('search-typing-rows', label)).toBeTruthy());
  return header('search-typing-rows', label);
}
async function entered(label: string) {
  mount();
  fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
  await waitFor(() => expect(header('search-enter-results', label)).toBeTruthy());
  return header('search-enter-results', label);
}

beforeEach(() => { h.city = 'london-gb'; h.payload = {}; h.fests = []; window.localStorage.clear(); });
afterEach(cleanup);

describe.each([['typing rows', typing], ['enter results', entered]])('section totals: %s', (_, view) => {
  it('3 rows with a total of 57 shows (57)', async () => {
    h.payload = { events: events(3), section_counts: { events: 57 } };
    expect(await view('Events')).toContain('(57)');
  });
  it('no section_counts shows the row count', async () => {
    h.payload = { events: events(3) };
    expect(await view('Events')).toContain('(3)');
  });
  it('People adds up its people kinds', async () => {
    h.payload = { teachers: [person('t')], djs: [person('d')], dancers: [], section_counts: { teachers: 4, djs: 5, dancers: 6 } };
    expect(await view('People')).toContain('(15)');
  });
  it('a festival elsewhere is added to the total', async () => {
    h.payload = { events: events(3), section_counts: { events: 57 } };
    h.fests = [fest('f1', 'Barcelona')];
    expect(await view('Events')).toContain('(58)');
  });
  it('a festival here may already be in a capped total, so is not added twice', async () => {
    h.payload = { events: events(3), section_counts: { events: 57 } };
    h.fests = [fest('f1', 'London')];
    expect(await view('Events')).toContain('(57)');
  });
  it('an accented city name still matches its slug', async () => {
    h.city = 'sao-paulo-br';
    h.payload = { events: events(3), section_counts: { events: 57 } };
    h.fests = [fest('f1', 'S\u00e3o Paulo')];
    expect(await view('Events')).toContain('(57)');
  });
  it.each([['wroclaw-pl', 'Wroc\u0142aw'], ['lodz-pl', '\u0141\u00f3d\u017a']])('a city slug that drops a letter (%s) is not counted twice', async (slug, city) => {
    h.city = slug;
    h.payload = { events: events(3), section_counts: { events: 57 } };
    h.fests = [fest('f1', city)];
    expect(await view('Events')).toContain('(57)');
  });
});

it('enter-results chips carry the same totals as the headers', async () => {
  h.payload = { events: events(3), organisers: [{ id: 'o', name: 'Sam Org', avatar_url: null }], section_counts: { events: 57, organisers: 2 } };
  await entered('Events');
  const r = within(screen.getByTestId('search-enter-results'));
  expect(r.getByRole('tab', { name: /All\s*59/ })).toBeTruthy();
  expect(r.getByRole('tab', { name: /Events\s*57/ })).toBeTruthy();
  expect(r.getByRole('tab', { name: /Organisers\s*2/ })).toBeTruthy();
});

// The overlay fetches up to 30 rows a section and has no way to page past them.
it('enter results says the rest are not shown when a total is above the rows', async () => {
  h.payload = { events: events(30), section_counts: { events: 57 } };
  await entered('Events');
  expect(within(screen.getByTestId('search-enter-results')).getByText('Showing 30 of 57. Type more to narrow it down.')).toBeTruthy();
});
it('enter results adds no such line when every match is on screen', async () => {
  h.payload = { events: events(3), section_counts: { events: 3 } };
  await entered('Events');
  expect(within(screen.getByTestId('search-enter-results')).queryByText(/^Showing /)).toBeNull();
});
