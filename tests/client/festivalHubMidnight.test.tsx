// @vitest-environment jsdom
/** P248: /festivals first render filters with the server's pinned day, then re-anchors. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import { act } from 'react';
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

import FestivalHub from '@/pages/FestivalHub';
import { FESTIVALS_LIST_QUERY_KEY } from '@/lib/festivalsList';

const rows = [
  { id: 'f-p', name: 'Past Fest', city: 'A', date: '2026-11-28', start_time: null, poster_url: null },
  { id: 'f-d', name: 'December Fest', city: 'B', date: '2026-12-12', start_time: null, poster_url: null },
];

const seeded = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  qc.setQueryData(FESTIVALS_LIST_QUERY_KEY, rows);
  return qc;
};

const tree = (qc: QueryClient, serverTodayKey?: string) => (
  <QueryClientProvider client={qc}>
    <MemoryRouter initialEntries={['/festivals']}>
      <FestivalHub serverTodayKey={serverTodayKey} />
    </MemoryRouter>
  </QueryClientProvider>
);

beforeEach(() => {
  installJsdomPolyfills();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-29T00:20:00Z') });
});
afterEach(() => {
  document.body.innerHTML = '';
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('festival hub midnight', () => {
  it('hydrates the pinned server day without a recoverable error, then re-anchors', async () => {
    // Server rendered before midnight, pinned to 2026-11-28.
    const html = renderToString(tree(seeded(), '2026-11-28'));
    expect(html).toContain('Past Fest');
    expect(html).toContain('December Fest');

    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.appendChild(container);

    // Client hydrates at 2026-11-29 00:20 London with the same seeded data.
    const onRecoverableError = vi.fn();
    let root!: ReturnType<typeof hydrateRoot>;
    await act(async () => {
      root = hydrateRoot(container, tree(seeded(), '2026-11-28'), { onRecoverableError });
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 60));
    });

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(container.textContent).not.toContain('Past Fest');
    expect(container.textContent).toContain('December Fest');
    await act(async () => root.unmount());
  });

  it('no serverTodayKey: only the December one', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    let root!: ReturnType<typeof hydrateRoot>;
    const { createRoot } = await import('react-dom/client');
    await act(async () => {
      const r = createRoot(container);
      r.render(tree(seeded()));
      root = r as unknown as ReturnType<typeof hydrateRoot>;
    });
    expect(container.textContent).toContain('December Fest');
    expect(container.textContent).not.toContain('Past Fest');
    await act(async () => root.unmount());
  });
});
