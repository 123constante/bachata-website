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

describe('new event, no venues listed', () => {
  it.each(['false', 'true'])('venue add %s: the ways to find it (no link lookup when off) and Skip for now are there', (on) => {
    vi.stubEnv('VITE_ENABLE_VENUE_ADD', on); show();
    for (const how of ['name', 'postcode']) expect(screen.getByTestId(`vf-how-${how}`)).toBeTruthy();
    expect(!!screen.queryByTestId('vf-how-link')).toBe(on === 'true');
    expect(screen.getByTestId('p3-new-venue-skip').textContent).toBe('Skip for now');
    expect(screen.getByTestId('venue-find').textContent).toContain('Skip for now keeps the draft without a venue. Going live needs one.');
  });
});
