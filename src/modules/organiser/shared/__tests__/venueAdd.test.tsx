// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const rpc = vi.hoisted(() => vi.fn());
const invoke = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, functions: { invoke } } }));
const mapProps = vi.hoisted(() => ({ cur: null as null | { lat: number; lng: number; onMove: (a: number, b: number) => void } }));
vi.mock('../VenueMiniMap', () => ({
  default: (p: { lat: number; lng: number; onMove: (a: number, b: number) => void }) => { mapProps.cur = p; return <div data-testid="fake-map" />; },
}));
vi.mock('../publicVenues', async (orig) => ({
  ...(await orig<typeof import('../publicVenues')>()),
  useVenueOptions: () => ({ data: [{ id: 'v1', name: 'Ritmo Club', neighbourhood: null, city_name: 'London', address: null, postcode: null }], isPending: false, isError: false }),
}));

const photoApi = vi.hoisted(() => ({ up: vi.fn(), set: vi.fn() }));
vi.mock('../venuePhotoApi', () => ({ uploadVenuePhoto: photoApi.up, setVenuePhoto: photoApi.set }));
vi.mock('../flyerModel', async (orig) => ({
  ...(await orig<typeof import('../flyerModel')>()),
  checkFlyerFile: () => null, checkFlyerBytes: async () => null, reencodeFlyer: async () => ({ blob: new Blob(['x']), width: 1, height: 1 }),
}));

import { VenueAddSheet } from '../VenueAddSheet';
import { classifyVenueInput, lookupErrorCopy, saveErrorCopy, loadDraft, factsPayload, INVALID_PAYLOAD_COPY, SAVE_FAILED_COPY, LOOKUP_FAILED_COPY, lookupSearch } from '../venueAdd';
import { COPY } from '../../p3/new/model';
import { needsRecentre } from '../recentre';

const LINKS = ['https://maps.app.goo.gl/abc123', 'maps.app.goo.gl/abc', 'https://www.google.com/maps/place/X', 'google.co.uk/maps/@51,0,15z', 'http://example.com'];
const POSTCODES = ['E8 3PN', 'e83pn', 'SW1A 1AA', 'M1 1AE', 'W1D 4AB'];
const NAMES = ['Ritmo', 'The Bar 12', 'ab', 'E8'];

describe('classifyVenueInput', () => {
  it.each(LINKS)('link: %s', (s) => expect(classifyVenueInput(s)).toBe('link'));
  it.each(POSTCODES)('postcode: %s', (s) => expect(classifyVenueInput(s)).toBe('postcode'));
  it.each(NAMES)('search: %s', (s) => expect(classifyVenueInput(s)).toBe('search'));
  it.each(['', ' ', 'a'])('short: "%s"', (s) => expect(classifyVenueInput(s)).toBe('short'));
});

describe('error copy', () => {
  it.each([
    ['slow_down', 'Too many lookups. Wait a minute and try again.'],
    ['lookup_unavailable', LOOKUP_FAILED_COPY],
    ['bad_link', 'That link has no map pin. Open the venue in Google Maps, tap Share, copy the link.'],
    ['no_pin_in_link', 'That link has no map pin. Open the venue in Google Maps, tap Share, copy the link.'],
    ['postcode_not_found', "We can't find that postcode. Check it, or paste a Google Maps link."],
    ['network down', LOOKUP_FAILED_COPY],
    ['', LOOKUP_FAILED_COPY],
  ])('lookup: %s', (r, copy) => expect(lookupErrorCopy(r)).toBe(copy));
  it.each([
    ['permission_denied: not an organiser', 'Only organisers can add a venue.'],
    ['rate_limited', "You've added 10 venues today. Try again tomorrow."],
    ['invalid_payload: name is too long', 'name is too long'],
    ['unauthorised', SAVE_FAILED_COPY],
    ['bad_input', SAVE_FAILED_COPY],
    ['too_large', SAVE_FAILED_COPY],
    ['network down', SAVE_FAILED_COPY],
    ['', SAVE_FAILED_COPY],
  ])('save: %s', (r, copy) => expect(saveErrorCopy(r)).toBe(copy));
  it('save copy never mentions the map search', () => expect(SAVE_FAILED_COPY).not.toMatch(/map/));
});

const PIN = { ok: true, place: { postcode: 'E8 3PN', city: 'London', lat: 51.5, lng: -0.06 } };
function setup() {
  const h = { onPickListed: vi.fn(), onPickNew: vi.fn(), onPickNearby: vi.fn(), onClose: vi.fn() };
  const ui = <QueryClientProvider client={new QueryClient()}><VenueAddSheet {...h} /></QueryClientProvider>;
  return { h, ...render(ui), ui };
}
const typeBox = (v: string) => fireEvent.change(screen.getByTestId('venue-add-box'), { target: { value: v } });

beforeEach(() => { sessionStorage.clear(); rpc.mockReset(); invoke.mockReset(); photoApi.up.mockReset(); photoApi.set.mockReset(); });
afterEach(cleanup);

describe('VenueAddSheet', () => {
  it('postcode path: card has postcode, city, pin; name and street empty with the hint; save blocked until named', async () => {
    invoke.mockResolvedValue({ data: PIN, error: null });
    setup(); typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    await screen.findByTestId('venue-add-card');
    expect(invoke).toHaveBeenCalledWith('venue-lookup', { body: { mode: 'postcode', postcode: 'E8 3PN' } });
    expect((screen.getByTestId('venue-add-postcode') as HTMLInputElement).value).toBe('E8 3PN');
    expect((screen.getByTestId('venue-add-name') as HTMLInputElement).value).toBe('');
    expect(screen.getAllByText(/postcodes don.t include streets/).length).toBe(1);
    expect(screen.getByText('Type the venue name')).toBeTruthy();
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
    expect(Object.keys(rpc.mock.calls[0][1].p)).not.toContain('country');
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
    expect(rpc).toHaveBeenCalledTimes(1);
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
    rpc.mockResolvedValue({ data: null, error: { message: 'permission_denied: no' }, status: 403 });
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

describe('review fixes', () => {
  const deferred = () => { let res!: (v: unknown) => void; const p = new Promise((r) => { res = r; }); return { p, res }; };

  it('search keeps the house number', async () => {
    invoke.mockResolvedValue({ data: { ok: true, results: [{ name: 'Bar', housenumber: '12', street: 'High St', postcode: 'E8 1AA', city: 'London', lat: 51, lng: 0 }] }, error: null });
    const r = await lookupSearch('bar');
    expect(r.value[0].street).toBe('12 High St');
  });

  it('a save network throw and unknown errors say Couldn\'t save, not the map line', async () => {
    invoke.mockResolvedValue({ data: PIN, error: null });
    rpc.mockRejectedValue(new Error('offline'));
    setup(); typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    fireEvent.change(await screen.findByTestId('venue-add-name'), { target: { value: 'N' } });
    fireEvent.click(screen.getByTestId('venue-add-save'));
    expect((await screen.findByTestId('venue-add-error')).textContent).toBe(SAVE_FAILED_COPY);
    expect((screen.getByTestId('venue-add-name') as HTMLInputElement).value).toBe('N');
  });

  it('double tap Save sends one RPC', async () => {
    invoke.mockResolvedValue({ data: PIN, error: null });
    const d = deferred(); rpc.mockReturnValue(d.p);
    const { h } = setup(); typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    fireEvent.change(await screen.findByTestId('venue-add-name'), { target: { value: 'N' } });
    const save = screen.getByTestId('venue-add-save');
    fireEvent.click(save); fireEvent.click(save);
    expect(rpc).toHaveBeenCalledTimes(1);
    d.res({ data: { ok: true, id: 'x', name: 'N', city_name: 'London' }, error: null });
    await waitFor(() => expect(h.onPickNew).toHaveBeenCalledTimes(1));
  });

  it('out-of-order search answers: the older answer cannot replace the newer list (the two seq guards are redundant, so this proves the behaviour, not each guard)', async () => {
    const a = deferred(); const b = deferred();
    invoke.mockReturnValueOnce(a.p).mockReturnValueOnce(b.p);
    setup(); typeBox('first');
    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1), { timeout: 2000 });
    typeBox('second');
    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(2), { timeout: 2000 });
    b.res({ data: { ok: true, results: [{ name: 'Second Bar', street: '', postcode: '', city: '', lat: 1, lng: 1 }] }, error: null });
    await screen.findByText('Second Bar');
    a.res({ data: { ok: true, results: [{ name: 'First Bar', street: '', postcode: '', city: '', lat: 1, lng: 1 }] }, error: null });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText('First Bar')).toBeNull();
    expect(screen.getByText('Second Bar')).toBeTruthy();
  });

  it('a link answer for old box text is ignored; the box stays editable', async () => {
    const a = deferred(); invoke.mockReturnValue(a.p);
    setup(); typeBox('https://maps.app.goo.gl/old'); fireEvent.click(screen.getByTestId('venue-add-go'));
    typeBox('https://maps.app.goo.gl/new');
    a.res({ data: PIN, error: null });
    await waitFor(() => expect((screen.getByTestId('venue-add-go') as HTMLButtonElement).disabled).toBe(false));
    expect(screen.queryByTestId('venue-add-card')).toBeNull();
    expect((screen.getByTestId('venue-add-box') as HTMLInputElement).value).toBe('https://maps.app.goo.gl/new');
  });

  it('draft is cleared when the box is emptied', () => {
    setup(); typeBox('abc'); expect(loadDraft()).not.toBeNull();
    typeBox(''); expect(loadDraft()).toBeNull();
  });

  it('draft is cleared when a listed venue is picked', async () => {
    invoke.mockResolvedValue({ data: { ok: true, results: [] }, error: null });
    setup(); typeBox('ritmo');
    expect(loadDraft()).not.toBeNull();
    fireEvent.click(await screen.findByText('Ritmo Club'));
    expect(loadDraft()).toBeNull();
  });

  it('all nearby venues are listed, each with its own button, passing the city', async () => {
    invoke.mockResolvedValue({ data: PIN, error: null });
    rpc.mockResolvedValue({ data: { ok: false, reason: 'nearby', venues: [
      { id: 'n1', name: 'A', address: null, postcode: null, city_name: 'London', distance_m: 5 },
      { id: 'n2', name: 'B', address: null, postcode: null, distance_m: 9 },
    ] }, error: null });
    const { h } = setup(); typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    fireEvent.change(await screen.findByTestId('venue-add-name'), { target: { value: 'N' } });
    fireEvent.click(screen.getByTestId('venue-add-save'));
    const btns = await screen.findAllByTestId('venue-add-use-nearby');
    expect(btns).toHaveLength(2);
    fireEvent.click(btns[0]);
    expect(h.onPickNearby).toHaveBeenCalledWith(expect.objectContaining({ id: 'n1', city_name: 'London' }));
  });

  it('city and postcode inputs are length-capped', async () => {
    invoke.mockResolvedValue({ data: PIN, error: null });
    setup(); typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    expect((await screen.findByTestId('venue-add-city') as HTMLInputElement).maxLength).toBe(80);
    expect((screen.getByTestId('venue-add-postcode') as HTMLInputElement).maxLength).toBe(10);
  });
});

describe('quick taps and review nits', () => {
  const deferred = () => { let res!: (v: unknown) => void; const p = new Promise((r) => { res = r; }); return { p, res }; };
  async function toCard() {
    invoke.mockResolvedValue({ data: PIN, error: null });
    const s = setup(); typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    fireEvent.change(await screen.findByTestId('venue-add-name'), { target: { value: 'N' } });
    return s;
  }
  const sent = () => rpc.mock.calls[0][1].p as Record<string, unknown>;
  const OK = { data: { ok: true, id: 'x', name: 'N', city_name: 'London' }, error: null };

  it.each([
    ['floor', 'Wood', 'floor_type', 'Wood'], ['floor', 'Sprung', 'floor_type', 'Sprung'], ['floor', 'Tiles', 'floor_type', 'Tile'], ['floor', 'Concrete', 'floor_type', 'Concrete'],
    ['cloakroom', 'Yes', 'cloakroom_available', true], ['cloakroom', 'No', 'cloakroom_available', false],
    ['bar', 'Yes', 'bar_available', true], ['bar', 'No', 'bar_available', false],
    ['water', 'Yes', 'water_situation', 'Free water'], ['water', 'No', 'water_situation', 'No free water'],
  ])('chip %s/%s sends %s', async (k, t, key, val) => {
    rpc.mockResolvedValue(OK); await toCard();
    fireEvent.click(screen.getByTestId(`venue-add-fact-${k}-${t}`));
    expect(screen.getByTestId(`venue-add-fact-${k}-${t}`).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    expect(sent()[key as string]).toBe(val);
  });

  it('pin moved -> payload and draft carry the new lat/lng; unmoved -> today payload', async () => {
    rpc.mockResolvedValue(OK); await toCard();
    await screen.findByTestId('fake-map');
    expect(screen.getByText(/Drag the pin/)).toBeTruthy();
    act(() => mapProps.cur!.onMove(51.512345678, -0.0612345678));
    expect(JSON.parse(sessionStorage.getItem('venue-add-draft')!).place).toMatchObject({ lat: 51.512346, lng: -0.061235 });
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    expect(sent()).toMatchObject({ lat: 51.512346, lng: -0.061235 });
  });

  it('pin not moved sends the looked-up lat/lng', async () => {
    rpc.mockResolvedValue(OK); await toCard();
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    expect(sent()).toMatchObject({ lat: 51.5, lng: -0.06 });
  });

  it('no pin -> no map', () => {
    sessionStorage.setItem('venue-add-draft', JSON.stringify({ q: '', place: { name: 'A', street: '', city: '', postcode: '', lat: null, lng: null } }));
    setup();
    expect(screen.queryByTestId('fake-map')).toBeNull();
    expect(screen.getByTestId('venue-add-reason')).toBeTruthy();
  });

  it('fact chips are disabled while saving', async () => {
    const d = deferred(); rpc.mockReturnValue(d.p); await toCard();
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await waitFor(() => expect((screen.getByTestId('venue-add-fact-bar-Yes') as HTMLButtonElement).disabled).toBe(true));
    d.res(OK);
  });

  it('old draft floor "Tiles" loads as "Tile"', () => {
    sessionStorage.setItem('venue-add-draft', JSON.stringify({ q: '', place: { name: 'A', street: '', city: '', postcode: '', lat: 1, lng: 2, facts: { floor: 'Tiles' } } }));
    expect(loadDraft()?.place?.facts).toEqual({ floor: 'Tile' });
    setup();
    expect(screen.getByTestId('venue-add-fact-floor-Tiles').getAttribute('aria-pressed')).toBe('true');
  });

  it('no tap sends no fact keys', async () => {
    rpc.mockResolvedValue(OK); await toCard();
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    expect(Object.keys(sent()).sort()).toEqual(['address', 'city_name', 'lat', 'lng', 'name', 'postcode']);
  });

  it('tapping a chip twice clears it', async () => {
    rpc.mockResolvedValue(OK); await toCard();
    const c = screen.getByTestId('venue-add-fact-bar-Yes');
    fireEvent.click(c); fireEvent.click(c);
    expect(c.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    expect(Object.keys(sent())).not.toContain('bar_available');
  });

  it('facts survive an error and reopen from the draft', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'x' } });
    const first = await toCard();
    fireEvent.click(screen.getByTestId('venue-add-fact-floor-Tiles')); fireEvent.click(screen.getByTestId('venue-add-fact-cloakroom-No'));
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await screen.findByTestId('venue-add-error');
    expect(screen.getByTestId('venue-add-fact-floor-Tiles').getAttribute('aria-pressed')).toBe('true');
    first.unmount(); setup();
    expect(screen.getByTestId('venue-add-fact-floor-Tiles').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('venue-add-fact-cloakroom-No').getAttribute('aria-pressed')).toBe('true');
  });

  it('old draft without facts loads with empty facts; bad values are dropped', () => {
    const base = { name: 'A', street: '', city: '', postcode: '', lat: 1, lng: 2 };
    sessionStorage.setItem('venue-add-draft', JSON.stringify({ q: '', place: base }));
    expect(loadDraft()?.place?.facts).toEqual({});
    sessionStorage.setItem('venue-add-draft', JSON.stringify({ q: '', place: { ...base, facts: { floor: 'Marble', cloakroom: 'yes', bar: false, water: 'Free water!' } } }));
    expect(loadDraft()?.place?.facts).toEqual({ bar: false });
    expect(factsPayload(undefined)).toEqual({});
  });

  it('invalid_payload data answer says the details look wrong', async () => {
    rpc.mockResolvedValue({ data: { ok: false, reason: 'invalid_payload' }, error: null }); await toCard();
    fireEvent.click(screen.getByTestId('venue-add-save'));
    expect((await screen.findByTestId('venue-add-error')).textContent).toBe(INVALID_PAYLOAD_COPY);
    expect(INVALID_PAYLOAD_COPY).toBe("Those details don't look right. Check the pin and try again.");
  });

  it('nearby Yes is disabled while a save is in flight', async () => {
    rpc.mockResolvedValueOnce({ data: { ok: false, reason: 'nearby', venues: [{ id: 'n1', name: 'Old', address: null, postcode: null, distance_m: 5 }] }, error: null });
    await toCard(); fireEvent.click(screen.getByTestId('venue-add-save'));
    const yes = await screen.findByTestId('venue-add-use-nearby');
    expect((yes as HTMLButtonElement).disabled).toBe(false);
    const d = deferred(); rpc.mockReturnValueOnce(d.p);
    fireEvent.click(screen.getByTestId('venue-add-confirm-new'));
    expect((screen.getByTestId('venue-add-use-nearby') as HTMLButtonElement).disabled).toBe(true);
    d.res(OK);
  });

  it('r1: an old search that fails after the box changed to a link shows no error', async () => {
    const a = deferred(); invoke.mockReturnValueOnce(a.p);
    setup(); typeBox('some bar');
    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1), { timeout: 2000 });
    typeBox('https://maps.app.goo.gl/new');
    a.res({ data: { ok: false, reason: 'slow_down' }, error: null });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId('venue-add-error')).toBeNull();
  });
});

describe('sheets.tsx mapping into the draft', () => {
  it('onPickNew maps id, name and city into CreateVenue', async () => {
    vi.stubEnv('VITE_ENABLE_VENUE_ADD', 'true');
    const { VenueSheet } = await import('../../p3/new/sheets');
    const { MemoryRouter } = await import('react-router-dom');
    invoke.mockResolvedValue({ data: PIN, error: null });
    rpc.mockResolvedValue({ data: { ok: true, id: 'new1', name: 'N', city_name: 'London' }, error: null });
    const onPick = vi.fn();
    render(<MemoryRouter><QueryClientProvider client={new QueryClient()}><VenueSheet onPick={onPick} onClose={vi.fn()} /></QueryClientProvider></MemoryRouter>);
    fireEvent.click(screen.getByTestId('vf-how-postcode'));
    fireEvent.change(screen.getByTestId('vf-input'), { target: { value: 'E8 3PN' } });
    fireEvent.click(screen.getByTestId('vf-go'));
    fireEvent.click(await screen.findByTestId('vf-none'));
    typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    fireEvent.change(await screen.findByTestId('venue-add-name'), { target: { value: 'N' } });
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await waitFor(() => expect(onPick).toHaveBeenCalledWith({ id: 'new1', name: 'N', place: 'London', cityName: 'London' }));
    vi.unstubAllEnvs();
  });
});

describe('flag', () => {
  it('flag-on copy line exists and the old line is untouched', () => {
    expect(COPY.venueNoneBodyAdd).toBe('Not listed yet? Tap Not listed? Add it. It takes a minute.');
    expect(COPY.venueNoneBody).toMatch(/Skip for now/);
  });
});

describe('W7b facts list', () => {
  const DET = (o: Record<string, unknown> = {}) => ({ ok: true, details: { station: { name: 'London Bridge', distanceM: 700, walkMinutes: 12, lines: ['Jubilee'] }, parking: { name: null, distanceM: 250, fee: 'yes' }, venue: { website: 'x.com/a', phone: '020 1', wheelchair: 'yes' }, ...o } });
  const OK = { data: { ok: true, id: 'x', name: 'N', city_name: 'London' }, error: null };
  const sentP = () => rpc.mock.calls[0][1].p as Record<string, unknown>;
  const detCalls = () => invoke.mock.calls.filter((c) => c[1].body.mode === 'details');
  function route(det: unknown, search?: unknown) {
    invoke.mockImplementation(async (_n: string, o: { body: { mode: string } }) => {
      if (o.body.mode === 'details') return typeof det === 'function' ? (det as () => unknown)() : { data: det, error: null };
      if (o.body.mode === 'search') return { data: search ?? { ok: true, results: [] }, error: null };
      return { data: PIN, error: null };
    });
  }
  async function toCard() {
    setup(); typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    fireEvent.change(await screen.findByTestId('venue-add-name'), { target: { value: 'N' } });
  }
  const save = async () => { fireEvent.click(screen.getByTestId('venue-add-save')); await waitFor(() => expect(rpc).toHaveBeenCalled()); };

  it('details found: rows, prefill, tick and payload', async () => {
    route(DET()); rpc.mockResolvedValue(OK); await toCard();
    expect(screen.getByTestId('venue-add-station').textContent).toBe('Nearest station: Looking\u2026');
    expect(screen.getByTestId('venue-add-parking').textContent).toBe('Parking nearby: Looking\u2026');
    await waitFor(() => expect(screen.getByTestId('venue-add-station').textContent).toContain('London Bridge · 12 min walk'));
    expect(screen.getByTestId('venue-add-parking').textContent).toContain('Paid car park 4 min walk');
    expect((screen.getByTestId('venue-add-website') as HTMLInputElement).value).toBe('x.com/a');
    expect((screen.getByTestId('venue-add-step') as HTMLInputElement).checked).toBe(true);
    expect(screen.getByTestId('venue-add-facts-list').getAttribute('aria-live')).toBe('polite');
    await save();
    expect(sentP()).toMatchObject({
      transport_json: { nearest_stations: [{ station: 'London Bridge', line_names: ['Jubilee'], walking_distance_minutes: 12 }] },
      parking_json: { parking_available: true, nearby_parking_notes: 'Paid car park 4 min walk' },
      website: 'https://x.com/a', phone: '020 1', accessibility: 'Step-free / wheelchair access',
    });
  });

  it.each([['ok:false', { ok: false }], ['network', null]])('details %s (counts as degraded): we add it after save, today payload', async (_n, ans) => {
    route(ans); rpc.mockResolvedValue(OK); await toCard();
    await waitFor(() => expect(screen.getByTestId('venue-add-station').textContent).toContain('We\u2019ll add this after you save'));
    expect(screen.getByTestId('venue-add-parking').textContent).toContain('We\u2019ll add this after you save');
    await save();
    expect(Object.keys(sentP()).sort()).toEqual(['address', 'city_name', 'lat', 'lng', 'name', 'postcode']);
  });

  it('degraded:true with nothing found says we add it after save', async () => {
    route({ ok: true, details: { station: null, parking: null, venue: null, degraded: true } }); rpc.mockResolvedValue(OK); await toCard();
    await waitFor(() => expect(screen.getByTestId('venue-add-station').textContent).toBe('Nearest station: We\u2019ll add this after you save'));
    expect(screen.getByTestId('venue-add-parking').textContent).toBe('Parking nearby: We\u2019ll add this after you save');
  });

  it('a real answer that is not degraded and has nothing says None found nearby', async () => {
    route({ ok: true, details: { station: null, parking: null, venue: null } }); rpc.mockResolvedValue(OK); await toCard();
    await waitFor(() => expect(screen.getByTestId('venue-add-station').textContent).toBe('Nearest station: None found nearby'));
    expect(screen.getByTestId('venue-add-parking').textContent).toBe('Parking nearby: None found nearby');
  });

  it('slow details (> 8 s) give up and Save still works', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      route(() => new Promise(() => {})); rpc.mockResolvedValue(OK); await toCard();
      await act(async () => { await vi.advanceTimersByTimeAsync(9000); });
      expect(screen.getByTestId('venue-add-station').textContent).toContain('We\u2019ll add this after you save');
      await save(); expect(sentP().transport_json).toBeUndefined();
    } finally { vi.useRealTimers(); }
  });

  it.each([['limited'], ['no'], [null]])('wheelchair %s: unticked, no accessibility key', async (w) => {
    route(DET({ venue: { website: null, phone: null, wheelchair: w } })); rpc.mockResolvedValue(OK); await toCard();
    await waitFor(() => expect(screen.getByTestId('venue-add-station').textContent).toContain('London Bridge'));
    expect((screen.getByTestId('venue-add-step') as HTMLInputElement).checked).toBe(false);
    await save(); expect(Object.keys(sentP())).not.toContain('accessibility');
  });

  it('typed website is not overwritten by prefill; untouched prefill is saved', async () => {
    route(DET()); rpc.mockResolvedValue(OK); await toCard();
    fireEvent.change(screen.getByTestId('venue-add-website'), { target: { value: 'mine.org' } });
    fireEvent.click(screen.getByTestId('venue-add-step')); fireEvent.click(screen.getByTestId('venue-add-step'));
    await waitFor(() => expect(screen.getByTestId('venue-add-station').textContent).toContain('London Bridge'));
    expect((screen.getByTestId('venue-add-website') as HTMLInputElement).value).toBe('mine.org');
    expect((screen.getByTestId('venue-add-step') as HTMLInputElement).checked).toBe(false);
    await save(); expect(sentP().website).toBe('https://mine.org'); expect(Object.keys(sentP())).not.toContain('accessibility');
  });

  it('bad website is not sent and says so; long phone is not sent', async () => {
    route(DET({ venue: null })); rpc.mockResolvedValue(OK); await toCard();
    fireEvent.change(screen.getByTestId('venue-add-website'), { target: { value: 'not a site' } });
    expect(screen.getByTestId('venue-add-website-bad').textContent).toMatch(/doesn.t look right/);
    fireEvent.change(screen.getByTestId('venue-add-phone'), { target: { value: '1'.repeat(41) } });
    await save(); expect(Object.keys(sentP())).not.toContain('website'); expect(Object.keys(sentP())).not.toContain('phone');
  });

  it('osm survives the draft and goes to details; stale answer ignored; drag re-fetches', async () => {
    let n = 0; const first = { p: null as unknown as (v: unknown) => void };
    route(() => (++n === 1 ? new Promise((r) => { first.p = r; }) : { data: DET({ station: { name: 'Second', distanceM: 80, walkMinutes: 1, lines: [] } }), error: null }),
      { ok: true, results: [{ name: 'Bar X', street: 'High St', housenumber: '1', postcode: 'E8 1AA', city: 'London', lat: 51, lng: 0, osm: 'N123' }] });
    setup(); typeBox('bar x');
    fireEvent.click(await screen.findByText('Bar X', {}, { timeout: 2000 }));
    await waitFor(() => expect(detCalls().length).toBe(1));
    expect(detCalls()[0][1].body).toMatchObject({ mode: 'details', lat: 51, lng: 0, osm: 'N123', postcode: 'E8 1AA' });
    expect(loadDraft()?.place?.osm).toBe('N123');
    act(() => mapProps.cur!.onMove(51.001, 0.001));
    await waitFor(() => expect(screen.getByTestId('venue-add-station').textContent).toContain('Second'));
    expect(detCalls().length).toBe(2);
    await act(async () => { first.p({ data: DET(), error: null }); });
    expect(screen.getByTestId('venue-add-station').textContent).toContain('Second');
  });

  it('draft keeps website, phone, tick and touched; old drafts load', async () => {
    route(DET({ venue: null })); await toCard();
    fireEvent.change(screen.getByTestId('venue-add-phone'), { target: { value: '07' } });
    fireEvent.click(screen.getByTestId('venue-add-step'));
    expect(loadDraft()?.place?.extras).toEqual({ phone: '07', step: true, touched: ['phone', 'step'] });
    sessionStorage.setItem('venue-add-draft', JSON.stringify({ q: 'a', place: { name: 'A', lat: 1, lng: 2 } }));
    expect(loadDraft()?.place?.extras).toBeUndefined();
  });

  it('postcode mismatch note; busy map (nit 1)', async () => {
    route(DET({ postcodeMismatch: true, postcodeDistanceM: 842.4 })); rpc.mockReturnValue(new Promise(() => {})); await toCard();
    expect((await screen.findByTestId('venue-add-mismatch')).textContent).toBe('The pin is 842 m from the postcode. Drag it if it’s wrong.');
    expect((mapProps.cur as unknown as { busy?: boolean }).busy).toBe(false);
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await waitFor(() => expect((mapProps.cur as unknown as { busy?: boolean }).busy).toBe(true));
  });
});

describe('W7b fix r1', () => {
  const DET2 = (venue: Record<string, unknown>) => ({ ok: true, details: { station: null, parking: null, venue, postcodeMismatch: false } });
  const mk = (det: unknown) => invoke.mockImplementation(async (_n: string, o: { body: { mode: string } }) => (o.body.mode === 'details' ? { data: det, error: null } : { data: PIN, error: null }));
  async function toCard() {
    setup(); typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    fireEvent.change(await screen.findByTestId('venue-add-name'), { target: { value: 'N' } });
  }

  it('website, phone and tick are disabled while saving', async () => {
    mk(DET2({ website: null, phone: null, wheelchair: null })); rpc.mockReturnValue(new Promise(() => {})); await toCard();
    for (const id of ['website', 'phone', 'step']) expect((screen.getByTestId('venue-add-' + id) as HTMLInputElement).disabled).toBe(false);
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await waitFor(() => expect((screen.getByTestId('venue-add-website') as HTMLInputElement).disabled).toBe(true));
    expect((screen.getByTestId('venue-add-phone') as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByTestId('venue-add-step') as HTMLInputElement).disabled).toBe(true);
  });

  it('bad website message only after the organiser touched the field', async () => {
    mk(DET2({ website: 'https://a.com; https://b.com', phone: null, wheelchair: null })); rpc.mockReturnValue(new Promise(() => {})); await toCard();
    await waitFor(() => expect((screen.getByTestId('venue-add-website') as HTMLInputElement).value).toContain('a.com;'));
    expect(screen.queryByTestId('venue-add-website-bad')).toBeNull();
    fireEvent.change(screen.getByTestId('venue-add-website'), { target: { value: 'not a site' } });
    expect(screen.getByTestId('venue-add-website-bad')).toBeTruthy();
  });

  it('editing the postcode re-runs details with the new postcode', async () => {
    mk(DET2({ website: null, phone: null, wheelchair: null })); rpc.mockReturnValue(new Promise(() => {})); await toCard();
    await waitFor(() => expect(invoke.mock.calls.filter((c) => c[1].body.mode === 'details').length).toBe(1));
    fireEvent.change(screen.getByTestId('venue-add-postcode'), { target: { value: 'N1 9GU' } });
    await waitFor(() => expect(invoke.mock.calls.filter((c) => c[1].body.mode === 'details').length).toBe(2));
    expect(invoke.mock.calls.filter((c) => c[1].body.mode === 'details')[1][1].body.postcode).toBe('N1 9GU');
  });
});

describe('needsRecentre (mini-map 1e-6 tolerance)', () => {
  it('a 6-dp drag rounding does not re-centre', () => {
    expect(needsRecentre({ lat: 51.5000004, lng: -0.1234564 }, 51.5, -0.123456)).toBe(false);
    expect(needsRecentre({ lat: 51.5, lng: -0.123456 }, 51.5, -0.123456)).toBe(false);
  });
  it('a new place re-centres', () => {
    expect(needsRecentre({ lat: 51.5, lng: -0.12 }, 51.5000021, -0.12)).toBe(true);
    expect(needsRecentre({ lat: 51.5, lng: -0.12 }, 51.5, -0.1200021)).toBe(true);
  });
});

describe('closing the sheet while the first save is in flight (W7h)', () => {
  const deferred = () => { let res!: (v: unknown) => void; const p = new Promise((r) => { res = r; }); return { p, res }; };
  async function toCard() {
    invoke.mockResolvedValue({ data: PIN, error: null });
    const h = { onPickListed: vi.fn(), onPickNew: vi.fn(), onPickNearby: vi.fn(), onClose: vi.fn() };
    const qc = new QueryClient();
    const spy = vi.spyOn(qc, 'invalidateQueries');
    render(<QueryClientProvider client={qc}><VenueAddSheet {...h} /></QueryClientProvider>);
    typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    fireEvent.change(await screen.findByTestId('venue-add-name'), { target: { value: 'N' } });
    return { h, spy };
  }
  const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

  it('save lands after close: venue not handed back, list refreshed, draft cleared', async () => {
    const { h, spy } = await toCard();
    const d = deferred(); rpc.mockReturnValue(d.p);
    fireEvent.click(screen.getByTestId('venue-add-save'));
    expect(loadDraft()).not.toBeNull();
    fireEvent.click(screen.getByText('Close'));
    expect(h.onClose).toHaveBeenCalledTimes(1);
    d.res({ data: { ok: true, id: 'x', name: 'N', city_name: 'London' }, error: null });
    await flush();
    expect(h.onPickNew).not.toHaveBeenCalled();
    expect(h.onClose).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith({ queryKey: ['organiser-venue-options'] });
    expect(loadDraft()).toBeNull();
  });

  it('nearby answer after close: no nearby card, no error, nothing handed back', async () => {
    const { h } = await toCard();
    const d = deferred(); rpc.mockReturnValue(d.p);
    fireEvent.click(screen.getByTestId('venue-add-save'));
    fireEvent.click(screen.getByText('Close'));
    d.res({ data: { ok: false, reason: 'nearby', venues: [{ id: 'n1', name: 'Old Bar', address: null, postcode: null, distance_m: 12 }] }, error: null });
    await flush();
    expect(screen.queryByTestId('venue-add-nearby')).toBeNull();
    expect(screen.queryByTestId('venue-add-error')).toBeNull();
    expect(h.onPickNew).not.toHaveBeenCalled();
    expect(h.onPickNearby).not.toHaveBeenCalled();
  });

  it('failed save after close: no error shown', async () => {
    await toCard();
    const d = deferred(); rpc.mockReturnValue(d.p);
    fireEvent.click(screen.getByTestId('venue-add-save'));
    fireEvent.click(screen.getByText('Close'));
    d.res({ data: { ok: false, reason: 'rate_limited' }, error: null });
    await flush();
    expect(screen.queryByTestId('venue-add-error')).toBeNull();
  });
});

describe('W7i walk nits', () => {
  const deferred = () => { let res!: (v: unknown) => void; const p = new Promise((r) => { res = r; }); return { p, res }; };
  const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  const OKV = { data: { ok: true, id: 'x', name: 'N', city_name: 'London' }, error: null };
  const mk = (initialQuery?: string) => {
    const h = { onPickListed: vi.fn(), onPickNew: vi.fn(), onPickNearby: vi.fn(), onClose: vi.fn() };
    const qc = new QueryClient();
    const r = render(<QueryClientProvider client={qc}><VenueAddSheet {...h} initialQuery={initialQuery} /></QueryClientProvider>);
    return { h, ...r };
  };
  async function toCardWithPhoto() {
    invoke.mockResolvedValue({ data: PIN, error: null });
    const m = mk();
    typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    fireEvent.change(await screen.findByTestId('venue-add-name'), { target: { value: 'N' } });
    fireEvent.change(screen.getByTestId('venue-add-photo-input'), { target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] } });
    await screen.findByTestId('venue-add-photo-preview');
    return m;
  }

  it('P233: the search-box text starts the add box', () => {
    mk('Ritmo Club'); expect((screen.getByTestId('venue-add-box') as HTMLInputElement).value).toBe('Ritmo Club');
  });
  it('P233: a restored draft wins over the search-box text', () => {
    sessionStorage.setItem('venue-add-draft', JSON.stringify({ q: 'From draft', place: null }));
    const d = loadDraft(); expect(d?.q).toBe('From draft');
    mk('Ritmo Club'); expect((screen.getByTestId('venue-add-box') as HTMLInputElement).value).toBe('From draft');
  });

  it('P230a: closed during save, the chosen photo is still attached, no UI, no handback', async () => {
    const { h } = await toCardWithPhoto();
    const d = deferred(); rpc.mockReturnValue(d.p);
    photoApi.up.mockResolvedValue('https://img/x.jpg'); photoApi.set.mockResolvedValue(true);
    fireEvent.click(screen.getByTestId('venue-add-save'));
    fireEvent.click(screen.getByText('Close'));
    d.res(OKV); await flush(); await flush();
    expect(photoApi.up).toHaveBeenCalledTimes(1);
    expect(photoApi.set).toHaveBeenCalledWith('x', 'https://img/x.jpg');
    expect(h.onPickNew).not.toHaveBeenCalled();
  });
  it('P230a: a photo error after close is swallowed', async () => {
    await toCardWithPhoto();
    const d = deferred(); rpc.mockReturnValue(d.p);
    photoApi.up.mockRejectedValue(new Error('boom'));
    fireEvent.click(screen.getByTestId('venue-add-save'));
    fireEvent.click(screen.getByText('Close'));
    d.res(OKV); await flush(); await flush();
    expect(photoApi.up).toHaveBeenCalledTimes(1);
  });

  it('P230b: the in-flight flag is on during a save and off after, even when it fails', async () => {
    const { venueSaveInFlight } = await import('../venueAdd');
    invoke.mockResolvedValue({ data: PIN, error: null });
    mk(); typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    fireEvent.change(await screen.findByTestId('venue-add-name'), { target: { value: 'N' } });
    const d = deferred(); rpc.mockReturnValue(d.p);
    fireEvent.click(screen.getByTestId('venue-add-save'));
    expect(venueSaveInFlight()).toBe(true);
    d.res(Promise.reject(new Error('net'))); await flush();
    expect(venueSaveInFlight()).toBe(false);
  });

  it('P230d: unmounting mid-save gives no state-update warning and no onPickNew', async () => {
    invoke.mockResolvedValue({ data: PIN, error: null });
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { h, unmount } = mk(); typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    fireEvent.change(await screen.findByTestId('venue-add-name'), { target: { value: 'N' } });
    const d = deferred(); rpc.mockReturnValue(d.p);
    fireEvent.click(screen.getByTestId('venue-add-save'));
    unmount();
    d.res(OKV); await flush();
    expect(h.onPickNew).not.toHaveBeenCalled();
    expect(errSpy.mock.calls.flat().join(' ')).not.toMatch(/state update|not wrapped in act/i);
    errSpy.mockRestore();
  });
});

describe('W7j save and photo time limits (P239)', () => {
  const OKV = { data: { ok: true, id: 'x', name: 'N', city_name: 'London' }, error: null };
  const never = () => new Promise(() => {});
  const mk = () => {
    const h = { onPickListed: vi.fn(), onPickNew: vi.fn(), onPickNearby: vi.fn(), onClose: vi.fn() };
    const r = render(<QueryClientProvider client={new QueryClient()}><VenueAddSheet {...h} /></QueryClientProvider>);
    return { h, ...r };
  };
  async function toCard(photo = false) {
    invoke.mockResolvedValue({ data: PIN, error: null });
    const m = mk(); typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    fireEvent.change(await screen.findByTestId('venue-add-name'), { target: { value: 'My Venue' } });
    if (photo) {
      fireEvent.change(screen.getByTestId('venue-add-photo-input'), { target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] } });
      await screen.findByTestId('venue-add-photo-preview');
    }
    return m;
  }
  const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  afterEach(() => { vi.useRealTimers(); });

  it('a: RPC never answers -> after 20 s the too-long message, typed name kept, flag off', async () => {
    const { venueSaveInFlight } = await import('../venueAdd');
    await toCard();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    rpc.mockReturnValue(never());
    fireEvent.click(screen.getByTestId('venue-add-save'));
    expect(venueSaveInFlight()).toBe(true);
    await tick(19000); expect(venueSaveInFlight()).toBe(true);
    await tick(1500);
    expect(screen.getByTestId('venue-add-error').textContent).toBe('Saving is taking too long. Check your signal and try again.');
    expect((screen.getByTestId('venue-add-name') as HTMLInputElement).value).toBe('My Venue');
    expect(venueSaveInFlight()).toBe(false);
  });

  it('b: create ok, upload never answers -> after 45 s the photo retry card, flag off', async () => {
    const { venueSaveInFlight } = await import('../venueAdd');
    await toCard(true);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    rpc.mockResolvedValue(OKV); photoApi.up.mockReturnValue(never());
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await tick(44000); expect(screen.queryByTestId('venue-add-photo-failed')).toBeNull();
    await tick(1500);
    expect(screen.getByTestId('venue-add-photo-failed')).toBeTruthy();
    expect(venueSaveInFlight()).toBe(false);
  });

  it('c: closed mid-save and the RPC hangs -> after 20 s flag off, no warning, no onPickNew', async () => {
    const { venueSaveInFlight } = await import('../venueAdd');
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { h } = await toCard();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    rpc.mockReturnValue(never());
    fireEvent.click(screen.getByTestId('venue-add-save'));
    fireEvent.click(screen.getByText('Close'));
    expect(venueSaveInFlight()).toBe(true);
    await tick(20500);
    expect(venueSaveInFlight()).toBe(false);
    expect(h.onPickNew).not.toHaveBeenCalled();
    expect(errSpy.mock.calls.flat().join(' ')).not.toMatch(/state update|not wrapped in act/i);
    errSpy.mockRestore();
  });
});

describe('W7j-fix no double create after an uncertain "different place" save', () => {
  const NEARBY = { data: { ok: false, reason: 'nearby', venues: [{ id: 'n1', name: 'Old Bar', address: '2 Rd', postcode: 'E8 2BB', distance_m: 30 }] }, error: null };
  const never = () => new Promise(() => {});
  const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  async function toNearby() {
    invoke.mockResolvedValue({ data: PIN, error: null });
    rpc.mockResolvedValueOnce(NEARBY);
    const h = { onPickListed: vi.fn(), onPickNew: vi.fn(), onPickNearby: vi.fn(), onClose: vi.fn() };
    render(<QueryClientProvider client={new QueryClient()}><VenueAddSheet {...h} /></QueryClientProvider>);
    typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    fireEvent.change(await screen.findByTestId('venue-add-name'), { target: { value: 'New Bar' } });
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await screen.findByTestId('venue-add-nearby');
    return h;
  }
  afterEach(() => { vi.useRealTimers(); });

  it('a: different place times out -> next tap sends NO confirm_new', async () => {
    await toNearby();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    rpc.mockReturnValueOnce(never());
    fireEvent.click(screen.getByTestId('venue-add-confirm-new'));
    expect(rpc.mock.calls[1][1].p.confirm_new).toBe(true);
    await tick(20500);
    expect(screen.getByTestId('venue-add-nearby').textContent).toContain('Is it Old Bar?');
    expect(screen.getByTestId('venue-add-error').textContent).toBe('Saving is taking too long. Check your signal and try again.');
    rpc.mockResolvedValueOnce(NEARBY);
    fireEvent.click(screen.getByTestId('venue-add-confirm-new'));
    expect(rpc).toHaveBeenCalledTimes(3);
    expect(rpc.mock.calls[2][1].p.confirm_new).toBeUndefined();
    expect(rpc.mock.calls[2][1].p.name).toBe('New Bar');
  });

  it('b: different place gets a clear server error -> next tap still sends confirm_new', async () => {
    await toNearby();
    rpc.mockResolvedValueOnce({ data: { ok: false, reason: 'invalid_payload' }, error: null });
    fireEvent.click(screen.getByTestId('venue-add-confirm-new'));
    await waitFor(() => expect(screen.getByTestId('venue-add-error')).toBeTruthy());
    rpc.mockResolvedValueOnce(NEARBY);
    fireEvent.click(screen.getByTestId('venue-add-confirm-new'));
    await waitFor(() => expect(rpc).toHaveBeenCalledTimes(3));
    expect(rpc.mock.calls[2][1].p.confirm_new).toBe(true);
  });

  async function resolvedErrorCase(res: unknown, expectConfirm: boolean) {
    await toNearby();
    rpc.mockResolvedValueOnce(res);
    fireEvent.click(screen.getByTestId('venue-add-confirm-new'));
    await waitFor(() => expect(screen.getByTestId('venue-add-error')).toBeTruthy());
    expect((screen.getByTestId('venue-add-nearby') as HTMLElement).textContent).toContain('Is it Old Bar?');
    rpc.mockResolvedValueOnce(NEARBY);
    fireEvent.click(screen.getByTestId('venue-add-confirm-new'));
    await waitFor(() => expect(rpc).toHaveBeenCalledTimes(3));
    expect(rpc.mock.calls[2][1].p.name).toBe('New Bar');
    if (expectConfirm) expect(rpc.mock.calls[2][1].p.confirm_new).toBe(true);
    else expect(rpc.mock.calls[2][1].p.confirm_new).toBeUndefined();
  }

  it('c: dropped connection (resolved status 0) -> next tap sends NO confirm_new', async () => {
    await resolvedErrorCase({ data: null, error: { message: 'TypeError: Failed to fetch' }, status: 0 }, false);
  });

  it('d: gateway 504 (resolved) -> next tap sends NO confirm_new', async () => {
    await resolvedErrorCase({ data: null, error: { message: 'Gateway Timeout' }, status: 504 }, false);
  });

  it('e: clear 400 (resolved) -> next tap still sends confirm_new', async () => {
    await resolvedErrorCase({ data: null, error: { message: 'bad request' }, status: 400 }, true);
  });

  it('W7j-fix3 b: boundary, 500 is a clear error (confirm_new kept), 502 is uncertain (dropped)', async () => {
    await resolvedErrorCase({ data: null, error: { message: 'Internal' }, status: 500 }, true);
    cleanup(); rpc.mockReset(); sessionStorage.clear();
    await resolvedErrorCase({ data: null, error: { message: 'Bad Gateway' }, status: 502 }, false);
  });

  it('W7j-fix3 a: a 502 gateway page that mentions "limit" shows the plain failed copy, not the 10-venues copy', async () => {
    await toNearby();
    rpc.mockResolvedValueOnce({ data: null, error: { message: '<html>rate limit gateway</html>' }, status: 502 });
    fireEvent.click(screen.getByTestId('venue-add-confirm-new'));
    const e = await screen.findByTestId('venue-add-error');
    expect(e.textContent).toBe(SAVE_FAILED_COPY);
    expect(e.textContent).not.toContain('10 venues');
  });
});

describe('W7j-fix3 photo note and photo retry', () => {
  const NEARBY = { data: { ok: false, reason: 'nearby', venues: [{ id: 'n1', name: 'Old Bar', address: '2 Rd', postcode: 'E8 2BB', distance_m: 30 }] }, error: null };
  const OKV = { data: { ok: true, id: 'x', name: 'N', city_name: 'London' }, error: null };
  const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  async function toCard(photo: boolean) {
    invoke.mockResolvedValue({ data: PIN, error: null });
    const h = { onPickListed: vi.fn(), onPickNew: vi.fn(), onPickNearby: vi.fn(), onClose: vi.fn() };
    render(<QueryClientProvider client={new QueryClient()}><VenueAddSheet {...h} /></QueryClientProvider>);
    typeBox('E8 3PN'); fireEvent.click(screen.getByTestId('venue-add-go'));
    fireEvent.change(await screen.findByTestId('venue-add-name'), { target: { value: 'My Venue' } });
    if (photo) {
      fireEvent.change(screen.getByTestId('venue-add-photo-input'), { target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] } });
      await screen.findByTestId('venue-add-photo-preview');
    }
    return h;
  }
  afterEach(() => { vi.useRealTimers(); });

  it('c: nearby card shows the photo note only when a photo is picked', async () => {
    await toCard(true);
    rpc.mockResolvedValueOnce(NEARBY); fireEvent.click(screen.getByTestId('venue-add-save'));
    expect((await screen.findByTestId('venue-add-nearby-photo-note')).textContent).toBe('Your photo is only added to a new venue.');
    cleanup(); rpc.mockReset(); sessionStorage.clear();
    await toCard(false);
    rpc.mockResolvedValueOnce(NEARBY); fireEvent.click(screen.getByTestId('venue-add-save'));
    await screen.findByTestId('venue-add-nearby');
    expect(screen.queryByTestId('venue-add-nearby-photo-note')).toBeNull();
  });

  it('d: a photo upload that finishes after the timeout is reused by Try again (one upload only)', async () => {
    await toCard(true);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let late!: (u: string) => void;
    rpc.mockResolvedValue(OKV); photoApi.up.mockReturnValue(new Promise<string>((r) => { late = r; })); photoApi.set.mockResolvedValue(true);
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await tick(45500);
    expect(screen.getByTestId('venue-add-photo-failed')).toBeTruthy();
    await act(async () => { late('https://img/late.jpg'); });
    fireEvent.click(screen.getByTestId('venue-add-photo-retry'));
    await tick(100);
    expect(photoApi.up).toHaveBeenCalledTimes(1);
    expect(photoApi.set).toHaveBeenCalledWith('x', 'https://img/late.jpg');
  });

  it('d2: Try again while upload still running', async () => {
    await toCard(true);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let late!: (u: string) => void;
    rpc.mockResolvedValue(OKV); photoApi.up.mockReturnValue(new Promise<string>((r) => { late = r; })); photoApi.set.mockResolvedValue(true);
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await tick(45500);
    expect(screen.getByTestId('venue-add-photo-failed')).toBeTruthy();
    fireEvent.click(screen.getByTestId('venue-add-photo-retry'));
    await tick(10);
    await act(async () => { late('https://img/late.jpg'); });
    await tick(100);
    expect(photoApi.up).toHaveBeenCalledTimes(1);
    expect(photoApi.set).toHaveBeenCalledWith('x', 'https://img/late.jpg');
  });

  it('e: rejected upload clears the in-flight entry', async () => {
    await toCard(true);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    rpc.mockResolvedValue(OKV); photoApi.set.mockResolvedValue(true);
    photoApi.up.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce('https://img/new.jpg');
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await tick(100);
    expect(screen.getByTestId('venue-add-photo-failed')).toBeTruthy();
    fireEvent.click(screen.getByTestId('venue-add-photo-retry'));
    await tick(100);
    expect(photoApi.up).toHaveBeenCalledTimes(2);
    expect(photoApi.set).toHaveBeenCalledWith('x', 'https://img/new.jpg');
  });

  it('f: sheet closed while the photo uploads still gets the late photo', async () => {
    const h = await toCard(true);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    let late!: (u: string) => void;
    rpc.mockResolvedValue(OKV); photoApi.up.mockReturnValue(new Promise<string>((r) => { late = r; })); photoApi.set.mockResolvedValue(true);
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await tick(100);
    fireEvent.click(screen.getByText('Close'));
    expect(h.onClose).toHaveBeenCalled();
    await tick(45500);
    expect(photoApi.set).not.toHaveBeenCalled();
    await act(async () => { late('https://img/late.jpg'); });
    await tick(100);
    expect(photoApi.up).toHaveBeenCalledTimes(1);
    expect(photoApi.set).toHaveBeenCalledTimes(1);
    expect(photoApi.set).toHaveBeenCalledWith('x', 'https://img/late.jpg');
    expect(err).not.toHaveBeenCalled();
    err.mockRestore();
  });
});
