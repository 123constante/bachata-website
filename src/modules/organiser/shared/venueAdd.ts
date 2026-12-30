import { supabase } from '@/integrations/supabase/client';
import { VENUE_ADD_ENABLED, formatVenueAddress } from '@/lib/formatVenueAddress';
import type { Town } from './towns';

export const venueAddEnabled = VENUE_ADD_ENABLED;

export type InputKind = 'link' | 'postcode' | 'search' | 'short';
const POSTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;

/** What did the organiser type into the one box? */
export function classifyVenueInput(raw: string): InputKind {
  const t = raw.trim();
  if (/^https?:/i.test(t) || /maps\.app\.goo\.gl/i.test(t) || /google\.[a-z.]+\/maps/i.test(t)) return 'link';
  if (POSTCODE_RE.test(t)) return 'postcode';
  return t.length >= 2 ? 'search' : 'short';
}

/** The four quick facts. A key that is absent = not chosen = not sent. */
export type Floor = 'Wood' | 'Sprung' | 'Tile' | 'Concrete';
export const FLOORS: readonly Floor[] = ['Wood', 'Sprung', 'Tile', 'Concrete'];
/** Chip label: the saved value is "Tile" (dancer label maps key on lower-case `tile`) but the chip reads "Tiles". */
export const floorLabel = (f: Floor): string => (f === 'Tile' ? 'Tiles' : f);
export const WATER_FREE = 'Free water';
export const WATER_NONE = 'No free water';
export interface Facts { floor?: Floor; cloakroom?: boolean; bar?: boolean; water?: typeof WATER_FREE | typeof WATER_NONE }
/** Typed facts (website, phone, wheelchair tick). `touched` = the organiser edited it, so a map prefill must not overwrite it. */
export interface Extras { website?: string; phone?: string; step?: boolean; touched?: ('website' | 'phone' | 'step')[] }
export interface Place { name: string; street: string; city: string; postcode: string; lat: number | null; lng: number | null; facts?: Facts; osm?: string; extras?: Extras; osmFilled?: AddressKey[]; /** Address boxes the organiser typed in or cleared: a lookup never fills these. */ edited?: AddressKey[]; /** Which place this was before the pin moved (see placeKey). */ start?: string; /** ISO country code, when the lookup named it (`countryPicked`: a picked town did, so another town replaces it). */ country?: string; countryPicked?: boolean; /** The listed town picked for `city`: sent in its place. */ cityKey?: string }
/** Address fields OpenStreetMap may fill when the link gave nothing. A typed or linked value is never overwritten. */
export type AddressKey = 'street' | 'postcode' | 'city';
const ADDRESS_KEYS: readonly AddressKey[] = ['street', 'postcode', 'city'];
export function fillFromDetails(p: Place, d: Details | null): Place {
  const keys = ADDRESS_KEYS.filter((k) => !p[k].trim() && d?.[k] && !p.edited?.includes(k));
  if (!d || !keys.length) return p;
  const next: Place = { ...p, osmFilled: [...new Set([...(p.osmFilled ?? []), ...keys])] };
  keys.forEach((k) => { next[k] = d[k]; });
  return next;
}
/** The organiser typed in (or cleared) an address box. */
export const editAddress = (p: Place, patch: Partial<Pick<Place, AddressKey>>): Place => {
  const keys = ADDRESS_KEYS.filter((k) => k in patch);
  const next: Place = { ...p, ...patch, osmFilled: p.osmFilled?.filter((k) => !keys.includes(k)), edited: [...new Set([...(p.edited ?? []), ...keys])] };
  if (keys.includes('city')) { delete next.cityKey; if (next.countryPicked) { delete next.country; delete next.countryPicked; } }
  return next;
};
/** A listed town picked for the City box. */
export const pickTown = (p: Place, t: Town): Place => { const next = editAddress(p, { city: t.name }); return { ...next, cityKey: t.id, ...(next.country || !t.code ? {} : { country: t.code, countryPicked: true }) }; };
/** Which place the organiser picked: its OpenStreetMap id, else its pin. Stays the same after a pin drag, so the draft is found again. */
export const placeKey = (p: Place): string => p.start ?? p.osm ?? `${p.lat},${p.lng}`;
/** Values the lookup filled belong to the old pin or name. Typed, linked and picked values stay. */
const dropFilled = (p: Place): Place => {
  const next: Place = { ...p };
  p.osmFilled?.forEach((k) => { next[k] = ''; });
  delete next.osmFilled;
  return next;
};
/** Move the pin; rounded to 6 decimals. The old place id goes too. */
export const setPin = (p: Place, lat: number, lng: number): Place => {
  const next: Place = { ...dropFilled(p), start: placeKey(p), lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
  delete next.osm;
  return next;
};
/** Rename. A different name is a different match, so what the old match filled goes. */
export const setName = (p: Place, name: string): Place => ({ ...(name.trim() === p.name.trim() ? p : dropFilled(p)), name });
const EMPTY_PLACE: Place = { name: '', street: '', city: '', postcode: '', lat: null, lng: null };

/** Keep only values inside the allowed sets; anything else is dropped. */
function cleanFacts(raw: unknown): Facts {
  const f = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out: Facts = {};
  // Old drafts saved the chip label "Tiles"; it loads as "Tile".
  const fl = f.floor === 'Tiles' ? 'Tile' : f.floor;
  if (FLOORS.includes(fl as Floor)) out.floor = fl as Floor;
  if (typeof f.cloakroom === 'boolean') out.cloakroom = f.cloakroom;
  if (typeof f.bar === 'boolean') out.bar = f.bar;
  if (f.water === WATER_FREE || f.water === WATER_NONE) out.water = f.water;
  return out;
}

/** Payload keys for the chosen facts only (never null). */
export function factsPayload(f: Facts | undefined): Record<string, unknown> {
  const c = cleanFacts(f); const o: Record<string, unknown> = {};
  if (c.floor !== undefined) o.floor_type = c.floor;
  if (c.cloakroom !== undefined) o.cloakroom_available = c.cloakroom;
  if (c.bar !== undefined) o.bar_available = c.bar;
  if (c.water !== undefined) o.water_situation = c.water;
  return o;
}
export interface MapResult { name: string; street: string; postcode: string; city: string; lat: number; lng: number; osm?: string; country?: string }
export interface NearbyVenue { id: string; name: string; address: string | null; postcode: string | null; city_name: string | null; country?: string; distance_m: number }
export interface PickedVenue { id: string; name: string; city_name: string | null; /** Saved, but no listed town is near its pin: not public until it has one. */ town_needed?: boolean }

// Not a discriminated union: this project's tsconfig is not strict, so `ok` would not narrow.
export interface LookupResult<T> { ok: boolean; value: T; reason: string }

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

async function invokeLookup(body: Record<string, unknown>): Promise<Record<string, unknown> | null> {
  try {
    const { data, error } = await supabase.functions.invoke('venue-lookup', { body });
    if (error || !data || typeof data !== 'object') return null;
    return data as Record<string, unknown>;
  } catch { return null; }
}

const venueSearchBrowserEnabled = (): boolean => import.meta.env.VITE_ENABLE_VENUE_SEARCH_BROWSER === 'true';

const PHOTON_URL = 'https://photon.komoot.io/api/?';
const PHOTON_TIMEOUT_MS = 6000;
const OSM_REF_RE = /^[NWR][0-9]{1,15}$/;
/** Photon osm_type is N/W/R; keep the reference only when it is well formed (details mode sends it back). */
const osmRef = (type: unknown, id: unknown): string | undefined => {
  const ref = `${str(type)}${typeof id === 'number' || typeof id === 'string' ? String(id) : ''}`;
  return OSM_REF_RE.test(ref) ? ref : undefined;
};

/** The country code a map answer carries, whatever it is called there. */
const countryOf = (r: Record<string, unknown>): { country?: string } => {
  const c = [r.country_code, r.countrycode, r.country].map((v) => str(v).toUpperCase()).find((v) => /^[A-Z]{2}$/.test(v));
  return c ? { country: c } : {};
};
/** A search outside the UK: the town is added to the words, and its country's places come first. */
export interface SearchAbroad { city: string; code?: string }

/** Name search straight from the phone: Photon blocks Supabase edge IPs but allows browsers (CORS *). */
async function lookupSearchBrowser(q: string, abroad?: SearchAbroad): Promise<LookupResult<MapResult[]>> {
  const unavailable: LookupResult<MapResult[]> = { ok: false, value: [], reason: 'lookup_unavailable' };
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), PHOTON_TIMEOUT_MS);
  try {
    const res = await fetch(PHOTON_URL + new URLSearchParams({ q, limit: '5', lang: 'en', ...(abroad ? {} : { lat: '51.5074', lon: '-0.1278' }) }), { signal: ctl.signal });
    if (res.status !== 200) return unavailable;
    const json = (await res.json()) as unknown;
    const feats = isObj(json) && Array.isArray(json.features) ? (json.features as unknown[]) : [];
    const rows = feats.flatMap((f) => {
      if (!isObj(f)) return [];
      const pr = isObj(f.properties) ? f.properties : {};
      const co = isObj(f.geometry) && Array.isArray(f.geometry.coordinates) ? (f.geometry.coordinates as unknown[]) : [];
      const lat = num(co[1]); const lng = num(co[0]);
      if (lat === null || lng === null) return [];
      const osm = osmRef(pr.osm_type, pr.osm_id);
      const r: MapResult = { name: str(pr.name), street: [str(pr.housenumber), str(pr.street)].filter(Boolean).join(' '), postcode: str(pr.postcode), city: str(pr.city), lat, lng, ...(osm ? { osm } : {}), ...countryOf(pr) };
      return [{ r, first: pr.countrycode === (abroad ? abroad.code : 'GB') }];
    });
    // Stable: the UK (or the country searched in) first, Photon order kept otherwise.
    const value = [...rows.filter((x) => x.first), ...rows.filter((x) => !x.first)].map((x) => x.r);
    return { ok: true, value, reason: '' };
  } catch { return unavailable; } finally { clearTimeout(timer); }
}

export async function lookupSearch(words: string, abroad?: SearchAbroad): Promise<LookupResult<MapResult[]>> {
  const q = abroad?.city && !words.toLowerCase().includes(abroad.city.toLowerCase()) ? `${words}, ${abroad.city}` : words;
  if (venueSearchBrowserEnabled()) return lookupSearchBrowser(q, abroad);
  const d = await invokeLookup({ mode: 'search', q });
  if (!d) return { ok: false, value: [], reason: 'lookup_unavailable' };
  if (d.ok !== true) return { ok: false, value: [], reason: str(d.reason) || 'lookup_unavailable' };
  const rows = Array.isArray(d.results) ? (d.results as Record<string, unknown>[]) : [];
  const value = rows.flatMap((r) => {
    const lat = num(r.lat); const lng = num(r.lng);
    return lat === null || lng === null ? [] : [{ name: str(r.name), street: [str(r.housenumber), str(r.street)].filter(Boolean).join(' '), postcode: str(r.postcode), city: str(r.city), lat, lng, ...(str(r.osm) ? { osm: str(r.osm) } : {}), ...countryOf(r) }];
  });
  return { ok: true, value, reason: '' };
}

async function lookupPlace(body: Record<string, unknown>): Promise<LookupResult<Place>> {
  const d = await invokeLookup(body);
  if (!d) return { ok: false, value: EMPTY_PLACE, reason: 'lookup_unavailable' };
  const p = d.place as Record<string, unknown> | undefined;
  if (d.ok !== true || !p) return { ok: false, value: EMPTY_PLACE, reason: str(d.reason) || 'lookup_unavailable' };
  const lat = num(p.lat); const lng = num(p.lng);
  if (lat === null || lng === null) return { ok: false, value: EMPTY_PLACE, reason: 'no_pin_in_link' };
  return { ok: true, value: { name: str(p.name), street: str(p.street), city: str(p.city), postcode: str(p.postcode), lat, lng, ...countryOf(p) }, reason: '' };
}
export const lookupLink = (url: string) => lookupPlace({ mode: 'link', url });
export const lookupPostcode = (postcode: string) => lookupPlace({ mode: 'postcode', postcode });

// ---- details: station, parking, website, phone, wheelchair for the pin (never blocks anything) ----
interface Station { name: string; walkMinutes: number; lines: string[] }
export interface Details { station: Station | null; parking: string | null; website: string; phone: string; wheelchair: boolean; postcodeDistanceM: number | null; postcodeMismatch: boolean; degraded: boolean; street: string; postcode: string; city: string; postcodes: string[] }
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';

/** The answer never throws; null = no usable answer (counts as degraded: rows say "We\u2019ll add this after you save"). */
export async function lookupDetails(p: Place): Promise<Details | null> {
  if (p.lat === null || p.lng === null) return null;
  const body: Record<string, unknown> = { mode: 'details', lat: p.lat, lng: p.lng };
  if (p.name.trim()) body.name = p.name.trim();
  if (p.postcode.trim()) body.postcode = p.postcode.trim();
  if (p.osm) body.osm = p.osm;
  const slow = new Promise<null>((r) => setTimeout(() => r(null), 8000));
  const d = await Promise.race([invokeLookup(body), slow]);
  if (!d || d.ok !== true || !isObj(d.details)) return null;
  const x = d.details; const st = isObj(x.station) ? x.station : null; const pk = isObj(x.parking) ? x.parking : null; const v = isObj(x.venue) ? x.venue : null;
  const stName = st ? str(st.name).trim() : ''; const walk = st ? num(st.walkMinutes) : null;
  const dist = pk ? num(pk.distanceM) : null;
  let parking: string | null = null;
  if (pk && dist !== null) parking = `${pk.fee === 'yes' ? 'Paid ' : ''}${str(pk.name).trim() || (pk.fee === 'yes' ? 'car park' : 'Car park')} ${Math.max(1, Math.round(dist * 1.3 / 80))} min walk`;
  return {
    station: stName && walk !== null ? { name: stName, walkMinutes: walk, lines: Array.isArray(st?.lines) ? (st.lines as unknown[]).filter((l): l is string => typeof l === 'string' && !!l) : [] } : null,
    parking, website: v ? str(v.website) : '', phone: v ? str(v.phone).split(';')[0].trim() : '', wheelchair: v?.wheelchair === 'yes',
    postcodeDistanceM: num(x.postcodeDistanceM), postcodeMismatch: x.postcodeMismatch === true, degraded: x.degraded === true,
    street: v ? str(v.street) : '', postcode: v ? str(v.postcode) : '', city: v ? str(v.city) : '',
    postcodes: Array.isArray(x.postcodes) ? (x.postcodes as unknown[]).filter((c): c is string => typeof c === 'string' && !!c).slice(0, 10) : [],
  };
}

/** Website: trim, add https:// when no scheme; null when it still does not look like a link. '' = nothing typed. */
export function cleanWebsite(raw: string): string | null {
  const t = raw.trim();
  if (!t) return '';
  // "mailto:x" or "javascript:x" is not a website ("x.com:8080" is).
  if (/^[a-z][a-z0-9+.-]*:(?!\/\/|\d)/i.test(t)) return null;
  const u = /^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : `https://${t}`;
  return /^https?:\/\/\S+$/.test(u) && u.length <= 300 ? u : null;
}
const cleanPhone = (raw: string): string => { const t = raw.trim(); return t.length <= 40 ? t : ''; };
const WHEELCHAIR_TEXT = 'Step-free / wheelchair access';

/** Facts keys to send: only what has a value. Auto rows are the answer `d`; typed values win over prefill. */
function detailsPayload(p: Place, d: Details | null): Record<string, unknown> {
  const o: Record<string, unknown> = {}; const e = p.extras ?? {}; const t = e.touched ?? [];
  if (d?.station) o.transport_json = { nearest_stations: [{ station: d.station.name, line_names: d.station.lines, walking_distance_minutes: d.station.walkMinutes }] };
  if (d?.parking) o.parking_json = { parking_available: true, nearby_parking_notes: d.parking };
  const web = cleanWebsite(t.includes('website') ? e.website ?? '' : e.website ?? d?.website ?? '');
  if (web) o.website = web;
  const ph = cleanPhone(t.includes('phone') ? e.phone ?? '' : e.phone ?? d?.phone ?? '');
  if (ph) o.phone = ph;
  if (t.includes('step') ? e.step === true : e.step ?? d?.wheelchair) o.accessibility = WHEELCHAIR_TEXT;
  return o;
}

export type CreateResult =
  | { kind: 'ok'; venue: PickedVenue }
  | { kind: 'nearby'; venues: NearbyVenue[] }
  | { kind: 'error'; message: string; uncertain?: true };

// organiser_create_venue_v1 is not in the generated Database type yet; one narrow cast, delete it when the types land.
type UntypedRpc = { rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null; status?: number }> };

export const SAVE_TIMEOUT_MS = 20000;
export const PHOTO_TIMEOUT_MS = 45000;
const SAVE_TIMEOUT_COPY = 'Saving is taking too long. Check your signal and try again.';

/** Rejects with Error('timeout') after ms; the timer is cleared when p settles. */
export function withTimeout<T>(p: PromiseLike<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    Promise.resolve(p).then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

export async function createVenue(p: Place, confirmNew = false, det: Details | null = null): Promise<CreateResult> {
  const args: Record<string, unknown> = {
    name: p.name.trim(), lat: p.lat, lng: p.lng, address: p.street.trim(), postcode: p.postcode.trim(), city_name: p.cityKey || p.city.trim(),
    ...factsPayload(p.facts), ...detailsPayload(p, det),
  };
  if (confirmNew) args.confirm_new = true;
  let res;
  try { res = await withTimeout((supabase as unknown as UntypedRpc).rpc('organiser_create_venue_v1', { p: args }), SAVE_TIMEOUT_MS); } catch (e) { return { kind: 'error', message: e instanceof Error && e.message === 'timeout' ? SAVE_TIMEOUT_COPY : saveErrorCopy(''), uncertain: true }; }
  if (res.error) {
    // status 0/undefined = dropped connection, >=502 = gateway: the server may have committed, so the next tap must not re-create.
    const uncertain = res.status === undefined || res.status === 0 || res.status >= 502;
    // An uncertain body is a gateway page or a socket error, not our server's words: never read it for "limit".
    return uncertain ? { kind: 'error', message: saveErrorCopy(''), uncertain: true } : { kind: 'error', message: saveErrorCopy(res.error.message) };
  }
  const d = res.data as Record<string, unknown> | null;
  if (d?.ok === true) return { kind: 'ok', venue: { id: str(d.id), name: str(d.name), city_name: str(d.city_name) || null, ...(d.town_needed === true ? { town_needed: true } : {}) } };
  if (d?.ok === false && d.reason === 'nearby' && Array.isArray(d.venues)) {
    return { kind: 'nearby', venues: (d.venues as Record<string, unknown>[]).map((v) => ({ id: str(v.id), name: str(v.name), address: str(v.address) || null, postcode: str(v.postcode) || null, city_name: str(v.city_name) || null, distance_m: num(v.distance_m) ?? 0 })) };
  }
  if (d?.ok === false && d.reason === 'invalid_payload') return { kind: 'error', message: INVALID_PAYLOAD_COPY };
  return { kind: 'error', message: saveErrorCopy('') };
}

export const INVALID_PAYLOAD_COPY = "Those details don't look right. Check the pin and try again.";
export const SAVE_FAILED_COPY = "Couldn't save. Check your signal and try again.";
export const LOOKUP_FAILED_COPY = 'The map search is not answering. Use postcode instead.';

/** A LOOKUP reason (venue-lookup edge function) to plain words. */
export function lookupErrorCopy(reason: string): string {
  const m = reason.trim();
  if (m === 'slow_down') return 'Too many lookups. Wait a minute and try again.';
  if (m === 'bad_link' || m === 'no_pin_in_link') return 'That link has no map pin. Open the venue in Google Maps, tap Share, copy the link.';
  if (m === 'postcode_not_found') return "We can't find that postcode. Check it, or paste a Google Maps link.";
  return LOOKUP_FAILED_COPY;
}

/** A SAVE failure (RPC error message, or '' for a network throw / odd answer) to plain words. */
export function saveErrorCopy(message: string): string {
  const m = message.trim();
  if (/^permission_denied/.test(m)) return 'Only organisers can add a venue.';
  const inv = /^invalid_payload:\s*(.+)$/s.exec(m);
  if (inv) return inv[1].trim();
  if (/rate.?limit|too many|10 per day|limit/i.test(m)) return "You've added 10 venues today. Try again tomorrow.";
  return SAVE_FAILED_COPY;
}

export const addProblem = (p: Place): string | null =>
  !p.name.trim() ? 'Add the venue name to save.' : p.lat === null || p.lng === null ? 'This venue has no map pin yet. Pick a result, paste a link or use a postcode.' : null;

export const nearbyAddress = (v: { address: string | null; postcode: string | null }): string => formatVenueAddress({ address: v.address, postcode: v.postcode }) ?? '';

// ---- draft: typed input survives any error until saved ----
const DRAFT_KEY = 'venue-add-draft';
export interface AddDraft { q: string; place: Place | null }
export function saveDraft(d: AddDraft): void { try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch { /* storage blocked: draft is best-effort */ } }
export function clearDraft(): void { try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ } }
export function loadDraft(): AddDraft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<AddDraft>;
    const pl = d.place;
    return { q: str(d.q), place: pl ? { name: str(pl.name), street: str(pl.street), city: str(pl.city), postcode: str(pl.postcode), lat: num(pl.lat), lng: num(pl.lng), facts: cleanFacts((pl as Partial<Place>).facts), ...(str(pl.osm) ? { osm: str(pl.osm) } : {}), ...(str(pl.start) ? { start: str(pl.start) } : {}), ...(str(pl.country) ? { country: str(pl.country), ...((pl as Partial<Place>).countryPicked === true ? { countryPicked: true } : {}) } : {}), ...(str(pl.cityKey) ? { cityKey: str(pl.cityKey) } : {}), ...cleanExtras((pl as Partial<Place>).extras), ...cleanKeys('osmFilled', (pl as Partial<Place>).osmFilled), ...cleanKeys('edited', (pl as Partial<Place>).edited) } : null };
  } catch { return null; }
}

const cleanKeys = (name: 'osmFilled' | 'edited', raw: unknown): Partial<Place> => {
  const keys = Array.isArray(raw) ? ADDRESS_KEYS.filter((k) => raw.includes(k)) : [];
  return keys.length ? { [name]: keys } : {};
};

function cleanExtras(raw: unknown): { extras?: Extras } {
  if (!isObj(raw)) return {};
  const o: Extras = {};
  if (typeof raw.website === 'string') o.website = raw.website;
  if (typeof raw.phone === 'string') o.phone = raw.phone;
  if (typeof raw.step === 'boolean') o.step = raw.step;
  if (Array.isArray(raw.touched)) o.touched = raw.touched.filter((k): k is 'website' | 'phone' | 'step' => k === 'website' || k === 'phone' || k === 'step');
  return Object.keys(o).length ? { extras: o } : {};
}

// ---- one save at a time: a save started by a sheet the organiser already closed keeps running, so "Not listed? Add it" waits for it ----
let saveInFlight = false;
const saveListeners = new Set<() => void>();
export const venueSaveInFlight = (): boolean => saveInFlight;
export function setVenueSaveInFlight(on: boolean): void { if (saveInFlight === on) return; saveInFlight = on; saveListeners.forEach((f) => f()); }
export function subscribeVenueSave(fn: () => void): () => void { saveListeners.add(fn); return () => { saveListeners.delete(fn); }; }
