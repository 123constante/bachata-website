// @vitest-environment jsdom
// The Where sheet with the event page look: "Find it by", then the one-box finder and its cards (VenueFlow), on the venue-lookup answer.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ on: true, rpc: vi.fn(), invoke: vi.fn(), session: vi.fn(), row: vi.fn(), wider: vi.fn(), upload: vi.fn(), move: null as null | ((a: number, b: number) => void) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc: (fn: string, args: unknown) => (fn === 'venue_own_v1' ? h.row() : h.rpc(fn, args)), functions: { invoke: h.invoke }, auth: { getSession: h.session },
} }));
vi.mock('@/lib/featureFlags', () => ({ flags: { get organiserMatchEventPage() { return h.on; }, organiserLookNight: false } }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ isLoading: false, data: [{ id: 'v1', name: 'Copper Room', neighbourhood: null, city_name: 'London', address: null, postcode: null }] }), venueOptionsQueryKey: ['v'] }));
vi.mock('../../../shared/VenueMiniMap', () => ({ default: (p: { onMove: (a: number, b: number) => void }) => { h.move = p.onMove; return <div data-testid="map" />; } }));
vi.mock('../../../shared/venueAdd', async (orig) => ({ ...((await orig()) as object), lookupSearch: h.wider }));
vi.mock('../../../shared/venuePhotoApi', () => ({ uploadVenuePhoto: h.upload, setVenuePhoto: vi.fn() }));
vi.mock('../../../shared/flyerModel', async (orig) => ({ ...((await orig()) as object), checkFlyerFile: () => null, checkFlyerBytes: async () => null, reencodeFlyer: async () => ({ blob: new Blob(['x']), ext: 'jpg', mime: 'image/jpeg' }) }));
import { VenueFind } from '../VenueFind';

const f = (value: unknown, state = value ? 'found' : 'not_found') => ({ value: value || null, source: 'overture', state });
const place = (o: Record<string, unknown> = {}, more: object = {}) => ({
  kind: 'place', venue_id: null, place_ref: 'ov:1', match: 'strong', photo_url: null,
  facts: { name: f('Sample Dance Rooms'), street: f('14 Example Road'), postcode: f('E1 1AA'), city: f('London'), website: f('https://sample.example', 'check'), phone: f(''), pin: f({ lat: 51.5, lng: -0.1 }),
    station: f({ name: 'Bank', modes: ['tube'], lines: ['Central'], walkMinutes: 5 }), parking: f({ name: 'NCP', distanceM: 222, fee: 'yes' }), wheelchair: f('limited', 'check'), ...o }, ...more,
});
const ours = { ...place({ name: f('Copper Room Two') }), kind: 'ours', venue_id: 'v2', place_ref: null };
const found = (...candidates: unknown[]) => ({ data: { ok: true, candidates, candidates_state: candidates.length ? 'found' : 'not_found' }, error: null });
const around = (o: object = {}) => ({ data: { ok: true, details: { facts: { station: f({ name: 'Aldgate', modes: ['tube'], lines: ['Circle'], walkMinutes: 2 }), parking: f(''), wheelchair: f('') }, postcode_options: f(['E1 2BB', 'E1 2BC']), ...o } }, error: null });
let find: unknown; let details: unknown;
const OK = { data: { ok: true, id: 'n1', version: 1, name: 'Sample Dance Rooms', city_name: 'London' }, error: null, status: 200 };
const DOWN = { data: null, error: { message: 'fetch failed' }, status: 0 };
const say = (data: object) => ({ data, error: null, status: 200 });
const refuse = (message: string) => ({ data: null, error: { message }, status: 400 });

const onSave = vi.fn(); const onClose = vi.fn();
const open = (current: string | null = null) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 1 } } })}><VenueFind current={current} mode="night" dateWords="Fri" onSave={onSave} onClose={onClose} /></QueryClientProvider>);
const id = (t: string) => screen.getByTestId(t);
const tap = (t: string) => fireEvent.click(id(t));
const box = (v: string) => fireEvent.change(id('vf-input'), { target: { value: v } });
const run = async (q = 'sample', way = 'name') => { open(); tap(`vf-how-${way}`); box(q); tap('vf-go'); await waitFor(() => expect(h.invoke).toHaveBeenCalled()); };
const card = () => screen.findByTestId('venue-facts-card');
const row = (k: string) => id(`venue-fact-row-${k}`).textContent;
const type = (k: string, v: string) => { tap(`venue-fact-row-${k}`); fireEvent.change(document.getElementById(`vf-fact-${k}`)!, { target: { value: v } }); fireEvent.click(screen.getByText('Done')); };
const saveBtn = () => id('venue-add-save') as HTMLButtonElement;
const save = async () => { await waitFor(() => expect(saveBtn().disabled).toBe(false)); const n = h.rpc.mock.calls.length; tap('venue-add-save'); await waitFor(() => expect(h.rpc.mock.calls.length).toBe(n + 1)); };
const sent = (n = 0) => h.rpc.mock.calls[n][1].p;
beforeEach(() => {
  vi.stubEnv('VITE_ENABLE_VENUE_ADD', 'true'); sessionStorage.clear(); h.on = true; h.move = null; find = found(place()); details = around();
  [h.rpc, h.invoke, h.session, h.row, h.wider, h.upload, onSave, onClose].forEach((m) => m.mockReset());
  h.invoke.mockImplementation(async (_n: string, { body }: { body: { mode: string } }) => (body.mode === 'details' ? details : find));
  h.rpc.mockResolvedValue(OK); h.session.mockResolvedValue({ data: { session: null } }); h.wider.mockResolvedValue({ ok: true, value: [], reason: '' });
  URL.createObjectURL = () => 'blob:x'; URL.revokeObjectURL = () => {};
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('finding', () => {
  it('one strong place opens on Is this it? with its facts; nothing is saved or picked without a tap', async () => {
    await run(); await card();
    expect(h.invoke.mock.calls[0]).toEqual(['venue-lookup', { body: { mode: 'find', q: 'sample' } }]);
    expect(screen.getByText('Is this it?')).toBeTruthy();
    for (const [k, v] of [['street', '14 Example Road'], ['city', 'London'], ['postcode', 'E1 1AA'], ['station', 'BankUnderground, 5 min walk'], ['parking', 'NCP, about 4 min walk, paid'], ['wheelchair', 'Some stepsCheck'], ['website', 'sample.exampleCheck'], ['phone', 'Not found']]) expect(row(k)).toContain(v);
    expect(document.body.textContent).toContain('Powered by TfL Open Data');
    expect(h.rpc).not.toHaveBeenCalled(); expect(onSave).not.toHaveBeenCalled();
  });
  it('one of ours is always a list, even alone; a tap uses it and saves nothing over it', async () => {
    find = found(ours); await run();
    await screen.findByText('Which one?');
    expect(document.body.textContent).toContain('Overture Maps Foundation');
    tap('vf-row');
    await waitFor(() => expect(onSave).toHaveBeenCalledWith('v2', { city_name: 'London', name: 'Copper Room Two' }));
    expect(h.rpc).not.toHaveBeenCalled();
  });
  it('None of these goes to Type it in, with the words that were typed', async () => {
    find = found(ours, place({}, { match: 'maybe' })); await run('my hall');
    await screen.findByText('Which one?'); tap('vf-none');
    expect(screen.getByText('Type it in')).toBeTruthy(); expect(row('name')).toContain('my hall');
  });
  it.each([
    ['no answer', { data: null, error: { message: 'x' } }, 'Could not check'],
    ['the server could not look', { data: { ok: true, candidates: [], candidates_state: 'could_not_check' }, error: null }, 'Could not check'],
    ['lookup_unavailable', { data: { ok: false, reason: 'lookup_unavailable' }, error: null }, 'Could not check'],
    ['slow_down', { data: { ok: false, reason: 'slow_down' }, error: null }, 'Too many lookups. Wait a minute and try again.'],
    ['slow_down with an error status', { data: null, error: { context: { json: async () => ({ ok: false, reason: 'slow_down' }) } } }, 'Too many lookups. Wait a minute and try again.'],
    ['no such postcode', { data: { ok: false, reason: 'postcode_not_found' }, error: null }, "We can't find that postcode. Check it, or paste a Google Maps link."],
  ])('%s: plain words, typed text kept, Try again, and it can be typed in', async (_n, answer, words) => {
    find = answer; await run('sample');
    expect((await screen.findByTestId('vf-error')).textContent).toBe(words);
    expect(document.body.textContent).not.toMatch(/nothing found/i);
    expect((id('vf-input') as HTMLInputElement).value).toBe('sample');
    expect(id('vf-go').textContent).toBe('Try again');
    find = found(place()); tap('vf-go'); await card();
  });
  it('looked and found nothing: says so; Search wider asks the phone search, and its row asks for the facts around the pin', async () => {
    find = found(); await run('salon');
    expect((await screen.findByTestId('vf-error')).textContent).toContain('Nothing found');
    h.wider.mockResolvedValue({ ok: true, value: [{ name: 'Salon Luna', street: '7 Example Road', city: 'Leeds', postcode: '', lat: 53.8, lng: -1.5 }], reason: '' });
    tap('vf-wider'); fireEvent.click(await screen.findByTestId('vf-row')); await card();
    await waitFor(() => expect(row('station')).toContain('Aldgate'));
    expect(row('postcode')).toContain('Not found');
    tap('venue-fact-row-postcode'); fireEvent.click(screen.getByText('E1 2BB')); fireEvent.click(screen.getByText('Done'));
    await save(); expect(sent().facts).toMatchObject({ name: 'Salon Luna', postcode: 'E1 2BB' }); expect(sent().sources).toMatchObject({ name: 'dataset', postcode: 'hand' });
  });
  it('an older answer never replaces a newer one', async () => {
    let late!: (v: unknown) => void; find = new Promise((r) => { late = r; });
    await run('old'); box('new'); await act(async () => { late(found(place())); });
    expect(screen.queryByText('Is this it?')).toBeNull(); expect((id('vf-input') as HTMLInputElement).value).toBe('new');
  });
  it('an empty box asks to type first', () => { open(); tap('vf-how-name'); tap('vf-go'); expect(id('vf-type-first').textContent).toBe('Type it first.'); expect(h.invoke).not.toHaveBeenCalled(); });
  it('without the look, the old finder is unchanged', () => { h.on = false; open(); tap('vf-how-name'); expect(screen.getByText('Venue name')).toBeTruthy(); expect(screen.queryByText('Find the venue')).toBeNull(); });
});

describe('Paste link', () => {
  const paste = (readText: () => Promise<string>) => { vi.stubGlobal('navigator', { ...navigator, clipboard: { readText } }); open(); tap('vf-how-link'); tap('vf-go'); };
  it('one tap reads the link and opens Is this it? with what the link said', async () => {
    const { facts } = place(); find = { data: { ok: true, candidates: [], candidates_state: 'not_found', from_link: facts }, error: null };
    paste(async () => ' https://maps.app.goo.gl/a '); await card();
    expect(h.invoke.mock.calls[0][1].body.q).toBe('https://maps.app.goo.gl/a');
    expect(screen.getByText('Is this it?')).toBeTruthy(); expect(row('street')).toContain('14 Example Road');
  });
  it('the browser says no: asks for the link in the box, looks nothing up', async () => {
    paste(async () => { throw new Error('denied'); });
    expect((await screen.findByTestId('vf-type-first')).textContent).toBe('Paste the link in the box first.'); expect(h.invoke).not.toHaveBeenCalled();
  });
  it('closed while the browser was asking: nothing is looked up', async () => {
    let give!: (v: string) => void; paste(() => new Promise((r) => { give = r; }));
    cleanup(); give('https://maps.app.goo.gl/a'); await new Promise((r) => setTimeout(r, 20)); expect(h.invoke).not.toHaveBeenCalled();
  });
});

describe('P801 on the card', () => {
  it('one fact nobody could check: Could not check and Try again, that row is not "Not found"', async () => {
    find = found(place({ parking: f('', 'could_not_check') })); await run(); await card();
    expect(row('parking')).toContain('Not checked'); expect(row('phone')).toContain('Not found');
    expect(screen.getByText('Could not check')).toBeTruthy();
    details = around({ facts: { parking: f({ name: 'Q-Park', distanceM: 100 }) } }); fireEvent.click(screen.getByText('Try again'));
    await waitFor(() => expect(row('parking')).toContain('Q-Park')); expect(screen.queryByText('Could not check')).toBeNull();
  });
  it('the pin moves: old facts go, what the person typed stays, save waits for the answer', async () => {
    await run(); await card(); type('parking', 'Behind the hall');
    details = { data: null, error: { message: 'x' } };
    await waitFor(() => expect(h.move).toBeTruthy()); act(() => h.move!(51.6, -0.2));
    expect(saveBtn().disabled).toBe(true);
    await waitFor(() => expect(row('station')).toContain('Not checked'));
    expect(row('parking')).toContain('Behind the hall');
    await save(); expect(sent().facts).toMatchObject({ lat: 51.6, lng: -0.2 }); expect(sent().facts.transport_json).toBeUndefined(); expect(sent().sources).toMatchObject({ pin: 'hand', parking_json: 'hand' });
  });
});

describe('saving a new venue', () => {
  it('sends each fact with where it came from, once, and hands the venue back', async () => {
    let done!: (v: unknown) => void; h.rpc.mockReturnValue(new Promise((r) => { done = r; }));
    await run(); await card(); type('phone', '020 7946 0123'); await save();
    expect(h.rpc.mock.calls[0][0]).toBe('venue_save_v3');
    expect(sent()).toEqual({ request_id: expect.any(String), facts: {
      name: 'Sample Dance Rooms', address: '14 Example Road', postcode: 'E1 1AA', city_name: 'London', website: 'https://sample.example', phone: '020 7946 0123', wheelchair: 'limited', lat: 51.5, lng: -0.1, place_ref: 'ov:1',
      parking_json: { parking_available: true, nearby_parking_notes: 'NCP, about 4 min walk, paid' }, transport_json: { nearest_stations: [{ station: 'Bank', line_names: ['Central'], walking_distance_minutes: 5, mode: 'metro' }] },
    }, sources: { name: 'dataset', address: 'dataset', postcode: 'dataset', city_name: 'dataset', website: 'dataset', phone: 'hand', wheelchair: 'dataset', parking_json: 'dataset', transport_json: 'dataset', pin: 'dataset', place_ref: 'dataset' } });
    expect(saveBtn().disabled).toBe(true); expect((id('venue-fact-row-street') as HTMLButtonElement).disabled).toBe(true);
    tap('venue-add-save'); expect(h.rpc).toHaveBeenCalledTimes(1);
    await act(async () => { done(OK); });
    expect(onSave).toHaveBeenCalledWith('n1', { city_name: 'London', name: 'Sample Dance Rooms' }); expect(Object.keys(sessionStorage)).toEqual([]);
  });
  it('lost signal: typed facts and the request id stay for the retry; what changed since then goes up as an edit', async () => {
    h.rpc.mockResolvedValueOnce(DOWN); await run(); await card(); type('phone', '1'); await save();
    expect((await screen.findByTestId('venue-add-error')).textContent).toMatch(/What you typed is kept/);
    type('phone', '2');
    h.rpc.mockResolvedValueOnce(say({ ...OK.data, version: 4, repeated: true })); await save();
    expect(sent(1).request_id).toBe(sent(0).request_id);
    await waitFor(() => expect(h.rpc).toHaveBeenCalledTimes(3));
    expect(sent(2)).toMatchObject({ venue_id: 'n1', version: 4, facts: { phone: '2' } }); expect(Object.keys(sent(2).facts)).toEqual(['phone']); expect(sent(2).request_id).not.toBe(sent(0).request_id);
  });
  it('after a try that may have landed, another place gets its own request id', async () => {
    h.rpc.mockResolvedValueOnce(DOWN); await run(); await card(); await save(); await screen.findByTestId('venue-add-error');
    tap('venue-add-restart'); tap('vf-how-name'); box('other'); tap('vf-go'); await card(); await save();
    expect(sent(1).request_id).not.toBe(sent(0).request_id);
  });
  it.each([
    ['10 a day', refuse('rate_limited'), "You've added 10 venues today. Try again tomorrow."],
    ['bad input', refuse('invalid_payload: phone is too long'), 'phone is too long'],
    ['no organiser seat', refuse('permission_denied: only an organiser can add a venue'), 'Only organisers can add a venue.'],
    ['an answer we do not know', say({ ok: false, reason: 'new_reason' }), 'Couldn\u2019t save. Check your signal and try again. What you typed is kept.'],
  ])('%s: plain words, typing kept', async (_n, answer, words) => {
    h.rpc.mockResolvedValue(answer); await run(); await card(); type('street', '9 New Road'); await save();
    expect((await screen.findByTestId('venue-add-error')).textContent).toBe(words); expect(row('street')).toContain('9 New Road'); expect(onSave).not.toHaveBeenCalled();
  });
  it.each(['yes', 'no'])('already there: Is it X? %s', async (say_) => {
    h.rpc.mockResolvedValueOnce(say({ ok: false, reason: 'nearby', venues: [{ id: 'near', name: 'The Vaults', address: 'Soho', distance_m: 40, city_name: 'London' }] }));
    await run(); await card(); await save(); await screen.findByText('Is it The Vaults?');
    if (say_ === 'yes') { tap('venue-add-use-nearby'); await waitFor(() => expect(onSave).toHaveBeenCalledWith('near', { city_name: 'London', name: 'The Vaults' })); expect(h.rpc).toHaveBeenCalledTimes(1); return; }
    tap('venue-add-confirm-new'); await waitFor(() => expect(onSave).toHaveBeenCalledWith('n1', expect.anything()));
    expect(sent(1)).toMatchObject({ different_place: true, request_id: sent(0).request_id });
  });
  it('typed in without a pin: finds the spot and shows it; only the next tap saves', async () => {
    find = found(); await run('Salon Luna'); await screen.findByTestId('vf-error'); tap('vf-type'); type('city', 'Valencia');
    tap('venue-add-save'); expect((await screen.findByTestId('venue-add-error')).textContent).toMatch(/can.t find that address/);
    h.wider.mockResolvedValue({ ok: false, value: [], reason: 'lookup_unavailable' }); tap('venue-add-save');
    await waitFor(() => expect(id('venue-add-error').textContent).toMatch(/Could not check where this is/)); expect(row('city')).toContain('Valencia');
    h.wider.mockResolvedValue({ ok: true, value: [{ name: '', street: '', city: '', postcode: '', lat: 39.4, lng: -0.3 }], reason: '' }); await waitFor(() => expect(saveBtn().disabled).toBe(false)); tap('venue-add-save');
    await screen.findByTestId('venue-pin-note');
    // The town list is read to find the country; nothing is saved yet.
    expect(h.rpc.mock.calls.filter(([fn]) => fn !== 'search_towns_v1')).toEqual([]); h.rpc.mockClear();
    await save(); expect(sent().facts).toMatchObject({ name: 'Salon Luna', city_name: 'Valencia', lat: 39.4, lng: -0.3 });
  });
  it('typed a station name only: the lookup never adds its own type and minutes to it', async () => {
    find = found(place({ station: f('') })); await run(); await card(); type('station', 'My Stop');
    await waitFor(() => expect(h.move).toBeTruthy()); act(() => h.move!(51.6, -0.2)); await save();
    expect(sent().facts.transport_json).toEqual({ nearest_stations: [{ station: 'My Stop', line_names: [] }] });
  });
  it('typing in after a wrong postcode: a corrected postcode is placed again, never saved at the old spot', async () => {
    find = { data: { ok: true, candidates: [], candidates_state: 'not_found', place: { postcode: 'E1 1AA', city: 'London', lat: 51.5, lng: -0.1 } }, error: null };
    await run('E1 1AA', 'postcode'); await screen.findByTestId('vf-error'); tap('vf-type'); type('name', 'Hall'); type('street', '1 Road'); expect(id('map')).toBeTruthy();
    type('postcode', 'N1 9GU'); expect(screen.queryByTestId('map')).toBeNull();
    find = { data: { ok: true, place: { postcode: 'N1 9GU', lat: 51.53, lng: -0.12 } }, error: null };
    await waitFor(() => expect(saveBtn().disabled).toBe(false)); tap('venue-add-save'); await screen.findByTestId('venue-pin-note'); expect(h.rpc).not.toHaveBeenCalled();
    await save(); expect(sent().facts).toMatchObject({ postcode: 'N1 9GU', lat: 51.53, lng: -0.12 });
  });
  it('photo: saved with the venue\u2019s version; when it fails the venue is not made twice', async () => {
    await run(); await card(); tap('venue-fact-row-photo');
    await act(async () => { fireEvent.change(id('venue-fact-photo-input'), { target: { files: [new File(['x'], 'a.jpg')] } }); }); fireEvent.click(screen.getByText('Done'));
    h.upload.mockRejectedValueOnce(new Error('no')); await save(); await screen.findByTestId('venue-add-photo-failed'); expect(onSave).not.toHaveBeenCalled();
    h.upload.mockResolvedValue('https://x/p.jpg'); tap('venue-add-photo-retry'); await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(h.rpc).toHaveBeenCalledTimes(2); expect(sent(1)).toMatchObject({ venue_id: 'n1', version: 1, facts: { photo_url: ['https://x/p.jpg'] } });
  });
  it('photo: the answer was lost; the retry carries the same request id', async () => {
    await run(); await card(); tap('venue-fact-row-photo');
    await act(async () => { fireEvent.change(id('venue-fact-photo-input'), { target: { files: [new File(['x'], 'a.jpg')] } }); }); fireEvent.click(screen.getByText('Done'));
    h.upload.mockResolvedValue('https://x/p.jpg'); h.rpc.mockResolvedValueOnce(OK).mockResolvedValueOnce(DOWN); tap('venue-add-save'); await screen.findByTestId('venue-add-photo-failed');
    tap('venue-add-photo-retry'); await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1)); expect(sent(2).request_id).toBe(sent(1).request_id); expect(h.upload).toHaveBeenCalledTimes(1);
  });
});

describe('reload and Back', () => {
  it('typed facts come back on the same event, and never on another one', async () => {
    window.history.pushState({}, '', '/event-a'); await run(); await card(); type('phone', '020'); cleanup();
    window.history.pushState({}, '', '/event-b'); open(); tap('vf-how-name'); expect(screen.queryByTestId('venue-facts-card')).toBeNull(); cleanup();
    window.history.pushState({}, '', '/event-a'); open(); tap('vf-how-name'); expect(row('phone')).toContain('020');
    tap('venue-add-restart'); expect(screen.getByText('Find it by')).toBeTruthy(); expect(Object.keys(sessionStorage).filter((k) => k.includes('/event-a'))).toEqual([]);
  });
  it('a broken or old draft is ignored', () => { sessionStorage.setItem(`venue-flow:new:${window.location.pathname}`, '{"card":{"facts":{}},"requestId":"r"}'); open(); tap('vf-how-name'); expect(id('vf-input')).toBeTruthy(); });
});

describe('Fix venue details', () => {
  const RAW = { id: 'v1', user_id: 'me', version: 3, name: 'Copper Room', address: '1 High St', postcode: 'E1 1AA', lat: 51.5, lng: -0.1, website: null, phone: '1', wheelchair: 'unknown', parking_json: { nearby_parking_notes: 'Street' }, photo_url: ['https://x/a.jpg', 'https://x/b.jpg'],
    transport_json: { notes: 'Exit 2', nearest_stations: [{ station: 'Bank', line_names: ['Central'], mode: 'metro', walking_distance_minutes: 4 }, { station: 'Monument', line_names: ['Circle'], walking_distance_minutes: 6 }] } };
  const me = (o: object = {}, uid: string | null = 'me') => { h.session.mockResolvedValue({ data: { session: uid ? { user: { id: uid } } : null } }); h.row.mockResolvedValue({ data: { ...RAW, ...o }, error: null }); };
  const fix = async () => { open('v1'); fireEvent.click(await screen.findByTestId('vf-fix')); await card(); };
  it.each([['another organiser', 'other'], ['signed out', null]])('%s sees no button', async (_n, uid) => {
    me({}, uid); open('v1'); await waitFor(() => expect(h.session).toHaveBeenCalled()); await new Promise((r) => setTimeout(r, 20)); expect(screen.queryByTestId('vf-fix')).toBeNull();
  });
  it('an untouched venue sends nothing', async () => { me(); await fix(); tap('venue-add-save'); await screen.findByText('Find it by'); expect(h.rpc).not.toHaveBeenCalled(); });
  it('sends only what changed, with the version; a cleared fact is cleared; the other stations stay', async () => {
    me(); await fix(); expect(row('parking')).toContain('Street'); type('phone', ''); type('station', 'Aldgate'); await save();
    expect(sent()).toMatchObject({ venue_id: 'v1', version: 3, facts: { phone: '', transport_json: { notes: 'Exit 2', nearest_stations: [{ station: 'Aldgate', walking_distance_minutes: 4 }, RAW.transport_json.nearest_stations[1]] } }, sources: { phone: 'hand', transport_json: 'hand' } });
    expect(Object.keys(sent().facts).sort()).toEqual(['phone', 'transport_json']); await screen.findByText('Find it by');
  });
  it('changed since you opened: Reload keeps what was typed and takes the rest', async () => {
    me(); await fix(); type('phone', '2'); h.rpc.mockResolvedValueOnce(say({ ok: false, reason: 'stale', version: 4 })); await save();
    await screen.findByText('Changed since you opened. Reload; what you typed is kept.'); expect(saveBtn().disabled).toBe(true);
    me({ version: 4, address: '2 Low St', phone: '9' }); tap('venue-fix-reload'); await waitFor(() => expect(row('street')).toContain('2 Low St')); expect(row('phone')).toContain('2');
    await save(); expect(sent(1)).toMatchObject({ version: 4, facts: { phone: '2' } }); expect(Object.keys(sent(1).facts)).toEqual(['phone']);
  });
  it('another organiser uses it: name, address and pin lock and go back, the rest is kept', async () => {
    me(); await fix(); type('street', '9 Other St'); type('phone', '2'); h.rpc.mockResolvedValueOnce(say({ ok: false, reason: 'shared_venue', facts: ['address'] })); await save();
    await screen.findByText(/Another organiser uses this venue too/); expect(row('street')).toContain('1 High St'); expect((id('venue-fact-row-street') as HTMLButtonElement).disabled).toBe(true);
    await save(); expect(sent(1).facts).toEqual({ phone: '2' });
  });
  it.each([
    ['not_yours', say({ ok: false, reason: 'not_yours' }), 'Only the person who added this venue can change it.'], ['not_found', say({ ok: false, reason: 'not_found' }), 'This venue is no longer on Bachata Calendar.'],
    ['city_not_found', say({ ok: false, reason: 'city_not_found' }), 'We don\u2019t know that city. Check the spelling.'], ['too many', refuse('rate_limited'), 'Too many changes in a short time. Try again later. What you typed is kept.'],
  ])('%s: plain words, typing kept, also after closing', async (_n, answer, words) => {
    me(); await fix(); type('phone', '2'); h.rpc.mockResolvedValueOnce(answer); await save();
    expect((await screen.findByTestId('venue-add-error')).textContent).toBe(words); expect(row('phone')).toContain('2'); cleanup();
    await fix(); expect(row('phone')).toContain('2');
  });
  it('a lost answer, then the old value put back: the old value goes up, nothing is wiped', async () => {
    me(); await fix(); type('phone', '2'); type('street', '9 New'); h.rpc.mockResolvedValueOnce(DOWN); await save(); await screen.findByTestId('venue-add-error');
    type('phone', '1'); type('street', '1 High St'); h.rpc.mockResolvedValueOnce(say({ ...OK.data, id: 'v1', version: 4, repeated: true })); await save();
    await waitFor(() => expect(h.rpc).toHaveBeenCalledTimes(3)); expect(sent(2)).toMatchObject({ venue_id: 'v1', version: 4, facts: { phone: '1', address: '1 High St' } });
  });
  it('a new photo replaces the first one and keeps the others', async () => {
    me(); await fix(); tap('venue-fact-row-photo'); tap('venue-fact-photo');
    await act(async () => { fireEvent.change(id('venue-fact-photo-input'), { target: { files: [new File(['x'], 'a.jpg')] } }); }); fireEvent.click(screen.getByText('Done'));
    h.upload.mockResolvedValue('https://x/new.jpg'); await save(); expect(sent().facts).toEqual({ photo_url: ['https://x/new.jpg', 'https://x/b.jpg'] });
  });
});
