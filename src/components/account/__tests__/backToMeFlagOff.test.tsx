// @vitest-environment jsdom
// Flag dancerBackToMe OFF: identical to main -- no organiser_home fetch, old back controls unchanged.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const fetcher = vi.hoisted(() => vi.fn(async () => ({ organisers: [] })));
vi.mock('@/lib/featureFlags', async (orig) => ({ ...(await orig<typeof import('@/lib/featureFlags')>()), flags: { ...(await orig<typeof import('@/lib/featureFlags')>()).flags, dancerBackToMe: false } }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, session: {}, isLoading: false, authStatus: 'ready', signOut: vi.fn() }),
}));
vi.mock('@/modules/organiser/shared/selfServeApi', () => ({
  organiserHomeQueryKey: (id?: string) => ['organiser-home', id],
  fetchOrganiserHome: fetcher,
}));

import GlobalLayout from '@/components/layout/GlobalLayout';
import { AccountSettingsScreen } from '@/pages/AccountSettings';

const wrap = (at: string, ui: ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[at]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

afterEach(() => { cleanup(); fetcher.mockClear(); });

describe('flag OFF: no extra organiser fetch, old back controls', () => {
  it('Settings (?from=app) keeps Back to Options and never fetches', async () => {
    wrap('/account/settings?from=app', <AccountSettingsScreen view="delete" />);
    expect(await screen.findByTestId('settings-back-to-options')).toBeTruthy();
    await new Promise((r) => setTimeout(r, 50));
    expect(fetcher).not.toHaveBeenCalled();
    expect(screen.queryByTestId('back-to-me')).toBeNull();
  });
  it('GlobalLayout on /account/attendance keeps the Back chevron and never fetches', async () => {
    wrap('/account/attendance', <GlobalLayout breadcrumbs={[]} backHref="/app/home">x</GlobalLayout>);
    expect(await screen.findByLabelText('Back')).toBeTruthy();
    await waitFor(() => expect(screen.queryByTestId('back-to-me')).toBeNull());
    expect(fetcher).not.toHaveBeenCalled();
  });
});
