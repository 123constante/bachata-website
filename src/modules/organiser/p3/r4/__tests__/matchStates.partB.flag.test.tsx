// @vitest-environment jsdom
import { R4_NO_JOBS } from '../useR4Jobs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const f = vi.hoisted(() => ({ states: false }));
const ev = vi.hoisted(() => ({ loading: false, error: false, retry: vi.fn(), rows: [] as unknown[] }));
const stripe = vi.hoisted(() => ({ pending: false, refetch: vi.fn() }));
const choice = vi.hoisted(() => ({ pending: false, data: undefined as unknown, refetch: vi.fn() }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false, isPending: false, isError: false }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  const on = new Set(['organiserHomeV2', 'organiserMatchHome']);
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchStates' ? f.states : on.has(String(k)) ? true : (t as Record<string | symbol, unknown>)[k]) }) };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
vi.mock('../../tickets/data', () => ({ organiserOfSeries: () => null, useStripe: () => ({ query: { isSuccess: !stripe.pending, isPending: stripe.pending, refetch: stripe.refetch, data: null } }) }));
vi.mock('../../../team/useTeamContext', () => ({ useTeamContext: () => ({ loading: true, failed: false, organiser: null, members: [], viewerRole: null }) }));
vi.mock('../EventChoice', () => ({ useEventChoice: () => ({ today: '2026-12-11', page: { id: 'o1', role: 'owner', series: [] }, loading: ev.loading, error: ev.error, noPage: false, retry: ev.retry, eventId: null, event: null, choose: () => {}, rows: ev.rows }) }));
vi.mock('../r4Notices', () => ({ confirmationOf: () => null, HomeNotices: () => null, RemovedToast: () => null, useNoPageRedirect: () => ({ loading: false, to: null }) }));
vi.mock('../../../switch/useOrganiserChoice', () => ({ useOrganiserChoice: () => ({ home: { isPending: choice.pending, isPaused: false, data: choice.data, refetch: choice.refetch }, organisers: [], selected: null }) }));
import { R4Home } from '../R4Home';
import { R4HomeMatch } from '../R4HomeMatch';
import { R4EventsMatch } from '../R4EventsMatch';
import CreateFlow from '../../new/CreateFlow';
import { P3_PATHS } from '../../shell/paths';

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;
const wrap = (el: React.ReactNode) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/start']}><Routes><Route path="*" element={<>{el}<Where /></>} /></Routes></MemoryRouter></QueryClientProvider>);
const choiceOf = () => ({ loading: ev.loading, error: ev.error, retry: ev.retry, rows: ev.rows, page: { id: 'o1', role: 'owner', series: [] }, noPage: false, today: '2026-12-11', eventId: null, event: null, choose: () => {} }) as never;
const events = () => wrap(<R4EventsMatch c={choiceOf()} redirect={{ loading: false, to: null }} confirmation={null} />);
const home = () => wrap(<R4HomeMatch c={choiceOf()} clock="before" last={null} jobs={R4_NO_JOBS} />);
const slow = () => act(() => { vi.advanceTimersByTime(6000); });
afterEach(() => { cleanup(); vi.useRealTimers(); f.states = false; ev.loading = false; ev.error = false; ev.rows = []; stripe.pending = false; choice.pending = false; choice.data = undefined; vi.clearAllMocks(); });

describe('organiserMatchStates part B: Home', () => {
  it('flag off: today\'s skeletons and error card', () => {
    ev.loading = true;
    wrap(<R4Home />);
    expect(screen.getByTestId('r4-home-loading').getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByRole('status')).toBeNull();
    cleanup();
    ev.loading = false; ev.error = true;
    home();
    expect(screen.getByText('We could not load your events')).toBeTruthy();
  });
  it('flag on: loading shapes, slow line after 6 seconds, Try again retries', () => {
    f.states = true; ev.loading = true; vi.useFakeTimers();
    wrap(<R4Home />);
    expect(screen.getByTestId('r4-home-loading').querySelector('.org-sk')).toBeTruthy();
    expect(screen.queryByText('Try again')).toBeNull();
    slow();
    expect(screen.getByText('Still loading. Your signal is slow.')).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    expect(ev.retry).toHaveBeenCalledTimes(1);
  });
  it('flag on: stripe pending shows the kit shapes, slow line, Try again refetches', () => {
    f.states = true; stripe.pending = true; vi.useFakeTimers();
    home();
    expect(screen.getByTestId('r4-home-skeleton').querySelector('.org-sk')).toBeTruthy();
    slow();
    fireEvent.click(screen.getByText('Try again'));
    expect(stripe.refetch).toHaveBeenCalledTimes(1);
  });
  it('flag off: stripe pending keeps the old skeleton', () => {
    stripe.pending = true;
    home();
    expect(screen.getByTestId('r4-home-skeleton').getAttribute('aria-busy')).toBe('true');
  });
  it('flag on: error with no rows shows the kit error and Try again retries', () => {
    f.states = true; ev.error = true;
    home();
    expect(screen.getByText('We could not load this')).toBeTruthy();
    expect(screen.getByText('Nothing was lost.')).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    expect(ev.retry).toHaveBeenCalledTimes(1);
  });
});

describe('organiserMatchStates part B: My events', () => {
  it('flag off: today\'s skeleton and no full-screen error', () => {
    ev.loading = true;
    events();
    expect(screen.getByTestId('r4-events-loading').getAttribute('aria-busy')).toBe('true');
    cleanup();
    ev.loading = false; ev.error = true;
    events();
    expect(screen.queryByText('We could not load this')).toBeNull();
    expect(screen.getByTestId('r4-events-error')).toBeTruthy();
  });
  it('flag on: loading list shapes, slow line after 6 seconds, Try again retries', () => {
    f.states = true; ev.loading = true; vi.useFakeTimers();
    events();
    expect(screen.getByTestId('r4-events-loading').querySelector('.org-sk')).toBeTruthy();
    slow();
    expect(screen.getByText('Still loading. Your signal is slow.')).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    expect(ev.retry).toHaveBeenCalledTimes(1);
  });
  it('flag on: error with no rows shows the kit error and Try again retries', () => {
    f.states = true; ev.error = true;
    events();
    expect(screen.getByTestId('r4-events')).toBeTruthy();
    expect(screen.getByText('We could not load this')).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    expect(ev.retry).toHaveBeenCalledTimes(1);
  });
});

describe('organiserMatchStates part B: New event', () => {
  it('flag off: today\'s cards', () => {
    choice.pending = true;
    wrap(<CreateFlow />);
    expect(screen.getByText('Getting your page…')).toBeTruthy();
    cleanup();
    choice.pending = false;
    wrap(<CreateFlow />);
    expect(screen.getByTestId('p3-new-home-error-card')).toBeTruthy();
  });
  it('flag on: loading shapes, slow line, Try again refetches, back goes to My events', () => {
    f.states = true; choice.pending = true; vi.useFakeTimers();
    wrap(<CreateFlow />);
    expect(screen.getByTestId('p3-new-loading').querySelector('.org-sk')).toBeTruthy();
    slow();
    expect(screen.getByText('Still loading. Your signal is slow.')).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    expect(choice.refetch).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText(/My events/));
    expect(screen.getByTestId('where').textContent).toBe(P3_PATHS.events);
  });
  it('flag on: no page read shows the kit error, Try again refetches, back goes to My events', () => {
    f.states = true;
    wrap(<CreateFlow />);
    expect(screen.getByTestId('p3-new-home-error')).toBeTruthy();
    expect(screen.getByText('We could not load this')).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    expect(choice.refetch).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText(/My events/));
    expect(screen.getByTestId('where').textContent).toBe(P3_PATHS.events);
  });
});
