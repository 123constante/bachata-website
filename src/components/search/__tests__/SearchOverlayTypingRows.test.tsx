// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  flags: { navV2: false, searchExplore: true },
  mobile: true,
  navigate: vi.fn(),
  results: [] as any[],
  loading: false,
}));

vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => h.mobile }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london-gb' }) }));
vi.mock('@/hooks/useSearchDiscoveryRows', () => ({ useSearchDiscoveryRows: () => ({ data: { people: [], events: [] }, isLoading: false }) }));
vi.mock('@/hooks/usePublicSearch', () => ({
  usePublicSearch: (q: string) => ({ results: h.results, isLoading: h.loading, hasQuery: q.trim().length > 0, term: q.trim() }),
  usePublicSearchFull: () => ({ results: [], isLoading: false, isError: false, refetch: () => undefined }),
}));
vi.mock('../DiscoveryPanel', () => ({ DiscoveryPanel: () => <div>DiscoveryPanelStub</div> }));
vi.mock('../explore/ExplorePanel', () => ({ ExplorePanel: ({ className }: { className?: string }) => <div data-testid="explore" className={className}>ExploreStub</div> }));
vi.mock('react-router-dom', async (orig) => ({ ...(await orig<typeof import('react-router-dom')>()), useNavigate: () => h.navigate }));

import { SearchOverlay } from '../SearchOverlay';

const row = (kind: string, id: string, title: string, extra: Record<string, unknown> = {}) =>
  ({ kind, id, title, subtitle: null, imageUrl: null, eventType: null, startTime: null, href: `/x/${id}`, ...extra });
const mount = () => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><SearchOverlay open onClose={vi.fn()} /></MemoryRouter></QueryClientProvider>);
const box = () => screen.getByRole('combobox') as HTMLInputElement;
const type = (v: string) => fireEvent.change(box(), { target: { value: v } });

beforeEach(() => { h.flags.navV2 = false; h.flags.searchExplore = true; h.mobile = true; h.results = []; h.loading = false; h.navigate.mockReset(); window.localStorage.clear(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('search typing rows (explore, phone)', () => {
  it('3 groups: headings with counts, in order', () => {
    h.results = [row('event', 'e1', 'Sam Party'), row('venue', 'v1', 'Sam Hall'), row('teacher', 't1', 'Sam Lee'), row('dj', 'd1', 'Sam DJ')];
    mount(); type('sam');
    const wrap = screen.getByTestId('search-typing-rows');
    expect(wrap.querySelector('#search-overlay-listbox')).toBeTruthy();
    const txt = wrap.textContent ?? '';
    expect(txt.indexOf('Events')).toBeLessThan(txt.indexOf('Venues'));
    expect(txt.indexOf('Venues')).toBeLessThan(txt.indexOf('People'));
    expect(txt).toContain('(2)');
    expect(screen.getAllByRole('option').length).toBe(5);
  });
  it('one group only', () => {
    h.results = [row('venue', 'v1', 'Sam Hall')];
    mount(); type('sam');
    const txt = screen.getByTestId('search-typing-rows').textContent ?? '';
    expect(txt).toContain('Venues');
    expect(txt).not.toContain('Events');
  });
  it('no match: empty state and Search-all row', () => {
    mount(); type('zzz');
    const txt = screen.getByTestId('search-typing-rows').textContent ?? '';
    expect(txt).toContain('Nothing found for “zzz”');
    expect(txt).toContain('try fewer letters');
    expect(screen.getAllByRole('option').length).toBe(1);
  });
  it('loading with no rows: Search-all only, no empty state', () => {
    h.loading = true;
    mount(); type('sa');
    const txt = screen.getByTestId('search-typing-rows').textContent ?? '';
    expect(txt).not.toContain('Nothing found');
    expect(screen.getAllByRole('option').length).toBe(1);
  });
  it('person without photo shows letter fallback', () => {
    h.results = [row('teacher', 't1', 'ana Ruiz')];
    mount(); type('ana');
    expect(screen.getByText('A')).toBeTruthy();
  });
  it('event without photo shows icon fallback, no letter', () => {
    h.results = [row('event', 'e1', 'Zouk Night')];
    mount(); type('zouk');
    const opt = screen.getAllByRole('option')[1];
    expect(opt.querySelector('svg')).toBeTruthy();
    expect(opt.querySelector('img')).toBeNull();
  });
  it('tap a row navigates and saves recent', () => {
    h.results = [row('event', 'e1', 'Sam Party', { href: '/event/e1' })];
    mount(); type('sam');
    fireEvent.click(screen.getAllByRole('option')[1]);
    expect(h.navigate).toHaveBeenCalledWith('/event/e1', { replace: true });
    expect(window.localStorage.getItem('bc_omnibox_recent_v1')).toContain('sam');
  });
  it('ArrowDown + Enter picks a row', () => {
    h.results = [row('event', 'e1', 'Sam Party', { href: '/event/e1' })];
    mount(); type('sam');
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(h.navigate).toHaveBeenCalledWith('/event/e1', { replace: true });
  });
  it('Enter on Search-all shows results in the overlay (no navigation)', () => {
    h.results = [row('event', 'e1', 'Sam Party')];
    mount(); type('sam');
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(h.navigate).not.toHaveBeenCalled();
    expect(screen.getByTestId('search-enter-results')).toBeTruthy();
  });
  it('flag off: old light body, no typing rows', () => {
    h.flags.searchExplore = false; h.results = [row('event', 'e1', 'Sam Party')];
    mount(); type('sam');
    expect(screen.queryByTestId('search-typing-rows')).toBeNull();
    expect(screen.getAllByRole('option').length).toBe(2);
  });
  it('desktop: unchanged', () => {
    h.mobile = false; h.results = [row('event', 'e1', 'Sam Party')];
    mount(); type('sam');
    expect(screen.queryByTestId('search-typing-rows')).toBeNull();
  });
  it('clearing text removes rows and returns to Explore', () => {
    h.results = [row('event', 'e1', 'Sam Party')];
    mount(); type('sam'); type('');
    expect(screen.queryByTestId('search-typing-rows')).toBeNull();
    expect(screen.getByTestId('explore').className).not.toContain('hidden');
  });
});
