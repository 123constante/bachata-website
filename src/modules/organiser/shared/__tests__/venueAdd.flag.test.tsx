// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(), functions: { invoke: vi.fn() } } }));
vi.mock('../publicVenues', async (orig) => ({
  ...(await orig<typeof import('../publicVenues')>()),
  useVenueOptions: () => ({ data: [], isPending: false, isError: false }),
}));
import { VenueSheet } from '../../p3/new/sheets';

const show = () => render(<MemoryRouter><QueryClientProvider client={new QueryClient()}><VenueSheet onPick={vi.fn()} onClose={vi.fn()} /></QueryClientProvider></MemoryRouter>);
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

describe('Not listed? Add it', () => {
  it('flag off: no button, old copy', () => {
    vi.stubEnv('VITE_ENABLE_VENUE_ADD', 'false'); show();
    expect(screen.queryByTestId('p3-new-venue-add')).toBeNull();
    expect(screen.getByTestId('p3-new-venue-none').textContent).toMatch(/Tap Skip for now/);
  });
  it('flag on: button + new copy', () => {
    vi.stubEnv('VITE_ENABLE_VENUE_ADD', 'true'); show();
    expect(screen.getByTestId('p3-new-venue-add').textContent).toBe('Not listed? Add it');
    expect(screen.getByTestId('p3-new-venue-none').textContent).toMatch(/Tap Not listed\? Add it\. It takes a minute\./);
  });
});
