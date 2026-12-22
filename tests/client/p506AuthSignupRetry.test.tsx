// @vitest-environment jsdom
/**
 * P506: the expired-link retry for an event sign-up is /auth?mode=signup&callbackError=...&returnTo=<event>.
 * Switch on: the sign-up tab shows the same message the sign-in tab shows. Switch off: not shown (today).
 * Also: /auth's own signed-in redirect stays off while the code step is up, so it cannot leave for the
 * event before /auth/callback runs. All MOCKED.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { installJsdomPolyfills } from './jsdomPolyfills';

const flagState = vi.hoisted(() => ({ signinHint: true, dancerSignupPoster: true, eventSignupQuestions: true }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig<typeof import('@/lib/featureFlags')>()).flags as Record<string, unknown>;
  return {
    ...(await orig<typeof import('@/lib/featureFlags')>()),
    flags: new Proxy(real, { get: (t, k: string) => (k in flagState ? flagState[k as keyof typeof flagState] : t[k]) }),
  };
});
const me = vi.hoisted(() => ({ signedIn: false }));
vi.mock('@/hooks/useAuth', async (orig) => ({
  ...(await orig<typeof import('@/hooks/useAuth')>()),
  useAuth: () => ({ user: me.signedIn ? { id: 'u1', email: 'ana@example.com', is_anonymous: false } : null, session: null, isLoading: false, authStatus: 'ready' }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: vi.fn(async () => ({ data: null, error: null })), auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) } },
}));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london-gb' }) }));
vi.mock('@/components/ui/city-picker', () => ({ CityPicker: () => <div /> }));
vi.mock('@/lib/analytics', () => ({ trackAnalyticsEvent: vi.fn() }));

import Auth from '@/pages/Auth';
import { eventExit } from '@/lib/authRouting';
import { rememberCodeStep } from '@/lib/codeStep';

const LUX = 'https://bachataluxlounge.bachatacalendar.co.uk/?occurrenceId=369b2eea-fca3-4495-8d02-e46c46935f64';
const url = `/auth?mode=signup&callbackError=expired&returnTo=${encodeURIComponent(LUX)}`;
const renderAuth = (u: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[u]}>
        <Routes>
          <Route path="/auth" element={<Auth />} />
          <Route path="*" element={<div data-testid="landed" />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  installJsdomPolyfills();
  localStorage.clear();
  sessionStorage.clear();
  Object.assign(flagState, { signinHint: true, dancerSignupPoster: true, eventSignupQuestions: true });
  me.signedIn = false;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('/auth?mode=signup&callbackError=expired (event sign-up retry)', () => {
  it('switch on: the sign-up tab shows the link-expired message', async () => {
    renderAuth(url);
    expect((await screen.findByTestId('auth-callback-notice')).textContent).toMatch(/\S/);
  });

  it('switch off: today (no message on the sign-up tab)', async () => {
    flagState.eventSignupQuestions = false;
    renderAuth(url);
    await screen.findAllByRole('button');
    expect(screen.queryByTestId('auth-callback-notice')).toBeNull();
  });
});

describe('/auth signed-in redirect during a sign-up', () => {
  it('a session while the code step is up does not leave for the event', async () => {
    rememberCodeStep('ana@example.com', 'signup');
    me.signedIn = true;
    const assign = vi.spyOn(eventExit, 'assign').mockImplementation(() => {});
    renderAuth(`/auth?mode=signup&returnTo=${encodeURIComponent(LUX)}`);
    await screen.findAllByRole('button');
    expect(assign).not.toHaveBeenCalled();
    expect(screen.queryByTestId('landed')).toBeNull();
  });
});
