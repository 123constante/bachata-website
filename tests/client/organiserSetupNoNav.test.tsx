// @vitest-environment jsdom
/** No site nav on organiser / ambassador setup screens; nav back on the others and after unmount. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  auth: { user: null, authStatus: 'ready', isLoading: false } as Record<string, unknown>,
  flagOn: true,
  lookup: { status: 'ok', firstName: 'A', cityName: 'Leeds', citySlug: 'leeds' } as Record<string, unknown>,
}));

vi.mock('@/hooks/useAuth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useAuth')>()),
  useAuth: () => h.auth,
}));
vi.mock('@/hooks/useProfileCompletion', () => ({ useProfileCompletion: () => ({ status: 'complete' }) }));
vi.mock('@/components/GlobalHeader', () => ({ GlobalHeader: () => <header data-testid="site-header" /> }));
vi.mock('@/components/BottomNav', () => ({ BottomNav: () => <nav data-testid="site-bottom-nav" /> }));
vi.mock('@/components/layout/GlobalFooter', () => ({ GlobalFooter: () => <footer data-testid="site-footer" /> }));
vi.mock('@/components/GlobalBackground', () => ({ GlobalBackground: () => null }));
vi.mock('@/components/layout/FocusHeader', () => ({ default: () => <div data-testid="focus-header" /> }));
vi.mock('@/components/profile/ProfileCompletionChrome', () => ({ default: () => null }));
vi.mock('@/modules/ambassador/link/linkApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/modules/ambassador/link/linkApi')>()),
  fetchLinkLookup: async () => h.lookup,
  fetchLinkCity: async () => null,
}));
vi.mock('@/modules/organiser/self-signup/selfSignupApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/modules/organiser/self-signup/selfSignupApi')>()),
  fetchFlagOn: async () => h.flagOn,
}));
vi.mock('@/modules/organiser/shared/components/EmailCodeProof', () => ({ EmailCodeProof: () => null }));
vi.mock('@/modules/organiser/claim-link/AboutYouScreen', () => ({ default: () => null }));

import { AppChrome } from '@/components/AppChrome';
import AmbassadorLinkPage from '@/modules/ambassador/link/AmbassadorLinkPage';
import SelfSignupPage from '@/modules/organiser/self-signup/SelfSignupPage';

afterEach(() => {
  cleanup();
  h.auth = { user: null, authStatus: 'ready', isLoading: false };
  h.flagOn = true;
  h.lookup = { status: 'ok', firstName: 'A', cityName: 'Leeds', citySlug: 'leeds' };
});

const mount = (path: string) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <AppChrome>
          <Routes>
            <Route path="/join/a/:code" element={<AmbassadorLinkPage />} />
            <Route path="/start-organiser" element={<SelfSignupPage />} />
            <Route path="*" element={<p data-testid="elsewhere" />} />
          </Routes>
        </AppChrome>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};
const focus = async () => {
  expect(await screen.findByTestId('focus-header')).toBeTruthy();
  expect(screen.queryByTestId('site-header')).toBeNull();
  expect(screen.queryByTestId('site-footer')).toBeNull();
};
const site = async () => {
  await waitFor(() => expect(screen.getByTestId('site-header')).toBeTruthy());
  expect(screen.getByTestId('site-footer')).toBeTruthy();
  expect(screen.queryByTestId('focus-header')).toBeNull();
};

describe('ambassador link /join/a/:code', () => {
  it('signed-out invite is a setup screen', async () => {
    mount('/join/a/abcdefgh');
    await screen.findByTestId('link-join').catch(() => undefined);
    await focus();
  });
  it('not-found link keeps the site nav', async () => {
    h.lookup = { status: 'not_found' };
    mount('/join/a/abcdefgh');
    await screen.findByTestId('ambassador-link');
    await site();
  });
  it('nav is back after unmount', async () => {
    const { unmount } = mount('/join/a/abcdefgh');
    await focus();
    unmount();
    cleanup();
    mount('/somewhere');
    await site();
  });
});

describe('organiser self sign-up /start-organiser', () => {
  it('email step is a setup screen', async () => {
    mount('/start-organiser');
    await screen.findByTestId('signup-email');
    await focus();
  });
  it('flag off (not found) keeps the site nav', async () => {
    h.flagOn = false;
    mount('/start-organiser');
    await site();
  });
  it('resolving auth keeps the site nav', async () => {
    h.auth = { user: null, authStatus: 'resolving', isLoading: true };
    mount('/start-organiser');
    await screen.findByText(/One moment/);
    await site();
  });
});
