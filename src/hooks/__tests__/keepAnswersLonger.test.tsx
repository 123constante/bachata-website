// @vitest-environment jsdom
/** "Who am I" answers: 5 minutes only when the answer is the settled one, 60 s otherwise. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({ complete: true, checks: 0, fail: false }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async (fn: string) => {
    if (fn === '_my_dancer_profile_id_v1') return { data: 'p1', error: null };
    h.checks += 1;
    return h.fail ? { data: null, error: { message: 'offline' } } : { data: h.complete, error: null };
  },
}));
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: async () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { first_name: 'Ana' }, error: null }) }) }) }) }),
}));

import { profileCompletionQueryKey, useProfileCompletion } from '../useProfileCompletion';
import { accountPagesStaleTime } from '@/lib/accountRouting';

let qc: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
/** Mount, unmount, let `ms` pass, mount again. */
const revisit = async <T,>(hook: () => T, settled: (v: T) => boolean, ms: number) => {
  const first = renderHook(hook, { wrapper });
  await waitFor(() => expect(settled(first.result.current)).toBe(true));
  first.unmount();
  const at = Date.now() + ms;
  vi.spyOn(Date, 'now').mockReturnValue(at);
  renderHook(hook, { wrapper });
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
};
beforeEach(() => {
  Object.assign(h, { complete: true, checks: 0, fail: false });
  qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('profile completeness', () => {
  const done = (v: { status: string }) => v.status !== 'loading';
  it.each([
    ['finished, 4 min later: not asked again', true, 4, 1],
    ['finished, 6 min later: asked', true, 6, 2],
    ['unfinished, 2 min later: asked', false, 2, 2],
  ])('%s', async (_n, complete, minutes, checks) => {
    h.complete = complete;
    await revisit(() => useProfileCompletion(), done, minutes * 60_000);
    expect(h.checks).toBe(checks);
  });
  it('unfinished then finished (and back, a second save): updates at once', async () => {
    h.complete = false;
    const r = renderHook(() => useProfileCompletion(), { wrapper });
    await waitFor(() => expect(r.result.current.status).toBe('incomplete'));
    for (const [complete, status] of [[true, 'complete'], [false, 'incomplete']] as const) {
      h.complete = complete;
      await act(async () => { await qc.invalidateQueries({ queryKey: profileCompletionQueryKey('u1') }); });
      await waitFor(() => expect(r.result.current.status).toBe(status));
    }
  });
  it('a failed read is not kept as an answer', async () => {
    h.fail = true;
    await revisit(() => useProfileCompletion(), done, 1000);
    expect(h.checks).toBe(2);
    expect(qc.getQueryData(profileCompletionQueryKey('u1'))).toBeUndefined();
  });
});

describe('organiser page list on the account screens', () => {
  const stale = (pages: number | null, requests?: string[]) => {
    const client = new QueryClient();
    if (requests) client.setQueryData(['my-access-requests', 'u1'], requests.map((status) => ({ status })));
    return accountPagesStaleTime(pages === null ? undefined : { organisers: Array(pages).fill({}) }, client, 'u1') / 60_000;
  };
  it('5 minutes only with a page and no open request', () => {
    expect(stale(1)).toBe(5);
    expect(stale(2, ['granted', 'declined'])).toBe(5);
    expect(stale(1, ['granted', 'open'])).toBe(1);
    expect(stale(0)).toBe(1);
    expect(stale(null)).toBe(1);
  });
});
