// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ search: vi.fn(), link: vi.fn(), on: true, sheet: vi.fn() }));
vi.mock('@/lib/featureFlags', () => ({ flags: { get organiserMatchEventPage() { return h.on; }, organiserLookNight: false } }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ isLoading: false, data: [] }), venueOptionsQueryKey: ['v'] }));
vi.mock('../../../shared/VenueMiniMap', () => ({ default: () => <div data-testid="map" /> }));
vi.mock('../../../shared/venueAdd', async (orig) => ({ ...((await orig()) as object), lookupSearch: h.search, lookupLink: h.link, lookupDetails: async () => null }));
vi.mock('../../../shared/VenueAddSheet', async (orig) => {
  const real = (await orig()) as { VenueAddSheet: React.ComponentType<Record<string, unknown>> };
  return { VenueAddSheet: (p: Record<string, unknown>) => { h.sheet(p.look); return <real.VenueAddSheet {...p} />; } };
});
import { VenueFind } from '../VenueFind';

const map = { name: 'Sample Dance Rooms', street: '14 Example Road', city: 'London', postcode: 'E1 1AA', lat: 51.5, lng: -0.1 };
const run = async () => {
  h.search.mockResolvedValue({ ok: true, value: [map], reason: '' });
  render(<QueryClientProvider client={new QueryClient()}><VenueFind current={null} mode="night" dateWords="Fri" onSave={vi.fn()} onClose={() => {}} /></QueryClientProvider>);
  fireEvent.click(screen.getByTestId('vf-how-name'));
  fireEvent.change(screen.getByTestId('vf-input'), { target: { value: 'sample' } });
  fireEvent.click(screen.getByTestId('vf-go'));
  await waitFor(() => screen.getByTestId('vf-row'));
};
// The add-a-venue flow only exists with the venue-add switch on.
beforeEach(() => { vi.stubEnv('VITE_ENABLE_VENUE_ADD', 'true'); sessionStorage.clear(); h.on = true; });
afterEach(() => { cleanup(); vi.unstubAllEnvs(); h.search.mockReset(); h.sheet.mockReset(); });

describe('VenueFind add flow, match look', () => {
  it('a tapped map result opens on Is this it? without the old search screen', async () => {
    await run();
    fireEvent.click(screen.getByTestId('vf-row'));
    expect(screen.getByText('Is this it?')).toBeTruthy();
    for (const v of ['14 Example Road', 'London', 'E1 1AA']) expect(screen.getByText(v)).toBeTruthy();
    expect(screen.queryByText('Where is it?')).toBeNull();
    expect(screen.queryByText('Map results')).toBeNull();
  });
  describe('Paste link', () => {
    const openLink = (readText: () => Promise<string>) => {
      vi.stubGlobal('navigator', { ...navigator, clipboard: { readText } });
      h.link.mockReset(); h.link.mockResolvedValue({ ok: true, value: map, reason: '' });
      render(<QueryClientProvider client={new QueryClient()}><VenueFind current={null} mode="night" dateWords="Fri" onSave={vi.fn()} onClose={() => {}} /></QueryClientProvider>);
      fireEvent.click(screen.getByTestId('vf-how-link')); fireEvent.click(screen.getByTestId('vf-go'));
    };
    afterEach(() => { vi.unstubAllGlobals(); });
    it('one tap reads the link and opens Is this it? with the address filled', async () => {
      openLink(async () => ' https://maps.app.goo.gl/a ');
      expect(await screen.findByText('Is this it?')).toBeTruthy();
      expect(h.link).toHaveBeenCalledWith('https://maps.app.goo.gl/a');
      for (const v of ['14 Example Road', 'London', 'E1 1AA']) expect(screen.getByText(v)).toBeTruthy();
    });
    it('the browser says no: asks for the link in the box, looks nothing up', async () => {
      openLink(async () => { throw new Error('denied'); });
      expect((await screen.findByTestId('vf-type-first')).textContent).toBe('Paste the link in the box first.');
      expect(h.link).not.toHaveBeenCalled();
    });
    it('gone back while the browser was asking: nothing is looked up', async () => {
      let give!: (v: string) => void;
      openLink(() => new Promise((res) => { give = res; }));
      fireEvent.click(screen.getByText('Back')); give('https://maps.app.goo.gl/a');
      await new Promise((res) => setTimeout(res, 20));
      expect(h.link).not.toHaveBeenCalled(); expect(screen.getByText('Find it by')).toBeTruthy();
    });
  });
  it('None of these returns to Find it by', async () => {
    await run();
    fireEvent.click(screen.getByTestId('vf-none'));
    expect(screen.getByText('Find it by')).toBeTruthy();
    expect(screen.queryByText('Where is it?')).toBeNull();
  });
  it('No, start again returns to Find it by', async () => {
    await run();
    fireEvent.click(screen.getByTestId('vf-row'));
    fireEvent.click(screen.getByTestId('venue-add-restart'));
    expect(screen.getByText('Find it by')).toBeTruthy();
  });
  it('passes look only when the flag is on', async () => {
    await run();
    fireEvent.click(screen.getByTestId('vf-row'));
    expect(h.sheet).toHaveBeenLastCalledWith('match');
    cleanup(); h.sheet.mockReset(); h.on = false;
    await run();
    fireEvent.click(screen.getByTestId('vf-row'));
    expect(h.sheet).toHaveBeenLastCalledWith(undefined);
  });
  it('a search that finds nothing stays on the input with one red line', async () => {
    h.search.mockResolvedValue({ ok: true, value: [], reason: '' });
    render(<QueryClientProvider client={new QueryClient()}><VenueFind current={null} mode="night" dateWords="Fri" onSave={vi.fn()} onClose={() => {}} /></QueryClientProvider>);
    fireEvent.click(screen.getByTestId('vf-how-name'));
    fireEvent.change(screen.getByTestId('vf-input'), { target: { value: 'nowhere' } });
    fireEvent.click(screen.getByTestId('vf-go'));
    await waitFor(() => screen.getByTestId('vf-error'));
    expect(screen.getByTestId('vf-error').textContent).toBe('Nothing found. Try the postcode or a Google Maps link.');
    expect((screen.getByTestId('vf-input') as HTMLInputElement).value).toBe('nowhere');
    expect(screen.queryByText('Is this it?')).toBeNull();
  });
  it('No, start again clears the stored venue draft', async () => {
    await run();
    fireEvent.click(screen.getByTestId('vf-row'));
    expect(sessionStorage.getItem('venue-add-draft')).not.toBeNull();
    fireEvent.click(screen.getByTestId('venue-add-restart'));
    expect(sessionStorage.getItem('venue-add-draft')).toBeNull();
  });
});
