import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(), functions: { invoke } } }));
import { lookupSearch } from '../venueAdd';

type P = Record<string, unknown>;
const feat = (lng: number, lat: number, properties: P) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lng, lat] }, properties });
const DRAYTON = {
  features: [
    feat(-0.18, 51.48, { name: 'Drayton Court', street: 'Drayton Gardens', postcode: 'SW10 9QX', city: 'London', countrycode: 'GB', osm_type: 'W', osm_id: 1 }),
    feat(-0.5, 51.3, { name: 'Drayton Court', street: 'Lavender Park Road', postcode: 'KT14 6NB', city: 'Woking', countrycode: 'GB', osm_type: 'W', osm_id: 2 }),
    feat(-0.31, 51.51, { name: 'The Drayton Court', housenumber: '2', street: 'The Avenue', postcode: 'W13 8PH', city: 'London', countrycode: 'GB', osm_type: 'W', osm_id: 123 }),
  ],
};
const SALSA = {
  features: [
    feat(-4.6, 4.6, { name: 'Bar Salsa', street: 'Carrera 107', housenumber: '60', postcode: '111141', city: 'Bogota', countrycode: 'CO', osm_type: 'N', osm_id: 9 }),
    feat(-0.12, 51.51, { name: 'Bar Salsa', postcode: 'WC2R 2PH', city: 'London', countrycode: 'GB', osm_type: 'N', osm_id: 5 }),
    feat(4.35, 50.85, { name: 'Cartagena Salsa Bar', postcode: '1000', city: 'Brussels', countrycode: 'BE', osm_type: 'R', osm_id: 7 }),
    feat(-3.19, 55.95, { name: 'Bar Salsa', housenumber: '3', street: 'Cowgatehead', postcode: 'EH1 1JY', city: 'Edinburgh', countrycode: 'GB' }),
  ],
};
const ok = (body: unknown, status = 200) => Promise.resolve({ status, json: () => Promise.resolve(body) } as Response);

describe('lookupSearch with VITE_ENABLE_VENUE_SEARCH_BROWSER on', () => {
  const f = vi.fn();
  beforeEach(() => { vi.stubEnv('VITE_ENABLE_VENUE_SEARCH_BROWSER', 'true'); vi.stubGlobal('fetch', f); f.mockReset(); invoke.mockReset(); });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); });

  it('calls Photon with a London bias and never the edge function', async () => {
    f.mockReturnValue(ok({ features: [] }));
    await lookupSearch('Drayton Court');
    const url = new URL(String(f.mock.calls[0][0]));
    expect(url.origin + url.pathname).toBe('https://photon.komoot.io/api/');
    expect(Object.fromEntries(url.searchParams)).toEqual({ q: 'Drayton Court', limit: '5', lang: 'en', lat: '51.5074', lon: '-0.1278' });
    expect(invoke).not.toHaveBeenCalled();
  });

  it('maps fields, joins housenumber + street, keeps osm', async () => {
    f.mockReturnValue(ok(DRAYTON));
    const r = await lookupSearch('Drayton Court');
    expect(r.ok).toBe(true);
    expect(r.value[2]).toMatchObject({ name: 'The Drayton Court', street: '2 The Avenue', postcode: 'W13 8PH', city: 'London', lat: 51.51, lng: -0.31, osm: 'W123' });
  });

  it.each([['X', 5], ['W', 'abc'], ['W', 1234567890123456], [undefined, 5]])('drops a bad osm ref (%s, %s)', async (t, id) => {
    f.mockReturnValue(ok({ features: [feat(0, 51, { name: 'A', osm_type: t, osm_id: id })] }));
    const r = await lookupSearch('a1');
    expect(r.value[0]).not.toHaveProperty('osm');
  });

  it('drops features without numeric coordinates', async () => {
    f.mockReturnValue(ok({ features: [{ geometry: { coordinates: ['x', 1] }, properties: { name: 'A' } }, { properties: { name: 'B' } }, feat(0, 51, { name: 'C' })] }));
    expect((await lookupSearch('abc')).value.map((v) => v.name)).toEqual(['C']);
  });

  it('puts UK first, keeping Photon order otherwise', async () => {
    f.mockReturnValue(ok(SALSA));
    const r = await lookupSearch('Bar Salsa');
    expect(r.value.map((v) => v.city)).toEqual(['London', 'Edinburgh', 'Bogota', 'Brussels']);
  });

  it('empty features is ok with no rows', async () => {
    f.mockReturnValue(ok({ features: [] }));
    expect(await lookupSearch('zzzz')).toEqual({ ok: true, value: [], reason: '' });
  });

  const DOWN = { ok: false, value: [], reason: 'lookup_unavailable' };
  it('non-200 is unavailable', async () => { f.mockReturnValue(ok(DRAYTON, 403)); expect(await lookupSearch('ab')).toEqual(DOWN); });
  it('network error is unavailable', async () => { f.mockRejectedValue(new TypeError('failed')); expect(await lookupSearch('ab')).toEqual(DOWN); });
  it('bad JSON is unavailable', async () => { f.mockReturnValue(Promise.resolve({ status: 200, json: () => Promise.reject(new SyntaxError('x')) })); expect(await lookupSearch('ab')).toEqual(DOWN); });
  it('times out after 6 s', async () => {
    vi.useFakeTimers();
    f.mockImplementation((_u: string, init: RequestInit) => new Promise((_res, rej) => init.signal?.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError')))));
    const p = lookupSearch('ab');
    await vi.advanceTimersByTimeAsync(5900);
    let done = false; void p.then(() => { done = true; });
    await Promise.resolve(); expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    expect(await p).toEqual(DOWN);
  });
});

describe('lookupSearch with the flag off', () => {
  beforeEach(() => { vi.unstubAllEnvs(); invoke.mockReset(); });
  it('still calls the edge function and never fetches', async () => {
    const f = vi.fn(); vi.stubGlobal('fetch', f);
    invoke.mockResolvedValue({ data: { ok: true, results: [{ name: 'X', lat: 1, lng: 2 }] }, error: null });
    const r = await lookupSearch('Xx');
    expect(invoke).toHaveBeenCalledWith('venue-lookup', { body: { mode: 'search', q: 'Xx' } });
    expect(f).not.toHaveBeenCalled();
    expect(r.value).toHaveLength(1);
    vi.unstubAllGlobals();
  });
});
