// @vitest-environment jsdom
/**
 * /dancers/:id page (src/pages/DancerProfile.tsx): pb-24 under v2, Back, one h1. Same seeding pattern as page.test.tsx.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { installJsdomPolyfills } from '../../../../../tests/client/jsdomPolyfills';
import { NO_EXTRAS } from '../model';
import { SHAPES } from './shapes';

vi.mock('@/hooks/useAuth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useAuth')>()),
  useAuth: () => ({ user: null, isLoading: false, authStatus: 'ready' }),
}));
vi.mock('@/hooks/useMyPersonaId', () => ({ useMyPersonaId: () => null }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: async () => ({ data: null, error: null }), from: () => ({}) } }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ rpc: async () => ({ data: null, error: null }) }) }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));

import DancerProfile from '@/pages/DancerProfile';

const mount = () => {
  const rec = SHAPES['complete + all extras'];
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(['entity-resolve', 'dancer_profiles', 'id', 'full'], { id: rec.id, slug: 'full' });
  qc.setQueryData(['dancer-profile', rec.id], rec);
  const page = { extrasOk: true, extras: NO_EXTRAS };
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/dancers/full']}>
        <Routes>
          <Route
            path="/dancers/:id"
            element={<DancerProfile publicPage={page} />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 120)); });
const wrapperOf = () => screen.getByTestId('dancer-page-v2').parentElement as HTMLElement;

beforeEach(() => {
  installJsdomPolyfills();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('DancerProfile page wrapper', () => {
  it('one h1, Back, pb-24', async () => {
    mount();
    await settle();
    expect(screen.queryAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.queryByTestId('dancer-back')).not.toBeNull();
    expect(wrapperOf().classList.contains('pb-24')).toBe(true);
  });
});
