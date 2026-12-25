// @vitest-environment jsdom
/**
 * A failed organiser read with one open request gives 'leave': the page mounts to send the person on.
 * The page watches the same query, so mounting it asks again and the query goes back to loading.
 * The page must stay mounted then, or it is torn down and remounted for ever.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';

const reads = vi.hoisted(() => ({
  home: 0,
  fail: () => new Promise<never>((_ok, no) => setTimeout(() => no(new Error('down')), 5)),
}));

vi.mock('@/hooks/useAuth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useAuth')>()),
  useAuth: () => ({ user: { id: 'u1' } }),
}));
vi.mock('@/modules/organiser/shared/selfServeApi', () => ({
  organiserHomeQueryKey: (id?: string) => ['organiser-home', id],
  myAccessRequestsQueryKey: (id?: string) => ['my-access-requests', id],
  fetchOrganiserHome: () => { reads.home += 1; return reads.fail(); },
  fetchMyAccessRequests: () => Promise.resolve([{ status: 'open' }]),
}));

import { ProfileGateContext } from '@/hooks/useAuth';
import { fetchOrganiserHome } from '@/modules/organiser/shared/selfServeApi';
import AllowedRedirect from '../AllowedRedirect';

afterEach(cleanup);

const Page = () => {
  useQuery({ queryKey: ['organiser-home', 'u1'], queryFn: fetchOrganiserHome });
  return <p>the page</p>;
};

describe('AllowedRedirect: once the page is mounted to send the person on, it stays', () => {
  it('a failed organiser read is not asked again and again', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <ProfileGateContext.Provider value={{ status: 'complete', missing: [] } as never}>
          <MemoryRouter initialEntries={['/account']}>
            <AllowedRedirect area={{ status: 'ready', allowed: true } as never}>
              <Page />
            </AllowedRedirect>
          </MemoryRouter>
        </ProfileGateContext.Provider>
      </QueryClientProvider>,
    );
    expect(await screen.findByText('the page')).toBeTruthy();
    await new Promise((r) => setTimeout(r, 200));
    // One read by the wrapper, one by the page when it mounts.
    expect(reads.home).toBeLessThanOrEqual(2);
    expect(screen.getByText('the page')).toBeTruthy();
  });
});
