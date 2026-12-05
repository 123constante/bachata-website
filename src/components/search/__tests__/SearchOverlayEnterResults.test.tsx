// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  flags: { navV2: false, searchExplore: true },
  mobile: true,
  navigate: vi.fn(),
  typing: [] as any[],
  full: [] as any[],
  loading: false,
  error: false,
  refetch: vi.fn(),
}));

vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => h.mobile }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london-gb' }) }));
vi.mock('@/hooks/useSearchDiscoveryRows', () => ({ useSearchDiscoveryRows: () => ({ data: { people: [], events: [] }, isLoading: false }) }));
vi.mock('@/hooks/usePublicSearch', () => ({
  usePublicSearch: (q: string) => ({ results: h.typing, isLoading: false, hasQuery: q.trim().length > 1, term: q.trim() }),
  usePublicSearchFull: () => ({ results: h.full, isLoading: h.loading, isError: h.error, refetch: h.refetch }),
}));
vi.mock('@/lib/imageCdn', () => ({ optimizedImageUrl: (u: string, w: number) => `/_vercel/image?url=${encodeURIComponent(u)}&w=${w}&q=70` }));
vi.mock('../DiscoveryPanel', () => ({ DiscoveryPanel: () => <div>DiscoveryPanelStub</div> }));
vi.mock('../explore/ExplorePanel', () => ({ ExplorePanel: ({ className }: { className?: string }) => <div data-testid="explore" className={className}>ExploreStub</div> }));
vi.mock('react-router-dom', async (orig) => ({ ...(await orig<typeof import('react-router-dom')>()), useNavigate: () => h.navigate }));

import { SearchOverlay } from '../SearchOverlay';

const row = (kind: string, id: string, title: string, extra: Record<string, unknown> = {}) =>
  ({ kind, id, title, subtitle: null, imageUrl: null, eventType: null, startTime: null, href: `/x/${id}`, ...extra });
const mount = () => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><SearchOverlay open onClose={vi.fn()} /></MemoryRouter></QueryClientProvider>);
const box = () => screen.getByRole('combobox') as HTMLInputElement;
const type = (v: string) => fireEvent.change(box(), { target: { value: v } });
const enter = () => fireEvent.keyDown(box(), { key: 'Enter' });
const results = () => screen.queryByTestId('search-enter-results');
const FULL = () => [row('event', 'e1', 'Sam Party'), row('event', 'e2', 'Sam Social'), row('organiser', 'o1', 'Sam Org'), row('teacher', 't1', 'Sam Lee', { roles: ['teacher'] })];

beforeEach(() => { h.flags.navV2 = false; h.flags.searchExplore = true; h.mobile = true; h.typing = []; h.full = FULL(); h.loading = false; h.error = false; h.navigate.mockReset(); h.refetch.mockReset(); window.localStorage.clear(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('search Enter results (explore, phone)', () => {
  it('Enter with 2+ chars shows results inside the overlay, no navigation', () => {
    mount(); type('sam'); enter();
    expect(results()).toBeTruthy();
    expect(results()!.textContent).toContain('Results for “sam”');
    expect(h.navigate).not.toHaveBeenCalled();
  });
  it('tabs filter sections and counts match', () => {
    mount(); type('sam'); enter();
    const r = within(results()!);
    expect(r.getByRole('tab', { name: /All\s*4/ })).toBeTruthy();
    expect(r.getByRole('tab', { name: /Events\s*2/ })).toBeTruthy();
    expect(r.getByRole('tab', { name: /Organisers\s*1/ })).toBeTruthy();
    expect(r.getByRole('tab', { name: /People\s*1/ })).toBeTruthy();
    fireEvent.click(r.getByRole('tab', { name: /Organisers/ }));
    expect(results()!.textContent).toContain('Sam Org');
    expect(results()!.textContent).not.toContain('Sam Party');
    expect(results()!.textContent).not.toContain('Sam Lee');
    fireEvent.click(r.getByRole('tab', { name: /People/ }));
    expect(results()!.textContent).toContain('Sam Lee');
    expect(results()!.textContent).not.toContain('Sam Org');
  });
  it('Enter with a highlighted row still navigates to it', () => {
    h.typing = [row('event', 'e1', 'Sam Party')];
    mount(); type('sam');
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    enter();
    expect(h.navigate).toHaveBeenCalledWith('/x/e1', { replace: true });
    expect(results()).toBeNull();
  });
  it('Search all row tap shows results', () => {
    mount(); type('sam');
    fireEvent.click(screen.getAllByRole('option')[0]);
    expect(results()).toBeTruthy();
    expect(h.navigate).not.toHaveBeenCalled();
  });
  it('Recent row tap shows results', () => {
    window.localStorage.setItem('bc_omnibox_recent_v1', JSON.stringify(['salsa']));
    mount(); act(() => box().focus());
    const rows = screen.getByTestId('recent-list');
    fireEvent.click(within(rows).getByText('salsa'));
    expect(results()).toBeTruthy();
    expect(h.navigate).not.toHaveBeenCalled();
  });
  it('no match: empty state with Clear search that clears the box', () => {
    h.full = [];
    mount(); type('zzz'); enter();
    const t = results()!.textContent ?? '';
    expect(t).toContain('Nothing for “zzz”');
    expect(t).toContain('Check the spelling, try fewer letters.');
    fireEvent.click(within(results()!).getByRole('button', { name: 'Clear search' }));
    expect(box().value).toBe('');
    expect(results()).toBeNull();
  });
  it('loading shows a skeleton, never blank', () => {
    h.loading = true;
    mount(); type('sam'); enter();
    expect(screen.getByTestId('enter-results-loading')).toBeTruthy();
  });
  it('RPC error: message and Retry, typed text kept', () => {
    h.error = true;
    mount(); type('sam'); enter();
    expect(results()!.textContent).toContain('Couldn’t search just now.');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(h.refetch).toHaveBeenCalled();
    expect(box().value).toBe('sam');
  });
  it('typing again returns to typing rows', () => {
    h.typing = [row('event', 'e1', 'Sam Party')];
    mount(); type('sam'); enter();
    expect(results()).toBeTruthy();
    type('samb');
    expect(results()).toBeNull();
    expect(screen.getByTestId('search-typing-rows')).toBeTruthy();
  });
  it('back arrow with results open clears and returns to filters', () => {
    mount(); type('sam'); enter();
    fireEvent.click(screen.getByRole('button', { name: /Close search|Back to filters/ }));
    expect(results()).toBeNull();
    expect(box().value).toBe('');
    expect(screen.getByTestId('explore').className).not.toContain('hidden');
  });
  it('event with no image shows a letter tile', () => {
    mount(); type('sam'); enter();
    expect(screen.getAllByTestId('letter-tile')[0].textContent).toBe('S');
  });
  it('single char Enter does nothing', () => {
    mount(); type('s'); enter();
    expect(results()).toBeNull();
    expect(h.navigate).not.toHaveBeenCalled();
  });
  it('tapping a result navigates to its href', () => {
    mount(); type('sam'); enter();
    fireEvent.click(within(results()!).getByRole('button', { name: /SamOrg/ }));
    expect(h.navigate).toHaveBeenCalledWith('/x/o1', { replace: true });
  });
  it('flag OFF: Enter still navigates to the search page', () => {
    h.flags.searchExplore = false;
    mount(); type('sam'); enter();
    expect(results()).toBeNull();
    expect(h.navigate).toHaveBeenCalledWith('/city/london-gb/search?q=sam', undefined);
  });
  it('desktop: Enter still navigates to the search page', () => {
    h.mobile = false;
    mount(); type('sam'); enter();
    expect(results()).toBeNull();
    expect(h.navigate).toHaveBeenCalledWith(expect.stringContaining('/search?q=sam'), undefined);
  });
  it('a tab with 0 results shows the empty message; Show all returns to All', () => {
    h.full = [row('event', 'e1', 'Sam Party'), row('teacher', 't1', 'Sam Lee', { roles: ['teacher'] })];
    mount(); type('sam'); enter();
    fireEvent.click(within(results()!).getByRole('tab', { name: /Organisers/ }));
    const empty = screen.getByTestId('enter-results-tab-empty');
    expect(empty.textContent).toContain('No organisers for \u201Csam\u201D');
    expect(empty.textContent).toContain('Try the All tab.');
    expect(within(results()!).getByRole('tab', { name: /All/ })).toBeTruthy();
    fireEvent.click(within(empty).getByRole('button', { name: 'Show all' }));
    expect(screen.queryByTestId('enter-results-tab-empty')).toBeNull();
    expect(results()!.textContent).toContain('Sam Party');
  });
  it('event card image uses width 480, never 400', () => {
    h.full = [row('event', 'e1', 'Sam Party', { imageUrl: 'https://x.test/a.jpg' })];
    mount(); type('sam'); enter();
    const src = results()!.querySelector('img')!.getAttribute('src')!;
    expect(decodeURIComponent(src)).toMatch(/w=480|width=480/);
    expect(decodeURIComponent(src)).not.toMatch(/(w|width)=400/);
  });
  it('image load error falls back to the letter tile', () => {
    h.full = [row('event', 'e1', 'Sam Party', { imageUrl: 'https://x.test/a.jpg' })];
    mount(); type('sam'); enter();
    expect(screen.queryByTestId('letter-tile')).toBeNull();
    fireEvent.error(results()!.querySelector('img')!);
    expect(screen.getByTestId('letter-tile').textContent).toBe('S');
  });
});
