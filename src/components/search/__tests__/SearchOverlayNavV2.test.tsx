// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent, act, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter, BrowserRouter, useLocation } from 'react-router-dom';

const h = vi.hoisted(() => ({
  flags: { navV2: true },
  mobile: false,
  rows: { people: [] as unknown[], events: [] as unknown[] },
  search: { results: [] as unknown[], isLoading: false, term: '', hasQuery: false },
  navigate: vi.fn(),
}));

vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => h.mobile }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london' }) }));
vi.mock('@/hooks/useSearchDiscoveryRows', () => ({
  useSearchDiscoveryRows: () => ({ data: h.rows, isLoading: false }),
}));
vi.mock('@/hooks/usePublicSearch', () => ({
  usePublicSearch: (q: string) => ({ ...h.search, hasQuery: q.trim().length > 0, term: q.trim() }),
}));
vi.mock('../DiscoveryPanel', () => ({ DiscoveryPanel: () => <div>DiscoveryPanelStub</div> }));
vi.mock('react-router-dom', async (orig) => ({
  ...(await orig<typeof import('react-router-dom')>()),
  useNavigate: () => h.navigate,
}));

import { SearchOverlay } from '../SearchOverlay';

const PEOPLE = [{ id: 'p1', name: 'Ana Ruiz', slug: 'ana', avatar_url: 'https://x/a.jpg', kind: 'teacher' }];
const EVENTS = [{ public_event_id: 'e1', name: 'Ritmo de Bachata Festival', next_start_utc: '2026-12-05T18:00:00Z', city_name: 'Birmingham', cover_url: null }];

function mount(onClose = vi.fn()) {
  render(<MemoryRouter><SearchOverlay open onClose={onClose} /></MemoryRouter>);
  return onClose;
}
const input = () => screen.getByRole('combobox') as HTMLInputElement;

beforeEach(() => {
  h.flags.navV2 = true; h.mobile = false;
  h.rows.people = PEOPLE; h.rows.events = EVENTS;
  h.search.results = []; h.search.isLoading = false;
  h.navigate.mockReset();
  window.matchMedia = window.matchMedia || ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList);
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

describe('SearchOverlay nav v2', () => {
  it('flag off: DiscoveryPanel shown, input autofocused, no rows', () => {
    h.flags.navV2 = false;
    mount();
    expect(screen.getByText('DiscoveryPanelStub')).toBeTruthy();
    expect(screen.queryByText('Tickets on sale')).toBeNull();
    expect(document.activeElement).toBe(input());
  });

  it('flag on: rows only, with links to /people/<id> and /event/<id>', () => {
    mount();
    expect(screen.queryByText('DiscoveryPanelStub')).toBeNull();
    expect(screen.getByText('Teachers & DJs this week')).toBeTruthy();
    expect(screen.getByText('Tickets on sale')).toBeTruthy();
    expect(screen.getByText('Ana Ruiz').closest('a')?.getAttribute('href')).toBe('/people/p1');
    expect(screen.getByText('Ritmo de Bachata Festival').closest('a')?.getAttribute('href')).toBe('/event/e1');
    for (const t of ['Recent', 'Popular searches', 'Upcoming festivals']) expect(screen.queryByText(t)).toBeNull();
  });

  it.each([
    ['no people', [], EVENTS, 'Teachers & DJs this week', 'Tickets on sale'],
    ['no events', PEOPLE, [], 'Tickets on sale', 'Teachers & DJs this week'],
  ])('hides an empty row (%s)', (_n, people, events, hidden, shown) => {
    h.rows.people = people; h.rows.events = events;
    mount();
    expect(screen.queryByText(hidden)).toBeNull();
    expect(screen.getByText(shown)).toBeTruthy();
  });

  it('both empty: blank area and default hint', () => {
    h.rows.people = []; h.rows.events = [];
    mount();
    expect(screen.getByTestId('discovery-rows-empty')).toBeTruthy();
    expect(input().placeholder).toBe('Search events, venues, people...');
  });

  it('hint rotates every 3s through names and stops after typing', () => {
    vi.useFakeTimers();
    mount();
    expect(input().placeholder).toBe('Ana Ruiz');
    act(() => { vi.advanceTimersByTime(3000); });
    expect(input().placeholder).toBe('Ritmo de Bachata Festival');
    act(() => { vi.advanceTimersByTime(3000); });
    expect(input().placeholder).toBe('Ana Ruiz');
    const clear = vi.spyOn(globalThis, 'clearInterval');
    fireEvent.change(input(), { target: { value: 'zzz' } });
    expect(input().value).toBe('zzz');
    expect(clear).toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(10000); });
    fireEvent.change(input(), { target: { value: '' } });
    // typing cleared the timer: after 10 s the hint did not advance past where it stopped
    expect(input().placeholder).toBe('Ana Ruiz');
  });

  it('no results keeps typed text and shows the tip', () => {
    mount();
    fireEvent.change(input(), { target: { value: 'qqqq' } });
    expect(screen.getByText('Nothing found for "qqqq"')).toBeTruthy();
    expect(screen.getByText('Check the spelling, or try a teacher, DJ or venue name.')).toBeTruthy();
    expect(input().value).toBe('qqqq');
  });

  it.each([
    ['phone', true, false],
    ['computer', false, true],
  ])('%s: focus on open', (_n, mobile, focused) => {
    h.mobile = mobile;
    mount();
    expect(document.activeElement === input()).toBe(focused);
  });

  it('opening pushes one history entry; popstate closes without navigating', () => {
    const push = vi.spyOn(window.history, 'pushState');
    const onClose = mount();
    expect(push).toHaveBeenCalledWith(expect.objectContaining({ searchOverlay: true }), '');
    act(() => { window.dispatchEvent(new PopStateEvent('popstate')); });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(h.navigate).not.toHaveBeenCalled();
  });

  it('X calls history.back instead of closing directly', () => {
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    const onClose = mount();
    fireEvent.click(screen.getByLabelText('Close search'));
    expect(back).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps the router state (idx/key) on the pushed entry', () => {
    window.history.replaceState({ idx: 3, key: 'k', usr: null }, '');
    const push = vi.spyOn(window.history, 'pushState');
    mount();
    expect(push).toHaveBeenCalledWith({ idx: 3, key: 'k', usr: null, searchOverlay: true }, '');
  });

  it('two fast X taps call history.back once', () => {
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    mount();
    const x = screen.getByLabelText('Close search');
    fireEvent.click(x);
    fireEvent.click(x);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('open going false by another path removes our entry once', () => {
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    const { rerender } = render(<MemoryRouter><SearchOverlay open onClose={vi.fn()} /></MemoryRouter>);
    rerender(<MemoryRouter><SearchOverlay open={false} onClose={vi.fn()} /></MemoryRouter>);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('X then parent closes before popstate: history.back once (N2)', () => {
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    const { rerender } = render(<MemoryRouter><SearchOverlay open onClose={vi.fn()} /></MemoryRouter>);
    fireEvent.click(screen.getByLabelText('Close search'));
    expect(back).toHaveBeenCalledTimes(1);
    rerender(<MemoryRouter><SearchOverlay open={false} onClose={vi.fn()} /></MemoryRouter>);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('unmount while open removes our entry once (N3)', () => {
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    const { unmount } = render(<MemoryRouter><SearchOverlay open onClose={vi.fn()} /></MemoryRouter>);
    expect(back).not.toHaveBeenCalled();
    unmount();
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('X then unmount before popstate: history.back once in total (N3)', () => {
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    const { unmount } = render(<MemoryRouter><SearchOverlay open onClose={vi.fn()} /></MemoryRouter>);
    fireEvent.click(screen.getByLabelText('Close search'));
    unmount();
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('re-render with a new onClose does not back (N3 effect split)', () => {
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    const { rerender } = render(<MemoryRouter><SearchOverlay open onClose={vi.fn()} /></MemoryRouter>);
    rerender(<MemoryRouter><SearchOverlay open onClose={vi.fn()} /></MemoryRouter>);
    expect(back).not.toHaveBeenCalled();
  });

  it('X is at least 44px with navV2 on, h-8 w-8 off', () => {
    mount();
    expect(screen.getByLabelText('Close search').className).toContain('h-[44px]');
    cleanup();
    h.flags.navV2 = false;
    mount();
    expect(screen.getByLabelText('Close search').className).toContain('h-8');
  });

  it('row tap closes and Enter-search navigates with replace', () => {
    const onClose = mount();
    fireEvent.change(input(), { target: { value: 'ana' } });
    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(h.navigate).toHaveBeenCalledWith('/city/london/search?q=ana', { replace: true });
    expect(onClose).toHaveBeenCalled();
  });
});

// Real browser history (BrowserRouter on jsdom): a row tap must REPLACE the overlay's
// entry, so history grows by exactly one (the overlay entry becomes the target page).
describe('SearchOverlay nav v2 row tap under a real history', () => {
  function Probe() {
    return <span data-testid="loc">{useLocation().pathname}</span>;
  }
  function Harness() {
    const [open, setOpen] = useState(true);
    return (<><Probe /><SearchOverlay open={open} onClose={() => setOpen(false)} /></>);
  }
  it.each([
    ['person', 'Ana Ruiz', '/people/p1'],
    ['event', 'Ritmo de Bachata Festival', '/event/e1'],
  ])('tapping a %s row lands on the page, closes the overlay, adds no dead history step', async (_n, label, path) => {
    window.history.pushState(null, '', '/start'); // at the tip, so length is stable
    const before = window.history.length;
    render(<BrowserRouter><Harness /></BrowserRouter>);
    expect(window.history.length).toBe(before + 1); // overlay's own entry
    fireEvent.click(screen.getByText(label));
    expect(screen.getByTestId('loc').textContent).toBe(path);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(window.history.length).toBe(before + 1); // replaced, not pushed on top
    window.history.back();
    await waitFor(() => expect(screen.getByTestId('loc').textContent).toBe('/start'));
  });
});
