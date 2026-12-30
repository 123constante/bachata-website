// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const fest = (id: string, cancelled?: boolean) => ({ id, name: `Fest ${id}`, city: 'Leeds', date: '2099-01-01', start_time: null, poster_url: null, cancelled });
const FESTS = [fest('off', true), fest('on', false), fest('old-server'), fest('server-row', true)];

vi.mock('@/lib/featureFlags', () => ({ flags: { searchV7: false } }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ rpc: async () => ({ data: { events: [{ id: 'server-row', name: 'Fest server-row', event_type: 'festival' }] }, error: null }) }) }));
vi.mock('@/lib/festivalsList', () => ({ fetchPublicFestivalsList: async () => FESTS, filterUpcomingFestivals: (rows: unknown[]) => rows }));
vi.mock('@/hooks/useUpcomingFestivalsGlobal', () => ({ useUpcomingFestivalsGlobal: () => ({ data: FESTS }) }));
vi.mock('@/hooks/usePopularSearches', () => ({ usePopularSearches: () => ({ data: [] }) }));

import { searchPublicV3 } from '@/lib/searchRpc';
import { DiscoveryPanel } from '@/components/search/DiscoveryPanel';

afterEach(cleanup);

describe('a cancelled festival in search', () => {
  it('search rows are marked only when cancelled, also the row the server sends', async () => {
    const rows = await searchPublicV3('fest');
    expect(Object.fromEntries(rows.map((r) => [r.id, !!r.cancelled]))).toEqual({ off: true, on: false, 'old-server': false, 'server-row': true });
  });
  it('the upcoming festivals grid says Cancelled on those only', () => {
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><DiscoveryPanel citySlug={null} onPickTerm={() => {}} onNavigate={() => {}} /></MemoryRouter></QueryClientProvider>);
    const marked = screen.getAllByTestId('festival-cancelled').map((el) => el.closest('a')?.getAttribute('href'));
    expect(marked).toEqual(['/festival/off', '/festival/server-row']);
  });
});
