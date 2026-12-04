// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const org = vi.hoisted(() => ({ count: 0 }));
vi.mock('@/lib/featureFlags', async (orig) => ({ ...(await orig<typeof import('@/lib/featureFlags')>()), flags: { ...(await orig<typeof import('@/lib/featureFlags')>()).flags, dancerBackToMe: true } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/modules/organiser/shared/selfServeApi', () => ({
  organiserHomeQueryKey: (id?: string) => ['organiser-home', id],
  fetchOrganiserHome: async () => ({ organisers: Array.from({ length: org.count }, (_, i) => ({ id: i })) }),
}));

import BackToMe from '../BackToMe';
import { BACK_TO_ME_PATHS, isBackToMePath, APP_ME_PATH } from '@/lib/accountRouting';

const mount = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter><BackToMe /></MemoryRouter>
    </QueryClientProvider>,
  );

describe('Back to Me', () => {
  beforeEach(() => { org.count = 0; });
  afterEach(cleanup);

  it.each([
    ['/account/settings'],
    ['/account/settings/delete'],
    ['/account/areas'],
    ['/account/attendance'],
    ['/account/my-tickets'],
  ])('%s is one of the five pages', (path) => {
    expect(BACK_TO_ME_PATHS).toContain(path);
    expect(isBackToMePath(path)).toBe(true);
  });

  it('other pages do not carry it', () => {
    expect(isBackToMePath('/account/o')).toBe(false);
    expect(isBackToMePath('/app/me')).toBe(false);
  });

  it('a dancer sees "Back to Me" going to /app/me, never "Back to Options"', async () => {
    mount();
    const link = await screen.findByTestId('back-to-me');
    expect(link.textContent).toBe('Back to Me');
    expect(link.getAttribute('href')).toBe(APP_ME_PATH);
    expect(screen.queryByText('Back to Options')).toBeNull();
  });

  it('an organiser sees nothing', async () => {
    org.count = 2;
    mount();
    await waitFor(() => expect(screen.queryByTestId('back-to-me')).toBeNull());
  });
});
