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

afterEach(() => { cleanup(); setVenueSaveInFlight(false); vi.unstubAllEnvs(); });

describe('VenueSheet add button while a venue save is in flight (P239)', () => {
  it('disabled and says Saving your last venue while saving; back to normal after, and opens the add sheet', () => {
    vi.stubEnv('VITE_ENABLE_VENUE_ADD', 'true');
    render(<MemoryRouter><QueryClientProvider client={new QueryClient()}><VenueSheet onPick={vi.fn()} onClose={vi.fn()} /></QueryClientProvider></MemoryRouter>);
    fireEvent.change(screen.getByTestId('p3-new-venue-search'), { target: { value: 'zzzz nomatch' } });
    const btn = () => screen.getByTestId('p3-new-venue-add') as HTMLButtonElement;
    act(() => setVenueSaveInFlight(true));
    expect(btn().disabled).toBe(true);
    expect(btn().textContent).toBe('Saving your last venue…');
    act(() => setVenueSaveInFlight(false));
    expect(btn().disabled).toBe(false);
    expect(btn().textContent).toBe('Not listed? Add it');
    fireEvent.click(btn());
    expect(screen.getByTestId('venue-add-box')).toBeTruthy();
  });
});
