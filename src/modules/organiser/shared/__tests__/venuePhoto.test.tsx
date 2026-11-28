// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const rpc = vi.hoisted(() => vi.fn());
const invoke = vi.hoisted(() => vi.fn());
const upload = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc, functions: { invoke }, storage: { from: () => ({ upload, getPublicUrl: (p: string) => ({ data: { publicUrl: `https://x/${p}` } }) }) } },
}));
vi.mock('../VenueMiniMap', () => ({ default: () => <div /> }));
vi.mock('../publicVenues', async (orig) => ({ ...(await orig<typeof import('../publicVenues')>()), useVenueOptions: () => ({ data: [], isPending: false, isError: false }) }));
const ENC = { blob: new Blob(['x']), mime: 'image/webp' as const, ext: 'webp' as const, width: 800, height: 600 };
vi.mock('../flyerModel', async (orig) => ({ ...(await orig<typeof import('../flyerModel')>()), reencodeFlyer: vi.fn(async () => ENC), checkFlyerBytes: vi.fn(async () => null) }));

import { VenueAddSheet } from '../VenueAddSheet';
import { FLYER_PROBLEM_COPY, checkFlyerBytes } from '../flyerModel';
import { VENUE_PHOTO_PATH_RE, uploadVenuePhoto } from '../venuePhotoApi';

const ID = '123e4567-e89b-12d3-a456-426614174000';
const CALLS = () => rpc.mock.calls.map((c) => c[0]);
async function openCard() {
  invoke.mockResolvedValue({ data: { ok: true, results: [{ name: 'Bar X', street: '1 High St', postcode: 'E8 1AA', city: 'London', lat: 51, lng: 0 }] }, error: null });
  const h = { onPickListed: vi.fn(), onPickNew: vi.fn(), onPickNearby: vi.fn(), onClose: vi.fn() };
  render(<QueryClientProvider client={new QueryClient()}><VenueAddSheet {...h} /></QueryClientProvider>);
  fireEvent.change(screen.getByTestId('venue-add-box'), { target: { value: 'bar x' } });
  fireEvent.click(await screen.findByText('Bar X', {}, { timeout: 2000 }));
  return h;
}
const pick = async () => {
  fireEvent.change(screen.getByTestId('venue-add-photo-input'), { target: { files: [new File([new Uint8Array(10)], 'a.png', { type: 'image/png' })] } });
  await screen.findByTestId('venue-add-photo-preview');
};
const created = { data: { ok: true, id: ID, name: 'Bar X', city_name: 'London' }, error: null };

beforeEach(() => { sessionStorage.clear(); rpc.mockReset(); invoke.mockReset(); upload.mockReset(); });
afterEach(cleanup);

describe('venue photo', () => {
  it('upload path matches the W8 regex; upsert false', async () => {
    upload.mockResolvedValue({ error: null });
    const url = await uploadVenuePhoto(ID, ENC);
    const [path, , opts] = upload.mock.calls[0];
    expect(path).toMatch(VENUE_PHOTO_PATH_RE);
    expect(opts).toMatchObject({ upsert: false, cacheControl: '31536000' });
    expect(url).toBe(`https://x/${path}`);
  });

  it('with photo: create -> upload -> update in order; without: neither', async () => {
    upload.mockResolvedValue({ error: null });
    rpc.mockResolvedValueOnce(created).mockResolvedValueOnce({ data: { ok: true }, error: null });
    const h = await openCard(); await pick();
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await waitFor(() => expect(h.onPickNew).toHaveBeenCalled());
    expect(CALLS()).toEqual(['organiser_create_venue_v1', 'organiser_update_venue_facts_v1']);
    expect(upload.mock.invocationCallOrder[0]).toBeLessThan(rpc.mock.invocationCallOrder[1]); // upload before update
    expect(upload.mock.calls[0][0].startsWith(`${ID}/`)).toBe(true);
    expect(rpc.mock.calls[1][1]).toEqual({ p_venue_id: ID, p: { photo_url: [expect.stringContaining(ID)] } });
  });

  it('without a photo: no upload, no update', async () => {
    rpc.mockResolvedValueOnce(created);
    const h = await openCard();
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await waitFor(() => expect(h.onPickNew).toHaveBeenCalled());
    expect(CALLS()).toEqual(['organiser_create_venue_v1']); expect(upload).not.toHaveBeenCalled();
  });

  it('upload 403: venue saved, Try again retries upload only', async () => {
    upload.mockResolvedValueOnce({ error: { status: 403, message: 'row-level security' } }).mockResolvedValueOnce({ error: null });
    rpc.mockResolvedValueOnce(created).mockResolvedValueOnce({ data: { ok: true }, error: null });
    const h = await openCard(); await pick();
    fireEvent.click(screen.getByTestId('venue-add-save'));
    expect((await screen.findByTestId('venue-add-photo-failed')).textContent).toContain('Venue saved. The photo didn’t upload.');
    expect(h.onPickNew).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('venue-add-photo-retry'));
    await waitFor(() => expect(h.onPickNew).toHaveBeenCalledWith({ id: ID, name: 'Bar X', city_name: 'London' }));
    expect(CALLS().filter((c) => c === 'organiser_create_venue_v1')).toHaveLength(1);
    expect(upload).toHaveBeenCalledTimes(2);
  });

  it('S1: a failed Try again shows the reason (upload 403 = permission copy)', async () => {
    upload.mockResolvedValue({ error: { status: 403 } });
    rpc.mockResolvedValueOnce(created);
    await openCard(); await pick();
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await screen.findByTestId('venue-add-photo-failed');
    fireEvent.click(screen.getByTestId('venue-add-photo-retry'));
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(2));
    expect((await screen.findByTestId('venue-add-photo-retry-problem')).textContent).toBe(FLYER_PROBLEM_COPY.permission);
  });

  it('S1: no specific reason shows the generic line', async () => {
    upload.mockResolvedValue({ error: null });
    rpc.mockResolvedValueOnce(created).mockResolvedValue({ data: null, error: { message: 'boom' } });
    await openCard(); await pick();
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await screen.findByTestId('venue-add-photo-failed');
    fireEvent.click(screen.getByTestId('venue-add-photo-retry'));
    expect((await screen.findByTestId('venue-add-photo-retry-problem')).textContent).toBe('Still didn\u2019t upload. Try again later or skip.');
  });

  it('N1: the first failed upload shows its reason before any retry', async () => {
    upload.mockResolvedValue({ error: { status: 403 } });
    rpc.mockResolvedValueOnce(created);
    await openCard(); await pick();
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await screen.findByTestId('venue-add-photo-failed');
    expect(screen.getByTestId('venue-add-photo-retry-problem').textContent).toBe(FLYER_PROBLEM_COPY.permission);
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it('N2: saved but photo failed, closing the sheet picks the venue once', async () => {
    upload.mockResolvedValue({ error: { status: 403 } });
    rpc.mockResolvedValueOnce(created);
    const h = await openCard(); await pick();
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await screen.findByTestId('venue-add-photo-failed');
    fireEvent.click(screen.getByText('Close'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(h.onPickNew).toHaveBeenCalledTimes(1);
    expect(h.onPickNew).toHaveBeenCalledWith({ id: ID, name: 'Bar X', city_name: 'London' });
    expect(h.onClose).not.toHaveBeenCalled();
    expect(CALLS().filter((c) => c === 'organiser_create_venue_v1')).toHaveLength(1);
  });

  it('N3: draft is cleared when the venue is saved but the photo failed', async () => {
    upload.mockResolvedValue({ error: { status: 403 } });
    rpc.mockResolvedValueOnce(created);
    await openCard(); await pick();
    expect(sessionStorage.length).toBeGreaterThan(0);
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await screen.findByTestId('venue-add-photo-failed');
    expect(sessionStorage.length).toBe(0);
  });

  it('S2: upload ok but RPC failed; retry uploads once in total, updates twice', async () => {
    upload.mockResolvedValue({ error: null });
    rpc.mockResolvedValueOnce(created).mockResolvedValueOnce({ data: null, error: { message: 'boom' } }).mockResolvedValueOnce({ data: { ok: true }, error: null });
    const h = await openCard(); await pick();
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await screen.findByTestId('venue-add-photo-failed');
    fireEvent.click(screen.getByTestId('venue-add-photo-retry'));
    await waitFor(() => expect(h.onPickNew).toHaveBeenCalled());
    expect(CALLS().filter((c) => c === 'organiser_update_venue_facts_v1')).toHaveLength(2);
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it('skip photo picks the saved venue', async () => {
    upload.mockResolvedValue({ error: { status: 403 } });
    rpc.mockResolvedValueOnce(created);
    const h = await openCard(); await pick();
    fireEvent.click(screen.getByTestId('venue-add-save'));
    fireEvent.click(await screen.findByTestId('venue-add-photo-skip'));
    expect(h.onPickNew).toHaveBeenCalledWith({ id: ID, name: 'Bar X', city_name: 'London' });
  });

  it('busy disables the picker button, input and Remove', async () => {
    let release: (v: unknown) => void = () => {};
    rpc.mockReturnValueOnce(new Promise((r) => { release = r; }));
    await openCard(); await pick();
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await waitFor(() => expect((screen.getByTestId('venue-add-photo-input') as HTMLInputElement).disabled).toBe(true));
    expect((screen.getByTestId('venue-add-photo-remove') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('venue-add-photo-pick') as HTMLButtonElement).disabled).toBe(true);
    release({ data: { ok: false, reason: 'nearby', venues: [] }, error: null });
  });

  it('Remove tap drops the preview', async () => {
    await openCard(); await pick();
    fireEvent.click(screen.getByTestId('venue-add-photo-remove'));
    expect(screen.queryByTestId('venue-add-photo-preview')).toBeNull();
  });

  it('N9: a bad file shows the FLYER_PROBLEM_COPY text and adds no photo', async () => {
    vi.mocked(checkFlyerBytes).mockResolvedValueOnce('type');
    await openCard();
    fireEvent.change(screen.getByTestId('venue-add-photo-input'), { target: { files: [new File([new Uint8Array(10)], 'a.png', { type: 'image/png' })] } });
    expect((await screen.findByTestId('venue-add-photo-problem')).textContent).toBe(FLYER_PROBLEM_COPY.type);
    expect(screen.queryByTestId('venue-add-photo-preview')).toBeNull();
  });

  it('N9: create fails -> the picked photo preview is still shown', async () => {
    rpc.mockResolvedValueOnce({ data: { ok: false, reason: 'nearby', venues: [] }, error: null });
    await openCard(); await pick();
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await waitFor(() => expect((screen.getByTestId('venue-add-save') as HTMLButtonElement).disabled).toBe(false));
    expect(screen.getByTestId('venue-add-photo-preview')).toBeTruthy();
    expect(upload).not.toHaveBeenCalled();
  });

  it('N2: the picker is a button that opens the hidden input', async () => {
    await openCard();
    const input = screen.getByTestId('venue-add-photo-input') as HTMLInputElement;
    const click = vi.spyOn(input, 'click');
    fireEvent.click(screen.getByTestId('venue-add-photo-pick'));
    expect(click).toHaveBeenCalled();
    expect(input.className).toContain('sr-only');
  });
});
