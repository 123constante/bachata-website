// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({ flag: { organiserExtraDate: true } as Record<string, boolean>, rpc: vi.fn() }));
vi.mock('@/lib/featureFlags', () => ({ flags: h.flag }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc } }));

import { RemovedExtraDateScreen, useRemovedExtraDate } from '@/modules/event-page/bento/RemovedExtraDateScreen';

const TODAY = '2026-12-14';
const snap = (o: Record<string, unknown> = {}, id: string | null = 'night-2') =>
  ({ occurrenceId: id, occurrenceEffective: { localDate: '2026-12-22 19:00:00+00', startsAt: '2026-12-22 19:00:00+00', isCancelled: false, ...o } }) as never;

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

beforeEach(() => { h.flag.organiserExtraDate = true; h.rpc.mockReset(); });
afterEach(cleanup);

describe('useRemovedExtraDate', () => {
  it('flag off: no call', () => {
    h.flag.organiserExtraDate = false;
    const { result } = renderHook(() => useRemovedExtraDate('gone', snap()), { wrapper });
    expect(result.current).toEqual({ pending: false, removedKey: null });
    expect(h.rpc).not.toHaveBeenCalled();
  });
  it('id matches the snapshot: no call', () => {
    renderHook(() => useRemovedExtraDate('night-2', snap()), { wrapper });
    expect(h.rpc).not.toHaveBeenCalled();
  });
  it('no id in the URL: no call', () => {
    renderHook(() => useRemovedExtraDate(null, snap()), { wrapper });
    expect(h.rpc).not.toHaveBeenCalled();
  });
  it('differs + date: pending, then the date', async () => {
    h.rpc.mockResolvedValue({ data: '2026-12-15', error: null });
    const { result } = renderHook(() => useRemovedExtraDate('gone', snap()), { wrapper });
    expect(result.current.pending).toBe(true);
    await waitFor(() => expect(result.current).toEqual({ pending: false, removedKey: '2026-12-15' }));
    expect(h.rpc).toHaveBeenCalledWith('removed_extra_date_v1', { p_occurrence_id: 'gone' });
  });
  it('differs + null: normal page', async () => {
    h.rpc.mockResolvedValue({ data: null, error: null });
    const { result } = renderHook(() => useRemovedExtraDate('gone', snap()), { wrapper });
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(result.current.removedKey).toBeNull();
  });
  it('differs + call error: normal page', async () => {
    h.rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });
    const { result } = renderHook(() => useRemovedExtraDate('gone', snap()), { wrapper });
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(result.current.removedKey).toBeNull();
  });
});

const show = (over: Partial<React.ComponentProps<typeof RemovedExtraDateScreen>> = {}) =>
  render(
    <MemoryRouter>
      <RemovedExtraDateScreen removedKey="2026-12-15" title="Tuesday Social" eventKey="tuesday-social"
        snapshot={snap()} isPaused={false} isEnded={false} todayKey={TODAY} {...over} />
    </MemoryRouter>,
  );

describe('RemovedExtraDateScreen', () => {
  it('banner, h1 and the next-date button with its target', () => {
    show();
    expect(screen.getByRole('status').textContent).toBe('Tuesday 15 December is no longer on.');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Tuesday Social');
    const a = screen.getByRole('link');
    expect(a.textContent).toContain('Next date: Tuesday 22 December');
    expect(a.getAttribute('href')).toBe('/event/tuesday-social?occurrenceId=night-2');
  });
  it('adds the year when it is not this year', () => {
    show({ removedKey: '2027-01-05' });
    expect(screen.getByRole('status').textContent).toBe('Tuesday 5 January 2027 is no longer on.');
  });
  it.each([
    ['cancelled', { snapshot: snap({ isCancelled: true }) }],
    ['past', { snapshot: snap({ localDate: '2026-12-10 19:00:00+00', startsAt: '2026-12-10 19:00:00+00' }) }],
    ['series ended', { isEnded: true }],
    ['series paused', { isPaused: true }],
  ])('no button when next night is %s', (_n, over) => {
    show(over as never);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
  });
});
