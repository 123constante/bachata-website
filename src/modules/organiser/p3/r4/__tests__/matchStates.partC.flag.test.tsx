// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

/* organiserMatchStates, part C: event Tickets screen states and the shell no-signal banner. */

const f = vi.hoisted(() => ({ organiserMatchStates: false, organiserMatchHome: false, organiserHomeV2: true, organiserLookYou: false, organiserMatchCreatePicker: false, ticketEarlyBird: false }));
vi.mock('@/lib/featureFlags', () => ({ flags: f }));
vi.mock('../../onboarding/GateHost', () => ({ GateHost: () => null }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: null }) }));
vi.mock('../../screens/PageScope', () => ({ usePageScope: () => ({ pageId: null, selected: null, loading: false }) }));
vi.mock('../EventChoice', () => ({ EventChoiceProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));

const refetch = vi.fn();
const q = vi.hoisted(() => ({ types: {} as Record<string, unknown> }));
vi.mock('../../screens/EventPage', () => ({
  WorkspaceGate: ({ children }: { children: (ws: unknown) => React.ReactNode }) => <>{children({ series: { id: 'abc', name: 'Night', lifecycle_status: 'published' }, organiserIds: ['o1'], dates: [] })}</>,
}));
vi.mock('../../tickets/data', async (orig) => ({
  ...(await orig<typeof import('../../tickets/data')>()),
  useSeriesTypes: () => q.types,
  useSummary: () => ({ data: undefined }),
  useManagedTypes: () => ({ data: undefined }),
}));

import { TicketList } from '../../tickets3/TicketList';
import { R4Shell } from '../R4Shell';
import { KitScreen } from '../../../ui/StateKit';

const setOnline = (v: boolean) => Object.defineProperty(window.navigator, 'onLine', { value: v, configurable: true });
const EV = '/account/p3/events/abc';
const mountTickets = () => render(
  <MemoryRouter initialEntries={[`${EV}/tickets`]}>
    <Routes>
      <Route path={`${EV}/tickets`} element={<TicketList />} />
      <Route path={EV} element={<p data-testid="event-stub">event</p>} />
    </Routes>
  </MemoryRouter>,
);
const loading = () => { q.types = { isError: false, isSuccess: false, data: undefined, refetch }; };
const failed = () => { q.types = { isError: true, isSuccess: false, data: undefined, refetch }; };

beforeEach(() => { vi.useFakeTimers(); refetch.mockClear(); setOnline(true); });
afterEach(() => { cleanup(); vi.useRealTimers(); f.organiserMatchStates = false; });

describe('Tickets screen, flag off: today', () => {
  it('loading and error keep their testids and words', () => {
    loading(); mountTickets();
    expect(screen.getByTestId('tix3-loading').getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByText(/Still loading/)).toBeNull();
    cleanup();
    failed(); mountTickets();
    expect(screen.getByTestId('tix3-error').textContent).toContain('We couldn’t load your tickets');
    expect(screen.getByTestId('tix3-retry').textContent).toBe('Retry');
  });
});

describe('Tickets screen, flag on', () => {
  beforeEach(() => { f.organiserMatchStates = true; });
  it('loading: hero shape, slow line and Try again after 6 seconds, back to the event', () => {
    loading(); mountTickets();
    const box = screen.getByTestId('tix3-loading');
    expect(box.querySelector('.org-sk.h')).not.toBeNull();
    expect(screen.queryByText(/Still loading/)).toBeNull();
    act(() => { vi.advanceTimersByTime(6000); });
    expect(screen.getByText('Still loading. Your signal is slow.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Event' }));
    expect(screen.getByTestId('event-stub')).toBeTruthy();
  });
  it('error: kit words, Try again refetches', () => {
    failed(); mountTickets();
    expect(screen.getByTestId('tix3-error').textContent).toContain('We could not load this');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});

describe('KitScreen back button', () => {
  it('has the plain accessible name and the glyph is hidden', () => {
    render(<KitScreen back={{ label: 'My events', onClick: () => {} }} />);
    expect(screen.getByRole('button', { name: 'My events' })).toBeTruthy();
  });
});

describe('R4Shell no-signal banner', () => {
  const shell = () => render(
    <MemoryRouter initialEntries={['/account/p3/events']}>
      <Routes><Route element={<R4Shell />}><Route path="*" element={<input data-testid="field" />} /></Route></Routes>
    </MemoryRouter>,
  );
  it('flag off: none offline', () => {
    setOnline(false); shell();
    expect(screen.queryByTestId('r4-nosignal')).toBeNull();
  });
  it('flag on: shown offline, gone online, typed text survives', () => {
    f.organiserMatchStates = true; setOnline(false); shell();
    expect(screen.getByTestId('r4-nosignal').textContent).toContain('No signal. Your text is kept.');
    const input = screen.getByTestId('field') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'half typed' } });
    act(() => { window.dispatchEvent(new Event('online')); });
    expect(screen.queryByTestId('r4-nosignal')).toBeNull();
    act(() => { window.dispatchEvent(new Event('offline')); });
    expect(screen.getByTestId('r4-nosignal')).toBeTruthy();
    expect((screen.getByTestId('field') as HTMLInputElement)).toBe(input);
    expect(input.value).toBe('half typed');
  });
});
