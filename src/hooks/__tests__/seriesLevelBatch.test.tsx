// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

/** N+1 sweep 2, items 3, 32, 33: a list of rows, or of candidates, is one read. */
const h = vi.hoisted(() => ({ rpc: vi.fn(), user: null as null | { id: string; is_anonymous?: boolean } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc } }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ rpc: h.rpc }) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user }) }));
import { useFirstUnrated, useSeriesLevelRating } from '../useSeriesLevelRating';

const wrapper = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};
const names = () => h.rpc.mock.calls.map((c) => c[0]);
beforeEach(() => { h.rpc.mockReset(); h.user = { id: 'u1' }; });
afterEach(cleanup);

const useThree = () => [useSeriesLevelRating('a'), useSeriesLevelRating('b'), useSeriesLevelRating('c')];
describe('useSeriesLevelRating in a list', () => {
  it('signed in: three rows are one call; one row failing leaves the others', async () => {
    h.rpc.mockImplementation(async (_f: string, a: { p_series_ids: string[] }) => ({ data: a.p_series_ids.map((id) => (id === 'b' ? { id, ok: false, error: { message: 'x' } } : { id, ok: true, data: { series_id: id, my_level: null } })), error: null }));
    const { result } = renderHook(useThree, { wrapper: wrapper() });
    await waitFor(() => expect(result.current.map((r) => r.summary?.series_id ?? null)).toEqual(['a', null, 'c']));
    expect(names()).toEqual(['series_level_summaries_batch_v1']);
  });
  it('signed out: the batch function is not open to visitors, so it is never called', async () => {
    h.user = null;
    h.rpc.mockImplementation(async (_f: string, a: { p_series_id: string }) => ({ data: { series_id: a.p_series_id }, error: null }));
    const { result } = renderHook(useThree, { wrapper: wrapper() });
    await waitFor(() => expect(result.current.every((r) => r.summary)).toBe(true));
    expect(new Set(names())).toEqual(new Set(['series_level_summary_p5_v1']));
  });
});

describe('useFirstUnrated', () => {
  const ask = (ids: (string | null)[]) => renderHook(() => useFirstUnrated(ids), { wrapper: wrapper() });
  it('five candidates are one read; rated and not-public ones are passed over', async () => {
    h.rpc.mockResolvedValue({ data: { ok: true, levels: { a: 'mixed', c: null, d: null } }, error: null });
    const { result } = ask(['a', 'b', null, 'c', 'd']);
    await waitFor(() => expect(result.current).toEqual({ seriesId: 'c', isLoading: false }));
    expect(h.rpc.mock.calls).toEqual([['series_my_levels_p5_v1', { p_series_ids: ['a', 'b', 'c', 'd'] }]]);
  });
  it('a failed read shows nothing and is not stuck loading', async () => {
    h.rpc.mockResolvedValue({ data: null, error: { message: 'Failed to fetch' } });
    const { result } = ask(['a']);
    await waitFor(() => expect(result.current).toEqual({ seriesId: null, isLoading: false }));
  });
  it.each([['signed out', null], ['guest', { id: 'g', is_anonymous: true }]])('%s: no read, nothing to rate', (_l, user) => {
    h.user = user;
    expect(ask(['a']).result.current).toEqual({ seriesId: null, isLoading: false });
    expect(h.rpc).not.toHaveBeenCalled();
  });
});
