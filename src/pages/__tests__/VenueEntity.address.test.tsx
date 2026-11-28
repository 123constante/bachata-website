// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const h = vi.hoisted(() => ({ venue: {} as Record<string, unknown> }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/lib/seo', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/seo')>()),
  useSeo: () => {},
  useEntitySlugOrId: (raw: string) => ({ id: raw, slug: null, arrivedViaUuid: false }),
  useCanonicalReplaceState: () => {},
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: vi.fn(async () => ({ data: [], error: null })) },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/services/venuePublicService', () => ({ fetchPublicVenue: async () => h.venue }));

import VenueEntity from '@/pages/VenueEntity';

const venue = (over: Record<string, unknown>) => ({
  id: 'v1', slug: 'v1', name: 'Salle Test', address: '12 Rue X, France', postcode: null,
  city_name: 'Paris', country: 'France', ...over,
});

const renderPage = async () => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/venue-entity/v1']}>
        <Routes><Route path="/venue-entity/:id" element={<VenueEntity />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await waitFor(() => expect(screen.getAllByText(/12 Rue X/).length).toBeGreaterThan(0));
};

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe('VenueEntity address line', () => {
  it('flag on: the venue country is stripped from the street line', async () => {
    vi.stubEnv('VITE_ENABLE_VENUE_ADD', 'true');
    h.venue = venue({});
    await renderPage();
    expect(screen.getAllByText('12 Rue X, Paris').length).toBeGreaterThan(0);
    expect(screen.queryAllByText('12 Rue X, France, Paris').length).toBe(0);
  });

  it('flag off: today\'s [address, city, postcode] join, no feedback control', async () => {
    vi.stubEnv('VITE_ENABLE_VENUE_ADD', 'false');
    h.venue = venue({ postcode: '75001' });
    await renderPage();
    expect(screen.getAllByText('12 Rue X, France, Paris, 75001').length).toBeGreaterThan(0);
    expect(screen.queryByText('Something wrong?')).toBeNull();
  });
});
