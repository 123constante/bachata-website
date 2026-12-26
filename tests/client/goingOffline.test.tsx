// @vitest-environment jsdom
/**
 * No signal (hunt B25). React Query pauses an offline read, so isLoading and isError
 * are both false with no data: that must draw the failed load, never "no nights".
 * The going tap must fail at once (rollback + error line), never sit paused.
 */
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/lib/goingCheckin', () => ({ GOING_CHECKIN_ENABLED: true }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (fn: string) => h.rpc(fn) }));
vi.mock('@/hooks/useAuth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useAuth')>()),
  useAuth: () => ({ user: { id: 'u1' }, isLoading: false, authStatus: 'ready' }),
}));
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london-gb' }) }));
vi.mock('@/lib/seo', () => ({ useSeo: () => undefined }));

import MyAttendance from '@/pages/MyAttendance';
import { useNightGoing } from '@/modules/going';
import { useMyNights } from '@/modules/dancer-app/screens/nights/useMyNights';

let qc: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={qc}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  h.rpc.mockReset();
  h.rpc.mockImplementation(async (fn: string) => {
    if (!onlineManager.isOnline()) return { data: null, error: { message: 'Failed to fetch' } };
    if (fn === 'get_my_going_v1') return { data: { upcoming: [], past: [] }, error: null };
    if (fn === 'get_nights_going_v1') return { data: [{ occurrence_id: 'a', going_count: 1, people: [] }], error: null };
    return { data: null, error: null };
  });
});
afterEach(() => {
  cleanup();
  onlineManager.setOnline(true);
});

describe('no signal', () => {
  it('My attendance shows the failed load with Try again, not "no nights"', async () => {
    onlineManager.setOnline(false);
    render(<MyAttendance />, { wrapper });
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(screen.queryByTestId('attendance-empty')).toBeNull();
  });

  it('the dancer app list reads as failed, not empty', () => {
    onlineManager.setOnline(false);
    const { result } = renderHook(() => useMyNights(), { wrapper });
    expect(result.current.isError).toBe(true);
    expect(result.current.goingCount).toBeNull();
  });

  it('a going tap fails at once with the error state, and the button comes back', async () => {
    const { result } = renderHook(() => useNightGoing({ occurrenceId: 'a', night: 'live', viewer: { kind: 'finished' } }), { wrapper });
    await waitFor(() => expect(result.current.view.state).toBe('can_tap'));
    act(() => onlineManager.setOnline(false));
    act(() => result.current.tap());
    await waitFor(() => expect(result.current.view.state).toBe('error'));
    expect(result.current.view.control.enabled).toBe(true);
    expect(h.rpc.mock.calls.filter(([n]) => n === 'set_my_going_v1')).toHaveLength(1);
  });
});
