// @vitest-environment jsdom
/** /festivals (list look): the countdown turns over at London midnight, not UTC midnight. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { installJsdomPolyfills } from '../../../tests/client/jsdomPolyfills';
import { FESTIVALS_LIST_QUERY_KEY } from '@/lib/festivalsList';

vi.mock('@/lib/featureFlags', () => ({ flags: {} }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ rpc: async () => ({ data: [], error: null }) }) }));
vi.mock('@/lib/listImpressions', () => ({ useListImpressions: () => () => () => {} }));

import FestivalHub from '../FestivalHub';

afterEach(() => { cleanup(); vi.useRealTimers(); });

const show = async (nowIso: string) => {
  installJsdomPolyfills();
  vi.useFakeTimers({ now: new Date(nowIso) });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(FESTIVALS_LIST_QUERY_KEY, [
    { id: 'f1', name: 'Fest', city: 'London', date: '2027-05-01', start_time: null, poster_url: null, end_date: '2027-05-03' },
  ]);
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter><FestivalHub /></MemoryRouter>
    </QueryClientProvider>,
  );
  await act(async () => { await vi.advanceTimersByTimeAsync(1100); });
};

describe('FestivalHub countdown on London days', () => {
  it('00:30 London on the start day (BST) reads Now!', async () => {
    await show('2027-04-30T23:30:00Z');
    expect(screen.getByText('Now!')).toBeTruthy();
  });
  it('22:30 London the night before counts to London midnight', async () => {
    await show('2027-04-30T21:30:00Z');
    expect(screen.getByText(/^0d 1h$/)).toBeTruthy();
  });
  it('a running festival stays listed on its second day', async () => {
    await show('2027-05-02T11:00:00Z');
    expect(screen.getByText('Now!')).toBeTruthy();
  });
});
