// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(), functions: { invoke: vi.fn() } } }));
vi.mock('../../../shared/publicVenues', async (orig) => ({
  ...(await orig<typeof import('../../../shared/publicVenues')>()),
  useVenueOptions: () => ({ data: [{ id: 'v1', name: 'Ritmo Club', neighbourhood: null, city_name: 'London', address: null, postcode: null }], isPending: false, isError: false, refetch: vi.fn() }),
}));

import { VenueSheet } from '../sheets';
import { setVenueSaveInFlight } from '../../../shared/venueAdd';
import { findVenueRow } from '../../__tests__/pickVenue';

afterEach(() => { cleanup(); setVenueSaveInFlight(false); vi.unstubAllEnvs(); });

describe('VenueSheet while a venue save is in flight (P239)', () => {
  it('a second add is refused with words while saving; after it, the add sheet opens', async () => {
    vi.stubEnv('VITE_ENABLE_VENUE_ADD', 'true');
    render(<MemoryRouter><QueryClientProvider client={new QueryClient()}><VenueSheet onPick={vi.fn()} onClose={vi.fn()} /></QueryClientProvider></MemoryRouter>);
    await findVenueRow('ritmo', /Ritmo/);
    act(() => setVenueSaveInFlight(true));
    fireEvent.click(screen.getByTestId('vf-none'));
    expect(screen.getByTestId('vf-error').textContent).toContain('Saving your last venue');
    expect(screen.queryByTestId('venue-add-box')).toBeNull();
    act(() => setVenueSaveInFlight(false));
    fireEvent.click(screen.getByTestId('vf-none'));
    expect(screen.getByTestId('venue-add-box')).toBeTruthy();
  });
});
