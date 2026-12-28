// @vitest-environment jsdom
// P795: what a pasted link, a lookup and the organiser each put on the add-venue card, and who wins.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const rpc = vi.hoisted(() => vi.fn());
const invoke = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, functions: { invoke } } }));
const map = vi.hoisted(() => ({ move: null as null | ((a: number, b: number) => void) }));
vi.mock('../VenueMiniMap', () => ({ default: (p: { onMove: (a: number, b: number) => void }) => { map.move = p.onMove; return <div />; } }));
vi.mock('../publicVenues', async (orig) => ({ ...(await orig<typeof import('../publicVenues')>()), useVenueOptions: () => ({ data: [], isPending: false, isError: false }) }));

import { VenueAddSheet } from '../VenueAddSheet';
import { cleanWebsite, loadDraft, lookupDetails, lookupLink, placeKey, setName, setPin, type Place } from '../venueAdd';

const LINKED: Place = { name: 'Bar X', street: '1 High St', city: 'London', postcode: 'E8 1AA', lat: 51.5, lng: -0.06 };
const PIN_ONLY: Place = { ...LINKED, street: '', city: '', postcode: '' };
const FROM_POSTCODE: Place = { name: '', street: '', city: 'London', postcode: 'E8 3PN', lat: 51.5, lng: -0.06 };
const det = (o: Record<string, unknown> = {}) => ({ data: { ok: true, details: { station: null, parking: null, venue: null, degraded: false, ...o } }, error: null });
const id = (t: string) => screen.getByTestId(`venue-add-${t}`);
const val = (t: string) => (id(t) as HTMLInputElement).value;
const type = (t: string, v: string) => fireEvent.change(id(t), { target: { value: v } });
const ready = () => waitFor(() => expect((id('save') as HTMLButtonElement).disabled).toBe(false), { timeout: 3000 });
const open = (initialPlace: Place, extra: Partial<Parameters<typeof VenueAddSheet>[0]> = {}) => render(
  <QueryClientProvider client={new QueryClient()}>
    <VenueAddSheet look="match" initialPlace={initialPlace} onPickListed={vi.fn()} onPickNew={vi.fn()} onPickNearby={vi.fn()} onClose={vi.fn()} {...extra} />
  </QueryClientProvider>,
);
const sent = () => rpc.mock.calls[0][1].p as Record<string, unknown>;
const saveIt = async () => { await ready(); fireEvent.click(id('save')); await waitFor(() => expect(rpc).toHaveBeenCalled()); };

beforeEach(() => {
  sessionStorage.clear(); rpc.mockReset(); invoke.mockReset(); map.move = null;
  invoke.mockResolvedValue(det());
  rpc.mockResolvedValue({ data: { ok: true, id: 'x', name: 'N', city_name: 'London' }, error: null });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('what the server sends', () => {
  it('a link keeps the street, postcode and city', async () => {
    invoke.mockResolvedValue({ data: { ok: true, place: LINKED }, error: null });
    expect((await lookupLink('https://maps.app.goo.gl/a')).value).toEqual(LINKED);
  });
  it('an old server sends no new keys: blanks, never undefined', async () => {
    invoke.mockResolvedValue({ data: { ok: true, place: { name: 'Bar X', lat: 51.5, lng: -0.06 } }, error: null });
    expect((await lookupLink('https://maps.app.goo.gl/a')).value).toEqual(PIN_ONLY);
    invoke.mockResolvedValue(det());
    expect((await lookupDetails(LINKED))?.postcodes).toEqual([]);
  });
  it('postcodes near the pin: strings only, ten at most, order kept', async () => {
    const many = Array.from({ length: 12 }, (_, i) => `E8 ${i}AA`);
    invoke.mockResolvedValue(det({ postcodes: [null, 7, '', ...many] }));
    expect((await lookupDetails(LINKED))?.postcodes).toEqual(many.slice(0, 10));
  });
  it('a phone with two numbers keeps the first', async () => {
    invoke.mockResolvedValue(det({ venue: { phone: '+44 20 7946 0000; +44 20 7946 0001' } }));
    expect((await lookupDetails(LINKED))?.phone).toBe('+44 20 7946 0000');
  });
  it.each(['mailto:a@b.com', 'javascript:alert(1)', 'ftp://x.com', 'not a site'])('website %s is not a website', (w) => expect(cleanWebsite(w)).toBeNull());
  it.each([['x.com', 'https://x.com'], ['http://x.com', 'http://x.com'], ['x.com:8080/a', 'https://x.com:8080/a']])('website %s is kept', (w, out) => expect(cleanWebsite(w)).toBe(out));
});

describe('the card', () => {
  it('one row per detail; an old server leaves the blank ones marked, and save still works', async () => {
    open(PIN_ONLY); await ready();
    for (const r of ['street', 'city', 'postcode', 'website', 'phone']) expect(id(`row-${r}`).textContent).toContain('Not found');
    await saveIt(); expect(sent()).toMatchObject({ name: 'Bar X', address: '', postcode: '' });
  });
  it('P801: a source that could not be checked says so and offers Try again, never not found', async () => {
    invoke.mockResolvedValue(det({ degraded: true }));
    open(PIN_ONLY); await ready();
    expect(id('row-street').textContent).toContain('Not checked');
    expect(document.body.textContent).not.toMatch(/not found/i);
    expect(id('check-failed').textContent).toMatch(/Could not check/);
    expect(id('check-again').textContent).toBe('Try again');
  });
  it('lookup down: rows say not checked, Try again asks again, save still works', async () => {
    invoke.mockResolvedValue({ data: null, error: { message: 'down' } });
    open(PIN_ONLY); await ready();
    expect(id('row-street').textContent).toContain('Not checked');
    expect(id('check-failed').textContent).toMatch(/Could not check/);
    const n = invoke.mock.calls.length;
    fireEvent.click(id('check-again'));
    await waitFor(() => expect(invoke.mock.calls.length).toBe(n + 1), { timeout: 3000 });
    await saveIt();
  });
  it('a tap on save while checking sends nothing; a slow lookup gives up and save opens', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    invoke.mockReturnValue(new Promise(() => {}));
    open(PIN_ONLY);
    expect(id('save').textContent).toBe('Checking\u2026');
    fireEvent.click(id('save')); expect(rpc).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(9000); });
    expect((id('save') as HTMLButtonElement).disabled).toBe(false);
    await act(async () => { fireEvent.click(id('save')); });
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it('set-up flow: street, city and postcode only', async () => {
    open(PIN_ONLY, { hold: { nearby: async () => [] } }); await ready();
    expect(screen.queryByTestId('venue-add-row-website')).toBeNull();
    expect(screen.queryByTestId('venue-add-row-phone')).toBeNull();
    expect(id('row-postcode')).toBeTruthy();
  });
  it('a bad website says so in the panel, on the form row and on the card row; it is not saved', async () => {
    const first = open(LINKED); await ready();
    fireEvent.click(id('row-website')); type('website', 'not a site');
    expect(id('website-bad').textContent).toMatch(/doesn.t look right/);
    fireEvent.click(id('panel-done'));
    expect(id('website-bad').textContent).toBe('That website doesn\u2019t look right');
    fireEvent.click(id('details'));
    expect(id('tile-web').textContent).toContain('That website doesn\u2019t look right');
    first.unmount(); open(LINKED);
    expect(id('website-bad')).toBeTruthy();
    await saveIt(); expect(Object.keys(sent())).not.toContain('website');
  });
});

describe('the postcode route', () => {
  it('stays on the form while a name is typed', async () => {
    open(FROM_POSTCODE);
    for (const n of ['T', 'Th', 'The Hall']) { type('name', n); expect(screen.queryByText('Is this it?')).toBeNull(); expect(val('name')).toBe(n); }
    await saveIt(); expect(sent()).toMatchObject({ name: 'The Hall', postcode: 'E8 3PN' });
  });
  it('a postcode typed after the pin was picked is checked against the pin and saved as typed', async () => {
    invoke.mockImplementation(async (_n: string, o: { body: { postcode?: string } }) => det(o.body.postcode === 'N1 9GU' ? { postcodeMismatch: true, postcodeDistanceM: 900 } : {}));
    open(PIN_ONLY); await ready();
    fireEvent.click(id('row-postcode')); type('postcode', 'N1 9GU');
    expect((await screen.findByTestId('venue-add-mismatch', {}, { timeout: 3000 })).textContent).toContain('900 m');
    await saveIt(); expect(sent().postcode).toBe('N1 9GU');
  });
  it('postcodes near the pin are offered, and only a tap fills one', async () => {
    invoke.mockResolvedValue(det({ postcodes: ['E8 1AA', 'E8 1AB'] }));
    open(PIN_ONLY); await ready();
    fireEvent.click(id('details')); expect(val('postcode')).toBe('');
    fireEvent.click(screen.getByText('E8 1AB')); expect(val('postcode')).toBe('E8 1AB');
  });
});

describe('who wins', () => {
  const FILLED: Place = { ...LINKED, city: 'Typed City', osmFilled: ['street'] };
  it('a changed name drops what the old match filled, never what was typed or linked', () => {
    expect(setName(FILLED, 'Other')).toEqual({ ...LINKED, name: 'Other', street: '', city: 'Typed City' });
    expect(setName(FILLED, 'Bar X ')).toEqual({ ...FILLED, name: 'Bar X ' });
    expect(setName(LINKED, 'Other').street).toBe('1 High St');
  });
  it('on screen: the old street goes with the old name', async () => {
    invoke.mockImplementation(async (_n: string, o: { body: { name?: string } }) => det(o.body.name === 'Bar X' ? { venue: { street: '9 Old Rd' } } : {}));
    open(PIN_ONLY); await ready();
    expect(id('row-street').textContent).toContain('9 Old Rd');
    fireEvent.click(id('details')); type('name', 'Other');
    expect(val('street')).toBe('');
    await saveIt(); expect(sent().address).toBe('');
  });
  it('a pin drag keeps a name-search address, drops filled values and the old place id', () => {
    const p = setPin({ ...LINKED, osm: 'N1' }, 51.501, -0.061);
    expect(p).toMatchObject({ street: '1 High St', city: 'London', postcode: 'E8 1AA', lat: 51.501, lng: -0.061 });
    expect(p.osm).toBeUndefined(); expect(placeKey(p)).toBe('N1');
    expect(setPin(FILLED, 1, 2)).toMatchObject({ street: '', city: 'Typed City' });
  });
  it.each([['osm id', { ...LINKED, osm: 'N1' }], ['pin', LINKED]])('typed details survive close and reopen after two pin drags (%s)', async (_n, p) => {
    const first = open(p); await waitFor(() => expect(map.move).toBeTruthy());
    act(() => map.move!(51.501, -0.061)); act(() => map.move!(51.502, -0.062));
    fireEvent.click(id('details')); type('street', 'Typed Rd'); fireEvent.click(id('tile-web')); type('phone', '0123');
    first.unmount(); open(p);
    expect(id('row-street').textContent).toContain('Typed Rd'); expect(id('row-phone').textContent).toContain('0123');
    expect(loadDraft()?.place).toMatchObject({ lat: 51.502, lng: -0.062 });
  });
  it('another place never gets this draft', () => {
    const first = open(LINKED); fireEvent.click(id('details')); type('street', 'Typed Rd');
    first.unmount(); open({ ...LINKED, name: 'Bar Y', lat: 52 });
    expect(id('row-street').textContent).not.toContain('Typed Rd');
  });
  it('a typed phone and website are never overwritten, also when cleared', async () => {
    invoke.mockResolvedValue(det({ venue: { website: 'found.com', phone: '999' } }));
    open(LINKED); await ready();
    fireEvent.click(id('row-website')); expect(val('website')).toBe('found.com');
    type('website', 'mine.org'); type('phone', '');
    fireEvent.click(id('panel-done')); act(() => map.move!(51.6, -0.07)); await ready();
    expect(id('row-website').textContent).toContain('mine.org'); expect(id('row-phone').textContent).not.toContain('999');
    await saveIt(); expect(sent().website).toBe('https://mine.org'); expect(Object.keys(sent())).not.toContain('phone');
  });
  it('a cleared postcode or street stays clear, also after a reload', async () => {
    invoke.mockResolvedValue(det({ venue: { street: '9 Found Rd', postcode: 'N1 1AA' } }));
    const first = open(LINKED); await ready();
    fireEvent.click(id('details')); type('postcode', ''); type('street', ''); await ready();
    expect(val('postcode')).toBe(''); expect(val('street')).toBe('');
    first.unmount(); open(LINKED); await ready();
    expect(id('row-postcode').textContent).toContain('Not found');
    await saveIt(); expect(sent()).toMatchObject({ postcode: '', address: '' });
  });
  it('closing the photo or dancers panel does not jump back to an address box', async () => {
    open(LINKED); await ready(); fireEvent.click(id('row-street')); expect(document.activeElement).toBe(id('street'));
    for (const t of ['tile-photo', 'tile-dancers']) { fireEvent.click(id(t)); fireEvent.click(id('panel-done')); expect(document.activeElement).not.toBe(id('street')); }
  });
  it('filled values and their Check marks come back after a reload', async () => {
    invoke.mockResolvedValue(det({ venue: { street: '9 Found Rd' } }));
    const first = open(PIN_ONLY); await ready(); first.unmount();
    invoke.mockReturnValue(new Promise(() => {}));
    open(PIN_ONLY);
    expect(id('row-street').textContent).toBe('Street9 Found RdCheck\u203a');
  });
});
