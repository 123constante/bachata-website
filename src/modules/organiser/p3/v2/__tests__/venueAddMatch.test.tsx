// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const m = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [] }), venueOptionsQueryKey: ['v'] }));
vi.mock('../../../shared/VenueMiniMap', () => ({ default: () => <div data-testid="map" /> }));
vi.mock('../../../shared/venueAdd', async (orig) => ({
  ...((await orig()) as object),
  lookupDetails: async () => null,
  createVenue: (...a: unknown[]) => m.create(...a),
}));
import { VenueAddSheet } from '../../../shared/VenueAddSheet';

// Save waits while the lookup runs ("Checking"), then opens whether or not anything was found.
const saveReady = () => waitFor(() => expect((screen.getByTestId('venue-add-save') as HTMLButtonElement).disabled).toBe(false), { timeout: 3000 });
const tapSave = async () => { await saveReady(); fireEvent.click(screen.getByTestId('venue-add-save')); };
const place = { name: 'Sample Dance Rooms', street: '14 Example Road', city: 'London', postcode: 'E1 1AA', lat: 51.5, lng: -0.1 };
const seed = (p: object) => sessionStorage.setItem('venue-add-draft', JSON.stringify({ q: 'sample', place: p }));
const show = (look?: 'match') => render(
  <QueryClientProvider client={new QueryClient()}>
    <VenueAddSheet look={look} onPickListed={() => {}} onPickNew={() => {}} onPickNearby={() => {}} onClose={() => {}} />
  </QueryClientProvider>,
);
beforeEach(() => { sessionStorage.clear(); m.create.mockReset(); });
afterEach(cleanup);

describe('VenueAddSheet match look', () => {
  it('without the prop the old card is unchanged', () => {
    seed(place); show();
    expect(screen.getByTestId('venue-add-card').getAttribute('data-look')).toBeNull();
    expect(screen.getByText('Quick taps for dancers')).toBeTruthy();
    expect(screen.queryByText('Is this it?')).toBeNull();
  });
  it('shows Is this it? then the form with its rows', async () => {
    seed(place); show('match');
    expect(screen.getByText('Is this it?')).toBeTruthy();
    await saveReady();
    expect(screen.getByText('Yes, save venue')).toBeTruthy();
    fireEvent.click(screen.getByText('Change or add details'));
    expect(screen.getByLabelText('Name')).toBeTruthy();
    for (const t of ['Photo', 'Website and phone', 'Floor, bar, cloakroom']) expect(screen.getByText(t)).toBeTruthy();
  });
  it('no name: goes straight to the form with Save disabled and a reason', () => {
    seed({ ...place, name: '' }); show('match');
    expect((screen.getByTestId('venue-add-save') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Add the venue name to save.')).toBeTruthy();
  });
  it('opens the small sheets', () => {
    seed({ ...place, name: '' }); show('match');
    fireEvent.click(screen.getByTestId('venue-add-tile-web'));
    expect(screen.getByText('Website and phone')).toBeTruthy();
    fireEvent.click(screen.getByTestId('venue-add-panel-done'));
    fireEvent.click(screen.getByTestId('venue-add-tile-dancers'));
    expect(screen.getByText('For dancers')).toBeTruthy();
    expect(screen.getByText('Skip any you don’t know. Skipped ones don’t show to dancers.')).toBeTruthy();
    fireEvent.click(screen.getByTestId('venue-add-panel-done'));
    fireEvent.click(screen.getByTestId('venue-add-tile-photo'));
    expect(screen.getByText('Add a photo')).toBeTruthy();
  });
  it('a failed save keeps every typed field', async () => {
    seed(place); show('match');
    fireEvent.click(screen.getByText('Change or add details'));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'My typed name' } });
    fireEvent.click(screen.getByTestId('venue-add-tile-web'));
    fireEvent.change(screen.getByTestId('venue-add-phone'), { target: { value: '0123 456' } });
    fireEvent.click(screen.getByTestId('venue-add-panel-done'));
    m.create.mockResolvedValue({ kind: 'error', message: 'Nope' });
    await tapSave();
    await waitFor(() => expect(screen.getByTestId('venue-add-error').textContent).toBe('Nope'));
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('My typed name');
    expect((screen.getByLabelText('Number and street') as HTMLInputElement).value).toBe('14 Example Road');
    expect((screen.getByLabelText('City') as HTMLInputElement).value).toBe('London');
    expect((screen.getByLabelText('Postcode') as HTMLInputElement).value).toBe('E1 1AA');
    fireEvent.click(screen.getByTestId('venue-add-tile-web'));
    expect((screen.getByTestId('venue-add-phone') as HTMLInputElement).value).toBe('0123 456');
  });
  it('nearby answer renders in the match look', async () => {
    seed(place); show('match');
    m.create.mockResolvedValue({ kind: 'nearby', venues: [{ id: 'n1', name: 'The Vaults Bar', distance_m: 40, address: 'Soho', postcode: null }] });
    await tapSave();
    await waitFor(() => expect(screen.getByText('Is it The Vaults Bar?')).toBeTruthy());
    expect(screen.getByText('Yes, use that one').className).toBe('vam-main');
  });
  it('reopening with the same initialPlace brings back typed name and phone', () => {
    const open = () => render(
      <QueryClientProvider client={new QueryClient()}>
        <VenueAddSheet look="match" initialPlace={place} onPickListed={() => {}} onPickNew={() => {}} onPickNearby={() => {}} onClose={() => {}} />
      </QueryClientProvider>,
    );
    const first = open();
    fireEvent.click(screen.getByText('Change or add details'));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'My typed name' } });
    fireEvent.click(screen.getByTestId('venue-add-tile-web'));
    fireEvent.change(screen.getByTestId('venue-add-phone'), { target: { value: '0123 456' } });
    first.unmount();
    open();
    fireEvent.click(screen.getByText('Change or add details'));
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('My typed name');
    fireEvent.click(screen.getByTestId('venue-add-tile-web'));
    expect((screen.getByTestId('venue-add-phone') as HTMLInputElement).value).toBe('0123 456');
  });
  it('Start again on the form is disabled while saving', async () => {
    seed(place); show('match');
    m.create.mockReturnValue(new Promise(() => {}));
    fireEvent.click(screen.getByText('Change or add details'));
    await tapSave();
    await waitFor(() => expect((screen.getByTestId('venue-add-restart') as HTMLButtonElement).disabled).toBe(true));
  });
});
