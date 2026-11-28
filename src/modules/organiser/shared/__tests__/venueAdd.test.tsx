// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const rpc = vi.hoisted(() => vi.fn());
const invoke = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, functions: { invoke } } }));
vi.mock('../publicVenues', async (orig) => ({
  ...(await orig<typeof import('../publicVenues')>()),
  useVenueOptions: () => ({ data: [{ id: 'v1', name: 'Ritmo Club', neighbourhood: null, city_name: 'London', address: null, postcode: null }], isPending: false, isError: false }),
}));

import { VenueAddSheet } from '../VenueAddSheet';
import { classifyVenueInput, errorCopy, loadDraft } from '../venueAdd';
import { COPY } from '../../p3/new/model';

const LINKS = ['https://maps.app.goo.gl/abc123', 'maps.app.goo.gl/abc', 'https://www.google.com/maps/place/X', 'google.co.uk/maps/@51,0,15z', 'http://example.com'];
const POSTCODES = ['E8 3PN', 'e83pn', 'SW1A 1AA', 'M1 1AE', 'W1D 4AB'];
const NAMES = ['Ritmo', 'The Bar 12', 'ab', 'E8'];

describe('classifyVenueInput', () => {
  it.each(LINKS)('link: %s', (s) => expect(classifyVenueInput(s)).toBe('link'));
  it.each(POSTCODES)('postcode: %s', (s) => expect(classifyVenueInput(s)).toBe('postcode'));
  it.each(NAMES)('search: %s', (s) => expect(classifyVenueInput(s)).toBe('search'));
  it.each(['', ' ', 'a'])('short: "%s"', (s) => expect(classifyVenueInput(s)).toBe('short'));
});

describe('errorCopy', () => {
  it.each([
    ['slow_down', 'Too many lookups. Wait a minute and try again.'],
    ['lookup_unavailable', 'The map search is not answering. Use postcode instead.'],
    ['bad_link', 'That link has no map pin. Open the place in Google Maps, tap Share, copy the link.'],
    ['no_pin_in_link', 'That link has no map pin. Open the place in Google Maps, tap Share, copy the link.'],
    ['postcode_not_found', 'We can’t find that postcode. Check it, or paste a Google Maps link.'],
    ['permission_denied: not an organiser', 'Only organisers can add a venue.'],
    ['rate limit: 10 per day', 'You’ve added 10 venues today. Try again tomorrow.'],
    ['invalid_payload: name is too long', 'name is too long'],
    ['network down', 'The map search is not answering. Use postcode instead.'],
  ])('%s', (r, copy) => expect(errorCopy(r)).toBe(copy));
});

const PIN = { ok: true, place: { postcode: 'E8 3PN', city: 'London', lat: 51.5, lng: -0.06 } };
function setup() {
  const h = { onPickListed: vi.fn(), onPickNew: vi.fn(), onPickNearby: vi.fn(), onClose: vi.fn() };
  const ui = <QueryClientProvider client={new QueryClient()}><VenueAddSheet {...h} /></QueryClientProvider>;
  return { h, ...render(ui), ui };
}
const typeBox = (v: string) => fireEvent.change(screen.getByTestId('venue-add-box'), { target: { value: v } });

beforeEach(() => { sessionStorage.clear(); rpc.mockReset(); invoke.mockReset(); });
afterEach(cleanup);

describe('VenueAddSheet', () => {
  it('postcode path: card has postcode, city, pin; name and street empty with the hint; save blocked until named', async () => {
    invoke.mockResolvedValue({ data: PIN, error: null });
    setup(); typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    await screen.findByTestId('venue-add-card');
    expect(invoke).toHaveBeenCalledWith('venue-lookup', { body: { mode: 'postcode', postcode: 'E8 3PN' } });
    expect((screen.getByTestId('venue-add-postcode') as HTMLInputElement).value).toBe('E8 3PN');
    expect((screen.getByTestId('venue-add-name') as HTMLInputElement).value).toBe('');
    expect(screen.getAllByText(/postcodes don.t include streets/).length).toBeGreaterThan(0);
    expect(screen.getByTestId('venue-add-pin')).toBeTruthy();
    expect((screen.getByTestId('venue-add-save') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('venue-add-reason').textContent).toMatch(/name/);
  });

  it('listed venues are offered and picked like today', async () => {
    invoke.mockResolvedValue({ data: { ok: true, results: [] }, error: null });
    const { h } = setup(); typeBox('ritmo');
    fireEvent.click(await screen.findByText('Ritmo Club'));
    expect(h.onPickListed).toHaveBeenCalledWith(expect.objectContaining({ id: 'v1' }));
  });

  it('map results fill the check card; saving picks the new venue and clears the draft', async () => {
    invoke.mockResolvedValue({ data: { ok: true, results: [{ name: 'Bar X', street: '1 High St', postcode: 'E8 1AA', city: 'London', lat: 51, lng: 0 }] }, error: null });
    rpc.mockResolvedValue({ data: { ok: true, id: 'new1', name: 'Bar X', city_name: 'London' }, error: null });
    const { h } = setup(); typeBox('bar x');
    fireEvent.click(await screen.findByText('Bar X', {}, { timeout: 2000 }));
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await waitFor(() => expect(h.onPickNew).toHaveBeenCalledWith({ id: 'new1', name: 'Bar X', city_name: 'London' }));
    expect(rpc).toHaveBeenCalledWith('organiser_create_venue_v1', { p: expect.objectContaining({ name: 'Bar X', lat: 51, lng: 0, address: '1 High St' }) });
    expect(loadDraft()).toBeNull();
  });

  it('nearby: Yes picks that venue; No re-sends with confirm_new', async () => {
    invoke.mockResolvedValue({ data: PIN, error: null });
    const nearby = { data: { ok: false, reason: 'nearby', venues: [{ id: 'n1', name: 'Old Bar', address: '2 Rd', postcode: 'E8 2BB', distance_m: 30 }] }, error: null };
    rpc.mockResolvedValueOnce(nearby);
    const { h } = setup(); typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    fireEvent.change(await screen.findByTestId('venue-add-name'), { target: { value: 'New Bar' } });
    fireEvent.click(screen.getByTestId('venue-add-save'));
    expect((await screen.findByTestId('venue-add-nearby')).textContent).toContain('Is it Old Bar?');
    expect(screen.getByTestId('venue-add-nearby').textContent).toContain('30 m away: Old Bar, 2 Rd, E8 2BB');
    rpc.mockResolvedValueOnce({ data: { ok: true, id: 'z', name: 'New Bar', city_name: 'London' }, error: null });
    fireEvent.click(screen.getByTestId('venue-add-confirm-new'));
    await waitFor(() => expect(h.onPickNew).toHaveBeenCalled());
    expect(rpc.mock.calls[1][1].p.confirm_new).toBe(true);
  });

  it('nearby Yes picks the existing id', async () => {
    invoke.mockResolvedValue({ data: PIN, error: null });
    rpc.mockResolvedValue({ data: { ok: false, reason: 'nearby', venues: [{ id: 'n1', name: 'Old Bar', address: null, postcode: null, distance_m: 12 }] }, error: null });
    const { h } = setup(); typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    fireEvent.change(await screen.findByTestId('venue-add-name'), { target: { value: 'New Bar' } });
    fireEvent.click(screen.getByTestId('venue-add-save'));
    fireEvent.click(await screen.findByTestId('venue-add-use-nearby'));
    expect(h.onPickNearby).toHaveBeenCalledWith(expect.objectContaining({ id: 'n1' }));
  });

  it('failed save shows the error and the draft restores on reopen', async () => {
    invoke.mockResolvedValue({ data: PIN, error: null });
    rpc.mockResolvedValue({ data: null, error: { message: 'permission_denied: no' } });
    const first = setup(); typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    fireEvent.change(await screen.findByTestId('venue-add-name'), { target: { value: 'Kept Name' } });
    fireEvent.click(screen.getByTestId('venue-add-save'));
    expect((await screen.findByTestId('venue-add-error')).textContent).toBe('Only organisers can add a venue.');
    first.unmount();
    setup();
    expect((screen.getByTestId('venue-add-name') as HTMLInputElement).value).toBe('Kept Name');
  });

  it('lookup errors show plain words and keep the typed text', async () => {
    invoke.mockResolvedValue({ data: { ok: false, reason: 'postcode_not_found' }, error: null });
    setup(); typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    expect((await screen.findByTestId('venue-add-error')).textContent).toMatch(/can.t find that postcode/);
    expect((screen.getByTestId('venue-add-box') as HTMLInputElement).value).toBe('E8 3PN');
  });
});

describe('flag', () => {
  it('flag-on copy line exists and the old line is untouched', () => {
    expect(COPY.venueNoneBodyAdd).toBe('Not listed yet? Tap Not listed? Add it. It takes a minute.');
    expect(COPY.venueNoneBody).toMatch(/Skip for now/);
  });
});
