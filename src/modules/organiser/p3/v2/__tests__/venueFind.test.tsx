// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ search: vi.fn(), loading: false }));
vi.mock('../../../shared/publicVenues', () => ({
  useVenueOptions: () => ({ isLoading: h.loading, data: [{ id: 'v1', name: 'The Vaults Bar', neighbourhood: 'Soho', city_name: 'London', address: null, postcode: 'W1 1AA' }] }),
}));
vi.mock('../../../shared/venueAdd', async (orig) => ({ ...((await orig()) as object), lookupSearch: h.search }));
vi.mock('../../../shared/VenueAddSheet', () => ({ VenueAddSheet: ({ initialQuery, onPickListed }: { initialQuery?: string; onPickListed?: (v: { id: string }) => void }) => <div data-testid="add-sheet">{initialQuery}<button data-testid="pick-listed" onClick={() => onPickListed?.({ id: 'v1' })} /></div> }));
import { VenueFind } from '../VenueFind';

const open = (p: Partial<React.ComponentProps<typeof VenueFind>> = {}) => {
  const props = { current: 'v1', mode: 'night' as const, dateWords: 'Fri 11 Dec', changed: false, onSave: vi.fn(), onBack: vi.fn(), onClose: vi.fn(), ...p };
  render(<QueryClientProvider client={new QueryClient()}><VenueFind {...props} /></QueryClientProvider>);
  return props;
};
// The add-a-venue flow only exists with the venue-add switch on.
beforeEach(() => { vi.stubEnv('VITE_ENABLE_VENUE_ADD', 'true'); });
afterEach(() => { cleanup(); vi.unstubAllEnvs(); h.search.mockReset(); h.loading = false; });

describe('VenueFind', () => {
  it('chooser shows the three ways and the current venue', () => {
    open();
    expect(screen.getByTestId('vf-now').textContent).toBe('Now: The Vaults Bar, Soho');
    expect(screen.getByText('Google Maps link')).toBeTruthy();
  });
  it('empty input says Type it first and sends nothing', () => {
    open(); fireEvent.click(screen.getByTestId('vf-how-name')); fireEvent.click(screen.getByTestId('vf-go'));
    expect(screen.getByTestId('vf-type-first').textContent).toBe('Type it first.');
    expect(h.search).not.toHaveBeenCalled();
  });
  it('saving the venue already set sends no command', async () => {
    h.search.mockResolvedValue({ ok: true, value: [], reason: '' });
    const p = open(); fireEvent.click(screen.getByTestId('vf-how-name'));
    fireEvent.change(screen.getByTestId('vf-input'), { target: { value: 'vaults' } }); fireEvent.click(screen.getByTestId('vf-go'));
    await waitFor(() => screen.getByText('Which one is it?'));
    fireEvent.click(screen.getByTestId('vf-row'));
    expect(p.onSave).not.toHaveBeenCalled(); expect(p.onClose).toHaveBeenCalled();
  });
  it('picking another listed venue saves it; a failed save shows its error', async () => {
    h.search.mockResolvedValue({ ok: true, value: [], reason: '' });
    const p = open({ current: 'other', onSave: vi.fn().mockResolvedValue({ ok: false, error: 'Nope' }) });
    fireEvent.click(screen.getByTestId('vf-how-name'));
    fireEvent.change(screen.getByTestId('vf-input'), { target: { value: 'vaults' } }); fireEvent.click(screen.getByTestId('vf-go'));
    await waitFor(() => screen.getByTestId('vf-row')); fireEvent.click(screen.getByTestId('vf-row'));
    await waitFor(() => screen.getByTestId('vf-error'));
    expect(p.onSave).toHaveBeenCalledWith('v1'); expect(screen.getByTestId('vf-error').textContent).toBe('Nope');
  });
  it('lookup failure shows an error and typed text survives Back', async () => {
    h.search.mockResolvedValue({ ok: false, value: [], reason: 'lookup_unavailable' });
    open(); fireEvent.click(screen.getByTestId('vf-how-name'));
    fireEvent.change(screen.getByTestId('vf-input'), { target: { value: 'zzz' } }); fireEvent.click(screen.getByTestId('vf-go'));
    await waitFor(() => screen.getByTestId('vf-error'));
    fireEvent.click(screen.getByTestId('vf-back')); fireEvent.click(screen.getByTestId('vf-how-name'));
    expect((screen.getByTestId('vf-input') as HTMLInputElement).value).toBe('zzz');
  });
  it('no result and None of these open the add flow; Back to usual stays reachable', async () => {
    h.search.mockResolvedValue({ ok: true, value: [], reason: '' });
    const p = open({ changed: true });
    fireEvent.click(screen.getByTestId('where-back')); expect(p.onBack).toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('vf-how-name'));
    fireEvent.change(screen.getByTestId('vf-input'), { target: { value: 'nowhere' } }); fireEvent.click(screen.getByTestId('vf-go'));
    await waitFor(() => screen.getByTestId('add-sheet'));
    expect(screen.getByTestId('add-sheet').textContent).toBe('nowhere');
  });
  it('a failed save of a listed venue picked inside the add flow leaves it and shows the error', async () => {
    h.search.mockResolvedValue({ ok: true, value: [], reason: '' });
    open({ current: 'other', onSave: vi.fn().mockResolvedValue({ ok: false, error: 'Nope' }) });
    fireEvent.click(screen.getByTestId('vf-how-name'));
    fireEvent.change(screen.getByTestId('vf-input'), { target: { value: 'nowhere' } }); fireEvent.click(screen.getByTestId('vf-go'));
    await waitFor(() => screen.getByTestId('add-sheet'));
    fireEvent.click(screen.getByTestId('pick-listed'));
    await waitFor(() => screen.getByTestId('vf-error'));
    expect(screen.queryByTestId('add-sheet')).toBeNull();
    expect(screen.getByTestId('vf-error').textContent).toBe('Nope');
  });
  it('rows are disabled while a save runs, so a double tap sends one command', async () => {
    h.search.mockResolvedValue({ ok: true, value: [], reason: '' });
    let done: (v: unknown) => void = () => {};
    const p = open({ current: 'other', onSave: vi.fn(() => new Promise((res) => { done = res; })) });
    fireEvent.click(screen.getByTestId('vf-how-name'));
    fireEvent.change(screen.getByTestId('vf-input'), { target: { value: 'vaults' } }); fireEvent.click(screen.getByTestId('vf-go'));
    await waitFor(() => screen.getByTestId('vf-row'));
    fireEvent.click(screen.getByTestId('vf-row'));
    await waitFor(() => expect((screen.getByTestId('vf-row') as HTMLButtonElement).disabled).toBe(true));
    fireEvent.click(screen.getByTestId('vf-row'));
    expect(p.onSave).toHaveBeenCalledTimes(1);
    done({ ok: true });
  });
  it('a lookup that finishes after the text changed is dropped', async () => {
    let resolve: (v: unknown) => void = () => {};
    h.search.mockReturnValue(new Promise((res) => { resolve = res; }));
    open(); fireEvent.click(screen.getByTestId('vf-how-name'));
    fireEvent.change(screen.getByTestId('vf-input'), { target: { value: 'vaults' } }); fireEvent.click(screen.getByTestId('vf-go'));
    fireEvent.change(screen.getByTestId('vf-input'), { target: { value: 'vaultsx' } });
    resolve({ ok: true, value: [], reason: '' });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText('Which one is it?')).toBeNull();
    expect((screen.getByTestId('vf-input') as HTMLInputElement).value).toBe('vaultsx');
  });
  it('Find it is disabled with a loading line until venues have loaded', () => {
    h.loading = true;
    open(); fireEvent.click(screen.getByTestId('vf-how-name'));
    expect((screen.getByTestId('vf-go') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('vf-loading')).toBeTruthy();
  });
  it('the area dot is written as an escape, not a raw character', async () => {
    h.search.mockResolvedValue({ ok: true, value: [], reason: '' });
    open({ current: 'other' }); fireEvent.click(screen.getByTestId('vf-how-name'));
    fireEvent.change(screen.getByTestId('vf-input'), { target: { value: 'vaults' } }); fireEvent.click(screen.getByTestId('vf-go'));
    await waitFor(() => screen.getByTestId('vf-row'));
    expect(screen.getByTestId('vf-row').textContent).toContain('Soho \u00b7 already');
  });
});

describe('VenueFind with venue add off', () => {
  it.each(['nowhere', 'vaults'])('%s: offers no new venue', async (term) => {
    h.search.mockResolvedValue({ ok: true, value: [{ name: 'Map Place', street: '1 St', city: 'Leeds', postcode: 'LS1 1AA', lat: 1, lng: 1 }], reason: '' });
    vi.stubEnv('VITE_ENABLE_VENUE_ADD', 'false');
    open({ current: 'other' });
    fireEvent.click(screen.getByTestId('vf-how-name'));
    fireEvent.change(screen.getByTestId('vf-input'), { target: { value: term } }); fireEvent.click(screen.getByTestId('vf-go'));
    await waitFor(() => screen.getByTestId(term === 'vaults' ? 'vf-row' : 'vf-error'));
    expect(screen.queryByTestId('add-sheet')).toBeNull();
    expect(screen.queryByTestId('vf-none')).toBeNull();
    expect(screen.queryByText('Map Place')).toBeNull();
  });
  it('a map result at a listed venue\u2019s postcode offers that venue', async () => {
    vi.stubEnv('VITE_ENABLE_VENUE_ADD', 'false');
    h.search.mockResolvedValue({ ok: true, value: [{ name: 'Map Place', street: '1 St', city: 'London', postcode: 'W11AA', lat: 1, lng: 1 }], reason: '' });
    open({ current: 'other' });
    fireEvent.click(screen.getByTestId('vf-how-name'));
    fireEvent.change(screen.getByTestId('vf-input'), { target: { value: 'zzz' } }); fireEvent.click(screen.getByTestId('vf-go'));
    expect((await screen.findByTestId('vf-row')).textContent).toContain('The Vaults Bar');
  });
});
