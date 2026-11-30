// @vitest-environment jsdom
/** P248: /festivals first render filters with the server's pinned day, then re-anchors. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, render, screen, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { installJsdomPolyfills } from './jsdomPolyfills';

vi.mock('@/hooks/useAuth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useAuth')>()),
  useAuth: () => ({ user: null, isLoading: false, authStatus: 'ready' }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: async () => ({ data: [], error: null }), auth: {} },
}));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/lib/festivalsList', async (orig) => ({
  ...(await orig<typeof import('@/lib/festivalsList')>()),
  fetchPublicFestivalsList: async () => [
    { id: 'f-p', name: 'Past Fest', city: 'A', date: '2026-11-28', start_time: null, poster_url: null },
    { id: 'f-d', name: 'December Fest', city: 'B', date: '2026-12-12', start_time: null, poster_url: null },
  ],
}));

import FestivalHub from '@/pages/FestivalHub';

// 2026-11-29 00:20 London (GMT) = 00:20Z
beforeEach(() => {
  installJsdomPolyfills();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-29T00:20:00Z') });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const mount = (serverTodayKey?: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/festivals']}>
        <FestivalHub serverTodayKey={serverTodayKey} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('festival hub midnight', () => {
  it('pinned to the server day: lists both first, then drops the past one', async () => {
    mount('2026-11-28');
    await screen.findByText('Past Fest');
    expect(screen.getByText('December Fest')).toBeTruthy();
    await act(async () => {
      await new Promise((r) => setTimeout(r, 60));
    });
    expect(screen.queryByText('Past Fest')).toBeNull();
    expect(screen.getByText('December Fest')).toBeTruthy();
  });

  it('no serverTodayKey: only the December one', async () => {
    mount();
    await screen.findByText('December Fest');
    expect(screen.queryByText('Past Fest')).toBeNull();
  });
});
