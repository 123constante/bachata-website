// @vitest-environment jsdom
/** Who may edit is asked only for a hidden event, and its maker never sees "unavailable" while it is. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({
  auth: { user: null as null | { id: string }, isLoading: false },
  event: {} as Record<string, unknown>,
  reads: [] as string[],
  role: null as null | string,
  release: () => {},
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => h.auth }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      const q = {
        select: () => q,
        eq: () => q,
        maybeSingle: () => {
          h.reads.push(table);
          return new Promise((done) => {
            const prev = h.release;
            h.release = () => { prev(); done({ data: table === 'event_permissions' && h.role ? { role: h.role } : null, error: null }); };
          });
        },
      };
      return q;
    },
  },
}));
vi.mock('@/modules/event-page/useEventPageQuery', () => ({ useEventPageQuery: () => ({ data: { event: h.event }, isLoading: false, error: null }) }));
vi.mock('@/modules/event-page/useFestivalDetailQuery', () => ({ useFestivalDetailQuery: () => ({ data: null }) }));
vi.mock('@/modules/event-page/festivalEventQuery', () => ({ sniffIsFestival: () => false }));
vi.mock('@/modules/event-page/buildEventPageModel', async (orig) => {
  const real = await orig<typeof import('../buildEventPageModel')>();
  return {
    ...real,
    // Only the state choice is under test; the ready model needs a whole snapshot.
    buildEventPageModel: ({ snapshot, canEdit, isLoading }: { snapshot: { event: never }; canEdit: boolean; isLoading: boolean }) => ({
      page: { state: isLoading ? 'loading' : real.isHiddenEvent(snapshot.event) && !canEdit ? 'unavailable' : 'ready' },
      lineup: { hasAny: true },
    }),
  };
});

import { useEventPage } from '../useEventPage';

const seen: string[] = [];
const open = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  return renderHook(() => { const s = useEventPage('ev', null).pageModel.page.state; seen.push(s); return s; }, { wrapper });
};
beforeEach(() => {
  seen.length = 0;
  Object.assign(h, { auth: { user: { id: 'u1' }, isLoading: false }, event: { isPublished: true, status: 'published', createdBy: 'u1' }, reads: [], role: null, release: () => {} });
});
afterEach(cleanup);

describe('useEventPage permissions', () => {
  it.each([['signed out', null], ['signed in', { id: 'u2' }]])('published, %s: no permission reads', async (_n, user) => {
    h.auth = { user, isLoading: false };
    expect(open().result.current).toBe('ready');
    await new Promise((r) => setTimeout(r, 10));
    expect(h.reads).toEqual([]);
  });
  it.each([['draft', { isPublished: true, status: 'draft' }], ['unpublished', { isPublished: false, status: 'published' }]])('%s, an editor: loading until the answer, never "unavailable"', async (_n, event) => {
    h.event = { ...event, createdBy: 'someone' };
    h.role = 'editor';
    h.auth = { user: null, isLoading: true };
    const page = open();
    expect(page.result.current).toBe('loading');
    h.auth = { user: { id: 'u1' }, isLoading: false };
    page.rerender();
    await waitFor(() => expect(h.reads.sort()).toEqual(['event_permissions', 'profiles']));
    expect(page.result.current).toBe('loading');
    h.release();
    await waitFor(() => expect(page.result.current).toBe('ready'));
    expect(seen).not.toContain('unavailable');
  });
  it('the maker of a draft sees it straight away', () => {
    h.event = { isPublished: false, status: 'draft', createdBy: 'u1' };
    expect(open().result.current).toBe('ready');
  });
  it('a draft for anyone else: unavailable once answered, and at once when signed out', async () => {
    h.event = { isPublished: false, status: 'draft', createdBy: 'someone' };
    const page = open();
    await waitFor(() => expect(h.reads).toHaveLength(2));
    h.release();
    await waitFor(() => expect(page.result.current).toBe('unavailable'));
    cleanup();
    h.auth = { user: null, isLoading: false };
    expect(open().result.current).toBe('unavailable');
  });
});
