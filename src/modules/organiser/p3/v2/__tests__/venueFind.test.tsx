// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ search: vi.fn() }));
vi.mock('../../../shared/publicVenues', () => ({
  useVenueOptions: () => ({ data: [{ id: 'v1', name: 'The Vaults Bar', neighbourhood: 'Soho', city_name: 'London', address: null, postcode: 'W1 1AA' }] }),
}));
vi.mock('../../../shared/venueAdd', async (orig) => ({ ...((await orig()) as object), lookupSearch: h.search }));
vi.mock('../../../shared/VenueAddSheet', () => ({ VenueAddSheet: ({ initialQuery }: { initialQuery?: string }) => <div data-testid="add-sheet">{initialQuery}</div> }));
import { VenueFind } from '../VenueFind';

const open = (p: Partial<React.ComponentProps<typeof VenueFind>> = {}) => {
  const props = { current: 'v1', mode: 'night' as const, dateWords: 'Fri 11 Dec', changed: false, onSave: vi.fn(), onBack: vi.fn(), onClose: vi.fn(), ...p };
  render(<QueryClientProvider client={new QueryClient()}><VenueFind {...props} /></QueryClientProvider>);
  return props;
};
afterEach(() => { cleanup(); h.search.mockReset(); });

describe('VenueFind', () => {
  it('chooser shows the three ways and the current venue', () => {
    open();
    expect(screen.getByTestId('vf-now').textContent).toBe('Now: The Vaults Bar');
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
});
