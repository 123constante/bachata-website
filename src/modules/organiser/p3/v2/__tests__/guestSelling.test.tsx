// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ flag: true, read: vi.fn(), set: vi.fn(), prices: vi.fn(), setP: vi.fn() }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<{ flags: Record<string, unknown> }>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchSelling' ? h.flag : k === 'organiserGuestListLive' ? true : t[k as string]) }) };
});
vi.mock('../../guestlist/guestListApi', () => ({
  readNight: (...a: unknown[]) => h.read(...a), setNight: (...a: unknown[]) => h.set(...a),
  readPrices: (...a: unknown[]) => h.prices(...a), setPrices: (...a: unknown[]) => h.setP(...a),
  addName: vi.fn(), removeName: vi.fn(),
}));
vi.mock('../../guestlist/GuestListSheet', () => ({ GL_KEY: 'organiser-guest-list' }));
import { GuestSheet } from '../GuestSheet';

const view = (o: Record<string, unknown> = {}) => ({
  ok: true, role: 'owner', canEdit: true, canCheckIn: true, readOnly: null,
  night: { occurrenceId: 'o1', enabled: true, capacityMax: null, cutoffTime: null, closed: false, full: false, past: false, cancelled: false },
  counts: { names: 0, inCount: 0, placesLeft: null }, total: 0, entries: [], ...o,
});
const PRICES = { regular_party_price: 10, guest_list_party_price: 5, regular_class_party_price: null, guest_list_class_party_price: null, description: 'Hi' };
const at = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><GuestSheet occurrenceId="o1" seriesId="s1" weekly longDate="Fri" link="x" toast={vi.fn()} open onClose={vi.fn()} /></QueryClientProvider>);

beforeEach(() => { h.flag = true; h.read.mockReset().mockResolvedValue(view()); h.set.mockReset().mockResolvedValue({ ok: true }); h.prices.mockReset().mockResolvedValue(PRICES); h.setP.mockReset().mockResolvedValue({ ok: true }); });
afterEach(cleanup);

describe('guest list selling', () => {
  it('flag on: three tiles, no share link or Copy link', async () => {
    at();
    expect(await screen.findByTestId('gs-tiles')).toBeTruthy();
    expect(screen.getByText('Guest list: On')).toBeTruthy();
    expect(screen.queryByTestId('guest-link')).toBeNull();
    expect(screen.queryByTestId('guest-copy')).toBeNull();
    expect(document.querySelector('.ev2-sheet.pm-sheet.tk-sheet.gs-sheet')).not.toBeNull();
  });
  it('flag off: today\'s sheet keeps the link and Copy link', async () => {
    h.flag = false;
    at();
    expect(await screen.findByTestId('guest-copy')).toBeTruthy();
    expect(screen.queryByTestId('gs-tiles')).toBeNull();
    expect(document.querySelector('.pm-sheet, .tk-sheet, .gs-sheet')).toBeNull();
  });
  it('prices: Done with nothing changed sends no command; a change sends only that key', async () => {
    at();
    fireEvent.click(await screen.findByTestId('gs-tile-prices'));
    await waitFor(() => expect((screen.getByTestId('gs-regular_party_price') as HTMLInputElement).value).toBe('10'));
    fireEvent.click(screen.getByTestId('gs-done'));
    await waitFor(() => expect(screen.queryByTestId('gs-note')).toBeNull());
    expect(h.setP).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('gs-tile-prices'));
    await waitFor(() => expect((screen.getByTestId('gs-regular_party_price') as HTMLInputElement).value).toBe('10'));
    fireEvent.change(screen.getByTestId('gs-guest_list_party_price'), { target: { value: '7.5' } });
    fireEvent.click(screen.getByTestId('gs-done'));
    await waitFor(() => expect(h.setP).toHaveBeenCalledWith('s1', { guest_list_party_price: 7.5 }));
  });
  it('prices: a bad value sends nothing and keeps what was typed', async () => {
    at();
    fireEvent.click(await screen.findByTestId('gs-tile-prices'));
    await waitFor(() => expect((screen.getByTestId('gs-regular_party_price') as HTMLInputElement).value).toBe('10'));
    fireEvent.change(screen.getByTestId('gs-regular_party_price'), { target: { value: '1001' } });
    fireEvent.click(screen.getByTestId('gs-done'));
    expect(await screen.findByTestId('gs-price-bad')).toBeTruthy();
    expect(h.setP).not.toHaveBeenCalled();
    expect((screen.getByTestId('gs-regular_party_price') as HTMLInputElement).value).toBe('1001');
  });
  it('view only (not owner): prices disabled with the reason, nothing read', async () => {
    h.read.mockResolvedValue(view({ role: 'manager' }));
    at();
    fireEvent.click(await screen.findByTestId('gs-tile-prices'));
    expect(await screen.findByTestId('gs-owner-only')).toBeTruthy();
    expect((screen.getByTestId('gs-note') as HTMLTextAreaElement).disabled).toBe(true);
    expect(h.prices).not.toHaveBeenCalled();
  });
  it('places: changed max goes through setNight on Done', async () => {
    at();
    fireEvent.click(await screen.findByTestId('gs-tile-places'));
    fireEvent.change(screen.getByTestId('gs-max'), { target: { value: '40' } });
    fireEvent.click(screen.getByTestId('gs-done'));
    await waitFor(() => expect(h.set).toHaveBeenCalledWith('o1', true, 40, null));
  });
});
