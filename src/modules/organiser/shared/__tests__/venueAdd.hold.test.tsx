// @vitest-environment jsdom
// VenueAddSheet hold mode (the organiser front door, S19): checks for a venue nearby and hands the place back; never creates one.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const rpc = vi.hoisted(() => vi.fn());
const invoke = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, functions: { invoke } } }));
vi.mock('../VenueMiniMap', () => ({ default: () => <div /> }));
vi.mock('../publicVenues', async (orig) => ({ ...(await orig<typeof import('../publicVenues')>()), useVenueOptions: () => ({ data: [], isPending: false, isError: false }) }));

import { VenueAddSheet, isHeldVenue } from '../VenueAddSheet';

const PLACE = { name: 'New Hall', street: '1 High St', postcode: 'LS1 1AA', city: 'Leeds', lat: 53.8, lng: -1.5 };
const HELD = { id: '', name: 'New Hall', city_name: 'Leeds', lat: 53.8, lng: -1.5, address: '1 High St', postcode: 'LS1 1AA' };
const NEAR = { id: 'v1', name: 'The Dock', address: '2 High St', postcode: 'LS1 1AB', city_name: 'Leeds', distance_m: 20 };

async function card(nearby?: (lat: number, lng: number) => Promise<(typeof NEAR)[]>) {
  const cb = { onPickListed: vi.fn(), onPickNew: vi.fn(), onPickNearby: vi.fn(), onClose: vi.fn() };
  render(<QueryClientProvider client={new QueryClient()}><VenueAddSheet {...cb} look="match" {...(nearby ? { hold: { nearby } } : {})} /></QueryClientProvider>);
  fireEvent.change(screen.getByTestId('venue-add-box'), { target: { value: 'new hall' } });
  fireEvent.click(await screen.findByText('New Hall', {}, { timeout: 2000 }));
  // Save opens once the lookup has answered.
  await waitFor(() => expect((screen.getByTestId('venue-add-save') as HTMLButtonElement).disabled).toBe(false), { timeout: 3000 });
  return cb;
}
const save = () => fireEvent.click(screen.getByTestId('venue-add-save'));

beforeEach(() => {
  sessionStorage.clear(); rpc.mockReset(); invoke.mockReset();
  invoke.mockResolvedValue({ data: { ok: true, results: [PLACE] }, error: null });
  rpc.mockResolvedValue({ data: { ok: true, id: 'made', name: 'New Hall', city_name: 'Leeds' }, error: null });
});
afterEach(cleanup);

it('nothing nearby: the place goes back, no create call', async () => {
  const nearby = vi.fn(async () => []);
  const cb = await card(nearby); save();
  await waitFor(() => expect(cb.onPickNew).toHaveBeenCalledWith(HELD));
  expect(nearby).toHaveBeenCalledWith(53.8, -1.5);
  expect(isHeldVenue(cb.onPickNew.mock.calls[0][0])).toBe(true);
  expect(rpc).not.toHaveBeenCalled();
  expect(screen.queryByTestId('venue-add-tile-photo')).toBeNull();
});
it.each([[true], [false]])('a venue nearby: asks first (it is that one: %s), no create call', async (same) => {
  const cb = await card(async () => [NEAR]); save();
  await screen.findByTestId('venue-add-nearby');
  expect(cb.onPickNew).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: same ? /^Yes/ : /^No/ }));
  if (same) await waitFor(() => expect(cb.onPickNearby).toHaveBeenCalledWith(NEAR));
  else await waitFor(() => expect(cb.onPickNew).toHaveBeenCalledWith({ ...HELD, confirm_new: true }));
  expect(rpc).not.toHaveBeenCalled();
});
it('the check fails: a line shows and the typed place is kept', async () => {
  const cb = await card(async () => { throw new Error('down'); }); save();
  await screen.findByTestId('venue-add-error');
  expect(screen.getByTestId('venue-add-card').textContent).toMatch(/^New Hall/);
  for (const [k, v] of [['street', '1 High St'], ['city', 'Leeds'], ['postcode', 'LS1 1AA']]) expect(screen.getByTestId(`venue-add-row-${k}`).textContent).toContain(v);
  expect(cb.onPickNew).not.toHaveBeenCalled();
});
it('without the prop the sheet still creates the venue itself', async () => {
  const cb = await card(); save();
  await waitFor(() => expect(cb.onPickNew).toHaveBeenCalledWith({ id: 'made', name: 'New Hall', city_name: 'Leeds' }));
  expect(rpc.mock.calls.map(([fn]) => fn)).toEqual(['organiser_create_venue_v1']);
  expect(isHeldVenue(cb.onPickNew.mock.calls[0][0])).toBe(false);
});
