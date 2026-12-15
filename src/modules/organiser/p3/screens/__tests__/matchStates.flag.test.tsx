// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { P3_PATHS } from '../../shell/paths';

/* organiserMatchStates, part A: the event page gate (loading, error, not yours, not found). */

const f = vi.hoisted(() => ({ on: false }));
const wsQ = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchStates' ? f.on : (t as Record<string | symbol, unknown>)[k]) }) };
});
vi.mock('../../../shared/runCommands', () => ({
  useEventWorkspace: () => wsQ.value,
  useRunCommands: () => async () => 9,
  useSendOnce: () => async () => 9,
}));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ isPending: true, data: undefined }) }));

import { EventPage } from '../EventPage';

const refetch = vi.fn();
const pending = () => ({ isPending: true, isError: false, data: undefined, error: null, refetch });
const failed = (message: string) => ({ isPending: false, isError: true, data: undefined, error: new Error(message), refetch });

function mount() {
  return render(
    <MemoryRouter initialEntries={['/account/p3/events/abc']}>
      <Routes>
        <Route path="/account/p3/events/:seriesId" element={<EventPage />} />
        <Route path={P3_PATHS.events} element={<p data-testid="events-stub">events</p>} />
      </Routes>
    </MemoryRouter>,
  );
}
const setOnline = (v: boolean) => Object.defineProperty(window.navigator, 'onLine', { value: v, configurable: true });

beforeEach(() => { vi.useFakeTimers(); refetch.mockClear(); setOnline(true); });
afterEach(() => { cleanup(); vi.useRealTimers(); f.on = false; });

describe('flag off: today\'s screens', () => {
  it('loading', () => {
    wsQ.value = pending(); mount();
    expect(screen.getByTestId('p3-event-loading').textContent).toContain('Loading the event');
    expect(screen.queryByText(/My events/)).toBeNull();
  });
  it('error, not yours, not found', () => {
    wsQ.value = failed('boom'); mount();
    expect(screen.getByTestId('p3-event-error').textContent).toContain('We couldn’t load this event');
    cleanup();
    wsQ.value = failed('not_found'); mount();
    expect(screen.getByTestId('p3-event-notfound').textContent).toContain('See your events');
  });
});

describe('flag on', () => {
  beforeEach(() => { f.on = true; });

  it('loading shapes with a back link to My events, slow line and Try again after 6 seconds', () => {
    wsQ.value = pending(); mount();
    const box = screen.getByTestId('p3-event-loading');
    expect(box.querySelectorAll('.org-sk').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Still loading/)).toBeNull();
    act(() => { vi.advanceTimersByTime(6000); });
    expect(screen.getByText('Still loading. Your signal is slow.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: /My events/ }));
    expect(screen.getByTestId('events-stub')).toBeTruthy();
  });

  it('banner when offline, and when the signal returns it goes', () => {
    setOnline(false);
    wsQ.value = pending(); mount();
    expect(screen.getByText('No signal. Your text is kept.')).toBeTruthy();
    act(() => { window.dispatchEvent(new Event('online')); });
    expect(screen.queryByText('No signal. Your text is kept.')).toBeNull();
  });

  it('error words and retry', () => {
    wsQ.value = failed('boom'); mount();
    expect(screen.getByTestId('p3-event-error').textContent).toContain('We could not load this');
    expect(screen.getByText('Nothing was lost.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it.each([['p3-event-notfound', 'not_found'], ['p3-event-notyours', 'permission_denied']])('%s says not yours; My events button goes to My events', (id, msg) => {
    wsQ.value = failed(msg); mount();
    expect(screen.getByTestId(id).textContent).toContain('You cannot open this event');
    fireEvent.click(screen.getAllByRole('button', { name: /My events/ })[0]);
    expect(screen.getByTestId('events-stub')).toBeTruthy();
  });
});
