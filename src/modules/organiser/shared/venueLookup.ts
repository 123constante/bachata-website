import { supabase } from '@/integrations/supabase/client';
import { WHEELCHAIR_WORDS, parkingText, stationTypeOf } from '@/lib/venueFacts';
import type { Town } from './towns';
import { INVALID_PAYLOAD_COPY, SAVE_TIMEOUT_MS, cleanWebsite, lookupErrorCopy, saveErrorCopy, withTimeout, type MapResult, type NearbyVenue } from './venueAdd';

// The venue-lookup answer (docs/plans/venue-ref-data.md), the facts card built from it, and the save (venue_save_v3).

export type FactKey = 'photo' | 'name' | 'street' | 'postcode' | 'city' | 'station' | 'stationType' | 'walk' | 'parking' | 'wheelchair' | 'website' | 'phone';
/** `check`: found, not confirmed. `failed`: nobody could look, so never "Not found". `hand`: typed or cleared by the person, so a lookup never replaces it. */
interface Fact { value: string; check?: boolean; failed?: boolean; hand?: boolean; /** The listed town picked for the city: sent in its place. */ town?: string }
export type FactSet = Record<FactKey, Fact>;
export interface Pin { lat: number; lng: number }
export interface VenueCard { facts: FactSet; pin: Pin | null; pinHand?: boolean; placeRef?: string; /** ISO country code, when the lookup or the venue named it (`countryPicked`: a picked town did, so another town replaces it). */ country?: string; countryPicked?: boolean; lines?: string[]; /** Station, parking or postcode were not part of the answer yet: ask for them. */ ask?: boolean }
export interface Candidate { key: string; venueId: string | null; strong: boolean; closed: boolean; card: VenueCard }

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const KEYS: FactKey[] = ['photo', 'name', 'street', 'postcode', 'city', 'station', 'stationType', 'walk', 'parking', 'wheelchair', 'website', 'phone'];
const STATION: FactKey[] = ['station', 'stationType', 'walk'];
/** The facts that belong to the pin: asked again when it moves. */
const AROUND: FactKey[] = ['station', 'stationType', 'walk', 'parking', 'wheelchair'];

export const emptyCard = (values: Partial<Record<FactKey, string>> = {}, hand = false): VenueCard => ({
  facts: Object.fromEntries(KEYS.map((k) => [k, values[k] ? { value: values[k], ...(hand ? { hand: true } : {}) } : { value: '' }])) as FactSet, pin: null,
});
export const editFact = (c: VenueCard, k: FactKey, value: string, town?: Town): VenueCard => ({
  ...c, ...(k === 'city' && c.countryPicked ? { country: undefined, countryPicked: undefined } : {}), ...(town?.code && (!c.country || c.countryPicked) ? { country: town.code, countryPicked: true } : {}), facts: { ...c.facts, [k]: { value, hand: true, ...(town ? { town: town.id } : {}) } },
});
/** New answers for the facts the person has not touched. */
const mergeFacts = (old: FactSet, fresh: Partial<FactSet>): FactSet => {
  // Name, type and minutes describe one station: one of them typed keeps all three.
  const station = STATION.some((k) => old[k].hand);
  return Object.fromEntries(KEYS.map((k) => [k, old[k].hand || (station && STATION.includes(k)) ? old[k] : fresh[k] ?? old[k]])) as FactSet;
};
/** The save refused the town that was picked: the words stay, the pick goes, so the question is asked again. */
export const unpickTown = (c: VenueCard): VenueCard => ({ ...c, facts: { ...c.facts, city: { value: c.facts.city.value, hand: true } } });
export const mergeCard = (typed: FactSet, fresh: VenueCard): VenueCard => ({ ...fresh, facts: mergeFacts(typed, fresh.facts) });

// ---- the lookup ----
const LOOKUP_TIMEOUT_MS = 10000;
async function ask(body: Obj): Promise<Obj | null> {
  try {
    const { data, error } = await withTimeout(supabase.functions.invoke('venue-lookup', { body }), LOOKUP_TIMEOUT_MS);
    if (error) {
      // A refusal such as slow_down can come with an error status: its body still says why.
      const res = (error as { context?: { json?: () => Promise<unknown> } }).context;
      const said = typeof res?.json === 'function' ? await res.json() : null;
      return isObj(said) && said.ok === false ? said : null;
    }
    return isObj(data) ? data : null;
  } catch { return null; }
}

const asFact = (raw: unknown, read: (v: unknown) => string): Fact => {
  const f = isObj(raw) ? raw : {};
  const value = f.value === null || f.value === undefined ? '' : read(f.value);
  if (value) return f.state === 'check' ? { value, check: true } : { value };
  return f.state === 'could_not_check' ? { value: '', failed: true } : { value: '' };
};
const STATION_WORD: [string, string][] = [['tube', 'Underground'], ['dlr', 'DLR'], ['overground', 'Overground'], ['tram', 'Tram']];
const lookupParking = (v: unknown): string => {
  if (!isObj(v)) return '';
  if ('available' in v || 'notes' in v) return parkingText({ parking_available: v.available, nearby_parking_notes: v.notes }) ?? '';
  const m = num(v.distanceM);
  return [str(v.name) || 'Car park', m === null ? '' : `about ${Math.max(1, Math.round((m * 1.3) / 80))} min walk`, v.fee === 'yes' ? 'paid' : ''].filter(Boolean).join(', ');
};
function aroundFacts(f: Obj): { facts: Partial<FactSet>; lines: string[] } {
  const st = isObj(f.station) && isObj(f.station.value) ? f.station.value : {};
  const lines = Array.isArray(st.lines) ? st.lines.map(str).filter(Boolean) : [];
  const modes = Array.isArray(st.modes) ? st.modes.map(str) : [];
  const type = STATION_WORD.find(([m]) => modes.includes(m))?.[1] ?? (modes.length ? 'Rail' : stationTypeOf(lines, null));
  const mins = num(st.walkMinutes);
  const station = asFact(f.station, (v) => (isObj(v) ? str(v.name) : ''));
  return {
    lines,
    facts: {
      station, stationType: { value: station.value ? type : '' }, walk: { value: station.value && mins !== null ? String(mins) : '' },
      parking: asFact(f.parking, lookupParking), wheelchair: asFact(f.wheelchair, (v) => WHEELCHAIR_WORDS[str(v)] ?? ''),
    },
  };
}
const pinOf = (v: unknown): Pin | null => {
  const lat = isObj(v) ? num(v.lat) : null; const lng = isObj(v) ? num(v.lng) : null;
  return lat === null || lng === null ? null : { lat, lng };
};
function toCard(raw: unknown, photo = '', placeRef = ''): VenueCard {
  const f = isObj(raw) ? raw : {};
  const around = aroundFacts(f);
  const facts = { ...emptyCard().facts, ...around.facts, photo: { value: /^https?:\/\//i.test(photo) ? photo : '' } };
  (['name', 'street', 'postcode', 'city', 'website', 'phone'] as const).forEach((k) => { facts[k] = asFact(f[k], str); });
  return { facts, pin: pinOf(isObj(f.pin) ? f.pin.value : null), lines: around.lines, ...(placeRef ? { placeRef } : {}), ask: !isObj(f.station) || !facts.postcode.value };
}
/** A row of the wider (map) search: only the address is known. */
export const cardFromMap = (m: Pick<MapResult, 'name' | 'street' | 'city' | 'postcode' | 'country'> & { lat: number | null; lng: number | null }): VenueCard => ({
  ...emptyCard({ name: m.name, street: m.street, city: m.city, postcode: m.postcode }), pin: m.lat === null || m.lng === null ? null : { lat: m.lat, lng: m.lng }, ask: true, ...(m.country ? { country: m.country } : {}),
});

export interface FindAnswer { /** null = it worked; 'failed' = could not check; other text = plain words to show. */ problem: string | null; candidates: Candidate[]; /** What the link or postcode itself said: the start for typing it in. */ base: VenueCard | null }
export async function findVenues(q: string): Promise<FindAnswer> {
  const d = await ask({ mode: 'find', q });
  const candidates = (Array.isArray(d?.candidates) ? d.candidates : []).filter(isObj).slice(0, 5).map((c, i): Candidate => ({
    key: str(c.venue_id) || str(c.place_ref) || `c${i}`, venueId: c.kind === 'ours' ? str(c.venue_id) || null : null, strong: c.match === 'strong', closed: c.closed === true,
    card: toCard(c.facts, str(c.photo_url), str(c.place_ref)),
  })).filter((c) => c.venueId || c.card.pin);
  const link = isObj(d?.from_link) ? toCard(d.from_link) : null;
  const p = isObj(d?.place) ? d.place : null;
  const place = p ? cardFromMap({ name: str(p.name), street: str(p.street), city: str(p.city), postcode: str(p.postcode), lat: num(p.lat), lng: num(p.lng) }) : null;
  const base = link?.pin ? link : place?.pin ? place : null;
  const reason = str(d?.reason);
  const problem = candidates.length || (base && d?.ok === true) ? null
    : !d || reason === 'lookup_unavailable' || d.candidates_state === 'could_not_check' ? 'failed'
      : d.ok === true ? null : reason ? lookupErrorCopy(reason) : 'failed';
  return { problem, candidates, base };
}

export interface AroundAnswer { facts: Partial<FactSet>; lines: string[]; postcodes: string[]; pinNote: string | null; slow: boolean }
/** Station, parking, step-free and the postcodes near a pin. No answer = every one of them "could not check". */
export async function askAround(c: VenueCard): Promise<AroundAnswer> {
  const v = (k: FactKey) => c.facts[k].value.trim();
  const d = await ask({ mode: 'details', ...c.pin, ...(v('name') ? { name: v('name') } : {}), ...(v('postcode') ? { postcode: v('postcode') } : {}) });
  const x = d?.ok === true && isObj(d.details) ? d.details : null;
  const failed = { value: '', failed: true };
  if (!x || !isObj(x.facts)) return { facts: Object.fromEntries(AROUND.map((k) => [k, failed])), lines: [], postcodes: [], pinNote: null, slow: d?.reason === 'slow_down' };
  const opts = isObj(x.postcode_options) ? x.postcode_options.value : null;
  const off = num(x.postcodeDistanceM);
  return {
    ...aroundFacts(x.facts), slow: false,
    postcodes: Array.isArray(opts) ? opts.map(str).filter(Boolean).slice(0, 10) : [],
    pinNote: x.postcodeMismatch === true && off !== null ? `The pin is ${Math.round(off)} m from the postcode. Drag it if it\u2019s wrong.` : null,
  };
}
export const withAround = (c: VenueCard, a: AroundAnswer): VenueCard => ({ ...c, ask: false, lines: STATION.some((k) => c.facts[k].hand) ? c.lines : a.lines, facts: mergeFacts(c.facts, a.facts) });

// ---- a saved venue, read by the person who created it ----
export interface OwnVenue { id: string; version: number; card: VenueCard; raw: { transport: Obj | null; photos: string[] } }
const OWN_COLUMNS = 'id,user_id,version,name,address,postcode,lat,lng,website,phone,wheelchair,parking_json,transport_json,photo_url,country';
export const ownVenueKey = (id: string | null) => ['organiser-own-venue', id] as const;
/** null = signed out, or somebody else created it: no "Fix venue details". Throws when it could not be read. */
export async function fetchOwnVenue(id: string, city: string): Promise<OwnVenue | null> {
  const { data: auth } = await supabase.auth.getSession();
  const uid = auth.session?.user.id;
  if (!uid) return null;
  const { data, error } = await supabase.from('venues').select(OWN_COLUMNS as '*').eq('id', id).maybeSingle();
  if (error) throw error;
  const r = data as unknown as Obj | null;
  const version = num(r?.version);
  if (!r || r.user_id !== uid || version === null) return null;
  const transport = isObj(r.transport_json) ? r.transport_json : null;
  const first = Array.isArray(transport?.nearest_stations) && isObj(transport.nearest_stations[0]) ? transport.nearest_stations[0] : {};
  const lines = Array.isArray(first.line_names) ? first.line_names.map(str).filter(Boolean) : [];
  const mins = num(first.walking_distance_minutes);
  const photos = Array.isArray(r.photo_url) ? r.photo_url.map(str).filter(Boolean) : [];
  const card = emptyCard({
    photo: photos[0], name: str(r.name), street: str(r.address), postcode: str(r.postcode), city, station: str(first.station), stationType: stationTypeOf(lines, str(first.mode)), walk: mins === null ? '' : String(mins),
    parking: parkingText(r.parking_json) ?? '', wheelchair: WHEELCHAIR_WORDS[str(r.wheelchair)] ?? '', website: str(r.website), phone: str(r.phone),
  });
  return { id, version, card: { ...card, pin: pinOf(r), lines, ...(/^[A-Z]{2}$/.test(str(r.country)) ? { country: str(r.country) } : {}) }, raw: { transport, photos } };
}

// ---- the save ----
export interface Payload { facts: Obj; sources: Record<string, 'hand' | 'dataset'> }
const TYPE_MODE: Record<string, string> = { Underground: 'metro', DLR: 'metro', Overground: 'train', Rail: 'train', Tram: 'tram', Bus: 'bus' };

function transportOf(c: VenueCard, was: Obj | null): Obj | null {
  const { station, stationType, walk } = c.facts;
  const list = Array.isArray(was?.nearest_stations) ? (was.nearest_stations as unknown[]) : [];
  const rest = list.slice(1);
  const name = station.value.trim(); const type = stationType.value; const mins = Number.parseInt(walk.value, 10);
  // The old lines belong to the old station and type.
  const same = !station.hand && !stationType.hand;
  const lines = same && c.lines?.length ? c.lines : type && type !== 'Rail' ? [type] : [];
  const oldMode = isObj(list[0]) ? str(list[0].mode) : '';
  const mode = same && oldMode ? oldMode : TYPE_MODE[type] ?? '';
  const all = name ? [{ station: name, line_names: lines, ...(Number.isFinite(mins) ? { walking_distance_minutes: mins } : {}), ...(mode ? { mode } : {}) }, ...rest] : rest;
  const notes = str(was?.notes);
  return all.length || notes ? { nearest_stations: all, ...(notes ? { notes } : {}) } : null;
}
/** The whole card for a new venue (blanks left out); only what changed for an edit (`from`), where a blank clears.
 *  `sent`: an earlier try that may have landed, so its facts are always said again, also when put back to what they were. */
export function venuePayload(c: VenueCard, from?: OwnVenue, sent: Obj = {}): Payload {
  const out: Payload = { facts: {}, sources: {} };
  const old = from?.card.facts;
  const put = (column: string, keys: FactKey[], value: unknown) => {
    const changed = keys.some((k) => c.facts[k].value.trim() !== (old?.[k].value.trim() ?? ''));
    if (!changed && !(column in sent)) return;
    out.facts[column] = value;
    out.sources[column] = keys.some((k) => c.facts[k].hand) ? 'hand' : 'dataset';
  };
  const v = (k: FactKey) => c.facts[k].value.trim();
  put('name', ['name'], v('name')); put('address', ['street'], v('street')); put('postcode', ['postcode'], v('postcode'));
  if (c.facts.city.town) { out.facts.city_name = c.facts.city.town; out.sources.city_name = 'hand'; } else put('city_name', ['city'], v('city'));
  put('website', ['website'], cleanWebsite(v('website')) ?? ''); put('phone', ['phone'], v('phone'));
  put('wheelchair', ['wheelchair'], Object.keys(WHEELCHAIR_WORDS).find((k) => WHEELCHAIR_WORDS[k] === v('wheelchair')) ?? 'unknown');
  put('parking_json', ['parking'], v('parking') ? { parking_available: !/^no (car )?parking\b/i.test(v('parking')), nearby_parking_notes: v('parking') } : null);
  put('transport_json', ['station', 'stationType', 'walk'], transportOf(c, from?.raw.transport ?? null));
  if (c.pin && (!from || 'lat' in sent || c.pin.lat !== from.card.pin?.lat || c.pin.lng !== from.card.pin?.lng)) { out.facts.lat = c.pin.lat; out.facts.lng = c.pin.lng; out.sources.pin = c.pinHand ? 'hand' : 'dataset'; }
  if (!from && c.placeRef) { out.facts.place_ref = c.placeRef; out.sources.place_ref = 'dataset'; }
  return out;
}

export interface Attempt extends Payload { venueId?: string; version?: number; requestId: string; differentPlace?: boolean; /** Facts of an earlier try whose answer never came: it may have been saved. */ sent?: Obj }
export interface SavedVenue { id: string; name: string; city_name: string | null; version: number; /** Saved, but no listed town is near its pin: not public until it has one. */ town_needed?: boolean }
// One shape, not a union: this project's tsconfig is not strict, so `kind` would not narrow.
export interface SaveAnswer { kind: 'ok' | 'nearby' | 'stale' | 'shared' | 'town' | 'error'; venue?: SavedVenue; venues?: NearbyVenue[]; message?: string; /** The server may have saved it: keep the request id and what was sent. */ uncertain?: boolean }
export const newRequestId = (): string => (typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));
type UntypedRpc = { rpc(fn: string, args: Obj): PromiseLike<{ data: unknown; error: { message: string } | null; status?: number }> };
const NO_ANSWER = 'Couldn\u2019t save. Check your signal and try again. What you typed is kept.';
const REFUSED: Record<string, string> = {
  not_yours: 'Only the person who added this venue can change it.', not_found: 'This venue is no longer on Bachata Calendar.',
  city_not_found: 'We don\u2019t know that city. Check the spelling.', invalid_payload: INVALID_PAYLOAD_COPY,
};

export async function saveVenue(a: Attempt): Promise<SaveAnswer> {
  const p: Obj = {
    ...(a.venueId ? { venue_id: a.venueId, version: a.version } : {}), facts: a.facts, sources: a.sources, request_id: a.requestId, ...(a.differentPlace ? { different_place: true } : {}),
  };
  let res;
  try { res = await withTimeout((supabase as unknown as UntypedRpc).rpc('venue_save_v3', { p }), SAVE_TIMEOUT_MS); } catch { return { kind: 'error', message: NO_ANSWER, uncertain: true }; }
  if (res.error) {
    if (!res.status || res.status >= 502) return { kind: 'error', message: NO_ANSWER, uncertain: true };
    const m = res.error.message;
    return { kind: 'error', message: a.venueId && /rate.?limit/i.test(m) ? 'Too many changes in a short time. Try again later. What you typed is kept.' : saveErrorCopy(m) };
  }
  const d = isObj(res.data) ? res.data : {};
  if (d.ok === true) {
    const venue: SavedVenue = { id: str(d.id), name: str(d.name), city_name: str(d.city_name) || null, version: num(d.version) ?? 1, ...(d.town_needed === true ? { town_needed: true } : {}) };
    // The first try did land. Anything changed since then goes up as an edit, or it would be lost without a word.
    const later = d.repeated === true && a.sent ? changedSince(a.sent, a) : null;
    return later ? saveVenue({ ...later, venueId: venue.id, version: venue.version, requestId: newRequestId(), differentPlace: true }) : { kind: 'ok', venue };
  }
  if (d.reason === 'nearby' && Array.isArray(d.venues)) {
    return { kind: 'nearby', venues: d.venues.filter(isObj).map((n) => ({ id: str(n.id), name: str(n.name), address: str(n.address) || null, postcode: str(n.postcode) || null, city_name: str(n.city_name) || null, distance_m: num(n.distance_m) ?? 0 })) };
  }
  if (d.reason === 'stale') return { kind: 'stale' };
  if (d.reason === 'shared_venue') return { kind: 'shared' };
  // The typed town is no listed one, or none is near the pin: both are answered by picking a town.
  if (d.reason === 'town_needed') return { kind: 'town', message: 'No town in our list is near this pin. Tap \u201cWhich town is it in?\u201d and pick one. What you typed is kept.' };
  return { kind: 'error', message: REFUSED[str(d.reason)] ?? NO_ANSWER };
}
function changedSince(sent: Obj, now: Payload): Payload | null {
  const facts: Obj = {};
  Object.keys(now.facts).forEach((k) => { if (JSON.stringify(now.facts[k]) !== JSON.stringify(sent[k])) facts[k] = now.facts[k]; });
  // An edit cannot clear the city.
  if (facts.city_name === '') delete facts.city_name;
  if ('lat' in facts || 'lng' in facts) { facts.lat = now.facts.lat; facts.lng = now.facts.lng; }
  return Object.keys(facts).length ? { facts, sources: now.sources } : null;
}

// ---- drafts: one for each event (its page address), so one event's half-typed venue never shows on another ----
export interface FlowDraft { text: string; mode: 'isit' | 'typed'; card: VenueCard | null; requestId: string; sent?: Obj }
const key = (what: string) => `venue-flow:${what}:${window.location.pathname}`;
export const newVenueDraft = () => key('new');
export const fixDraft = (id: string) => key(`fix-${id}`);
export function keepDraft(k: string, d: object | null): void { try { if (d) sessionStorage.setItem(k, JSON.stringify(d)); else sessionStorage.removeItem(k); } catch { /* storage blocked: a draft is best effort */ } }
/** Only what this version wrote: a card missing any fact is dropped. */
export function readDraft<T extends { card?: VenueCard | null; requestId?: string }>(k: string): T | null {
  try {
    const d = JSON.parse(sessionStorage.getItem(k) ?? 'null') as T | null;
    return isObj(d) && typeof d.requestId === 'string' && (!d.card || (isObj(d.card.facts) && KEYS.every((f) => typeof d.card?.facts[f]?.value === 'string'))) ? d : null;
  } catch { return null; }
}
