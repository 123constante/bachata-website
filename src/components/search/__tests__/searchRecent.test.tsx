// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  flags: { navV2: false, searchExplore: true },
  mobile: true,
  navigate: vi.fn(),
}));

vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => h.mobile }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london-gb' }) }));
vi.mock('@/hooks/useSearchDiscoveryRows', () => ({ useSearchDiscoveryRows: () => ({ data: { people: [], events: [] }, isLoading: false }) }));
vi.mock('@/hooks/usePublicSearch', () => ({
  usePublicSearch: (q: string) => ({ results: [], isLoading: false, hasQuery: q.trim().length > 0, term: q.trim() }),
  usePublicSearchFull: () => ({ results: [], isLoading: false, isError: false, refetch: () => undefined }),
}));
vi.mock('../DiscoveryPanel', () => ({ DiscoveryPanel: () => <div>DiscoveryPanelStub</div> }));
vi.mock('../explore/ExplorePanel', () => ({ ExplorePanel: ({ className }: { className?: string }) => <div data-testid="explore" className={className}>ExploreStub</div> }));
vi.mock('react-router-dom', async (orig) => ({ ...(await orig<typeof import('react-router-dom')>()), useNavigate: () => h.navigate }));

import { SearchOverlay } from '../SearchOverlay';

const KEY = 'bc_omnibox_recent_v1';
const mount = () => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><SearchOverlay open onClose={vi.fn()} /></MemoryRouter></QueryClientProvider>);
const box = () => screen.getByRole('combobox') as HTMLInputElement;
const focus = () => { box().focus(); fireEvent.focus(box()); };
const seed = (a: string[]) => window.localStorage.setItem(KEY, JSON.stringify(a));

beforeEach(() => { h.flags.navV2 = false; h.flags.searchExplore = true; h.mobile = true; h.navigate.mockReset(); window.localStorage.clear(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('search overlay Recent list', () => {
  it('focused + empty + recents: shows list, hides Explore (kept mounted)', () => {
    seed(['Sam', 'Salsa']); mount();
    expect(screen.queryByTestId('recent-list')).toBeNull();
    focus();
    expect(screen.getByText('Recent')).toBeTruthy();
    expect(screen.getByText('Sam')).toBeTruthy();
    expect(screen.getByText('Clear all')).toBeTruthy();
    expect(screen.getByTestId('explore').className).toContain('hidden');
  });
  it('focused + empty + no recents: empty state, no Clear all', () => {
    mount(); focus();
    expect(screen.getByText('Your searches show up here')).toBeTruthy();
    expect(screen.getByText('Type a name, venue or night to start.')).toBeTruthy();
    expect(screen.queryByText('Clear all')).toBeNull();
  });
  it('focused + text: normal results path, no Recent list', () => {
    seed(['Sam']); mount(); focus();
    fireEvent.change(box(), { target: { value: 'ab' } });
    expect(screen.queryByTestId('recent-list')).toBeNull();
  });
  it('X removes one term, list stays', () => {
    seed(['Sam', 'Salsa']); mount(); focus();
    fireEvent.click(screen.getByLabelText('Remove Sam'));
    expect(screen.queryByText('Sam')).toBeNull();
    expect(screen.getByText('Salsa')).toBeTruthy();
    expect(JSON.parse(window.localStorage.getItem(KEY) as string)).toEqual(['Salsa']);
  });
  it('Clear all empties the list', () => {
    seed(['Sam']); mount(); focus();
    fireEvent.click(screen.getByText('Clear all'));
    expect(screen.getByText('Your searches show up here')).toBeTruthy();
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });
  it('tap row runs the search and blurs', () => {
    seed(['Sam']); mount(); focus();
    fireEvent.click(screen.getByText('Sam'));
    expect(h.navigate).not.toHaveBeenCalled();
    expect(screen.getByTestId('search-enter-results')).toBeTruthy();
    expect(document.activeElement).not.toBe(box());
  });
  it('blur with empty text returns Explore', () => {
    seed(['Sam']); mount(); focus();
    fireEvent.blur(box());
    expect(screen.queryByTestId('recent-list')).toBeNull();
    expect(screen.getByTestId('explore').className).not.toContain('hidden');
  });
  it('clearing text while focused returns to Recent', () => {
    seed(['Sam']); mount(); focus();
    fireEvent.change(box(), { target: { value: 'ab' } });
    fireEvent.click(screen.getByLabelText('Clear search'));
    expect(screen.getByTestId('recent-list')).toBeTruthy();
  });
  it('flag off or desktop: no Recent list', () => {
    seed(['Sam']);
    h.flags.searchExplore = false; mount(); focus();
    expect(screen.queryByTestId('recent-list')).toBeNull();
    cleanup(); h.flags.searchExplore = true; h.mobile = false; mount(); focus();
    expect(screen.queryByTestId('recent-list')).toBeNull();
  });
  it('localStorage throws: empty state, no crash', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied'); });
    mount(); focus();
    expect(screen.getByText('Your searches show up here')).toBeTruthy();
  });
});

describe('search overlay Recent list: focus and back', () => {
  it('mouseDown and pointerDown on the list, a row X and the clear X are default-prevented; focus stays', () => {
    seed(['Sam']); mount(); focus();
    const list = screen.getByTestId('recent-list');
    expect(fireEvent.mouseDown(list)).toBe(false);
    expect(fireEvent.pointerDown(list)).toBe(false);
    const rx = screen.getByLabelText('Remove Sam');
    expect(fireEvent.mouseDown(rx)).toBe(false);
    expect(fireEvent.pointerDown(rx)).toBe(false);
    expect(document.activeElement).toBe(box());
    fireEvent.change(box(), { target: { value: 'ab' } });
    const cx = screen.getByLabelText('Clear search');
    expect(fireEvent.mouseDown(cx)).toBe(false);
    expect(fireEvent.pointerDown(cx)).toBe(false);
    fireEvent.click(cx);
    expect(document.activeElement).toBe(box());
  });
  it('Back while Recent shows: overlay stays open, text cleared, input blurred, Explore visible', () => {
    const onClose = vi.fn();
    seed(['Sam']);
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><SearchOverlay open onClose={onClose} /></MemoryRouter></QueryClientProvider>);
    focus();
    expect(fireEvent.mouseDown(screen.getByLabelText('Close search'))).toBe(false);
    fireEvent.click(screen.getByLabelText('Close search'));
    expect(onClose).not.toHaveBeenCalled();
    expect(box().value).toBe('');
    expect(document.activeElement).not.toBe(box());
    fireEvent.blur(box());
    expect(screen.queryByTestId('recent-list')).toBeNull();
    expect(screen.getByTestId('explore').className).not.toContain('hidden');
  });
  it('Back with Explore showing and no text still closes the overlay', () => {
    const onClose = vi.fn();
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><SearchOverlay open onClose={onClose} /></MemoryRouter></QueryClientProvider>);
    fireEvent.click(screen.getByLabelText('Close search'));
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(onClose).toHaveBeenCalled();
  });
  const mountWith = (onClose: () => void) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><SearchOverlay open onClose={onClose} /></MemoryRouter></QueryClientProvider>);
  const pop = () => act(() => { window.dispatchEvent(new PopStateEvent('popstate')); });
  it('phone popstate while Recent shows: stays open, Explore back; second popstate closes', () => {
    const onClose = vi.fn();
    seed(['Sam']); mountWith(onClose); focus();
    expect(screen.getByTestId('recent-list')).toBeTruthy();
    pop();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.blur(box());
    expect(screen.queryByTestId('recent-list')).toBeNull();
    expect(screen.getByTestId('explore').className).not.toContain('hidden');
    pop();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('phone popstate with text typed: text cleared, stays open; second popstate closes', () => {
    const onClose = vi.fn();
    mountWith(onClose); focus();
    fireEvent.change(box(), { target: { value: 'ab' } });
    pop();
    expect(onClose).not.toHaveBeenCalled();
    expect(box().value).toBe('');
    fireEvent.blur(box());
    expect(screen.getByTestId('explore').className).not.toContain('hidden');
    pop();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('navV2-only overlay (explore flag off): popstate with text typed closes on the first Back', () => {
    h.flags.navV2 = true; h.flags.searchExplore = false;
    const onClose = vi.fn();
    mountWith(onClose); focus();
    fireEvent.change(box(), { target: { value: 'ab' } });
    pop();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
