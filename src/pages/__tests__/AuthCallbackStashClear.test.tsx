// @vitest-environment jsdom
/**
 * A completed sign-in that came back with a URL returnTo must also drop the stored
 * return path, or a later plain sign-in lands on the old event.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';

const maybeSingle = vi.hoisted(() => vi.fn());
const getSession = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
    rpc: vi.fn().mockRejectedValue(new Error('no rpc')),
    auth: { getSession, onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) },
  },
}));
vi.mock('@/lib/myPersona', () => ({ fetchMyPersonaId: vi.fn().mockResolvedValue('u1') }));
vi.mock('@/lib/featureFlags', () => ({ flags: { organiserSelfServe: true } }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));

import AuthCallback from '../AuthCallback';

const KEY = 'auth_pending_return_to';

function Landed() {
  const location = useLocation();
  return <div data-testid="landed">{location.pathname}</div>;
}

const mount = (url: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="*" element={<Landed />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  localStorage.clear();
  maybeSingle.mockResolvedValue({ data: { id: 'u1', first_name: 'Ana', based_city_id: 'c1', dance_role: 'Lead' }, error: null });
  getSession.mockResolvedValue({ data: { session: { user: { id: 'u1', user_metadata: {} } } } });
});
afterEach(cleanup);

describe('AuthCallback clears the stored return path on every completed sign-in', () => {
  it('URL returnTo used: lands there and drops the stash', async () => {
    localStorage.setItem(KEY, '/event/old');
    mount('/auth/callback?mode=signin&returnTo=%2Fevent%2Fnew');
    await waitFor(() => expect(screen.getByTestId('landed').textContent).toBe('/event/new'));
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('no URL returnTo (and so on reload of it): the stash is still the destination', async () => {
    localStorage.setItem(KEY, '/event/old');
    mount('/auth/callback?mode=signin');
    await waitFor(() => expect(screen.getByTestId('landed').textContent).toBe('/event/old'));
    expect(localStorage.getItem(KEY)).toBeNull();
  });
});
