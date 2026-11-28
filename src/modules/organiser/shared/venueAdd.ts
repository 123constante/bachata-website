import { supabase } from '@/integrations/supabase/client';
import { VENUE_ADD_ENABLED, formatVenueAddress } from '@/lib/formatVenueAddress';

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

export interface Place { name: string; street: string; city: string; postcode: string; lat: number | null; lng: number | null }
export const EMPTY_PLACE: Place = { name: '', street: '', city: '', postcode: '', lat: null, lng: null };
export interface MapResult { name: string; street: string; postcode: string; city: string; lat: number; lng: number }
export interface NearbyVenue { id: string; name: string; address: string | null; postcode: string | null; city_name: string | null; distance_m: number }
export interface PickedVenue { id: string; name: string; city_name: string | null }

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

export async function lookupSearch(q: string): Promise<LookupResult<MapResult[]>> {
  const d = await invokeLookup({ mode: 'search', q });
  if (!d) return { ok: false, value: [], reason: 'lookup_unavailable' };
  if (d.ok !== true) return { ok: false, value: [], reason: str(d.reason) || 'lookup_unavailable' };
  const rows = Array.isArray(d.results) ? (d.results as Record<string, unknown>[]) : [];
  const value = rows.flatMap((r) => {
    const lat = num(r.lat); const lng = num(r.lng);
    return lat === null || lng === null ? [] : [{ name: str(r.name), street: [str(r.housenumber), str(r.street)].filter(Boolean).join(' '), postcode: str(r.postcode), city: str(r.city), lat, lng }];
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
  return { ok: true, value: { name: str(p.name), street: '', city: str(p.city), postcode: str(p.postcode), lat, lng }, reason: '' };
}
export const lookupLink = (url: string) => lookupPlace({ mode: 'link', url });
export const lookupPostcode = (postcode: string) => lookupPlace({ mode: 'postcode', postcode });

export type CreateResult =
  | { kind: 'ok'; venue: PickedVenue }
  | { kind: 'nearby'; venues: NearbyVenue[] }
  | { kind: 'error'; message: string };

// organiser_create_venue_v1 is not in the generated Database type yet; one narrow cast, delete it when the types land.
type UntypedRpc = { rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }> };

export async function createVenue(p: Place, confirmNew = false): Promise<CreateResult> {
  const args: Record<string, unknown> = {
    name: p.name.trim(), lat: p.lat, lng: p.lng, address: p.street.trim(), postcode: p.postcode.trim(), city_name: p.city.trim(),
  };
  if (confirmNew) args.confirm_new = true;
  let res;
  try { res = await (supabase as unknown as UntypedRpc).rpc('organiser_create_venue_v1', { p: args }); } catch { return { kind: 'error', message: saveErrorCopy('') }; }
  if (res.error) return { kind: 'error', message: saveErrorCopy(res.error.message) };
  const d = res.data as Record<string, unknown> | null;
  if (d?.ok === true) return { kind: 'ok', venue: { id: str(d.id), name: str(d.name), city_name: str(d.city_name) || null } };
  if (d?.ok === false && d.reason === 'nearby' && Array.isArray(d.venues)) {
    return { kind: 'nearby', venues: (d.venues as Record<string, unknown>[]).map((v) => ({ id: str(v.id), name: str(v.name), address: str(v.address) || null, postcode: str(v.postcode) || null, city_name: str(v.city_name) || null, distance_m: num(v.distance_m) ?? 0 })) };
  }
  return { kind: 'error', message: saveErrorCopy('') };
}

export const SAVE_FAILED_COPY = "Couldn't save. Check your signal and try again.";
export const LOOKUP_FAILED_COPY = 'The map search is not answering. Use postcode instead.';

/** A LOOKUP reason (venue-lookup edge function) to plain words. */
export function lookupErrorCopy(reason: string): string {
  const m = reason.trim();
  if (m === 'slow_down') return 'Too many lookups. Wait a minute and try again.';
  if (m === 'bad_link' || m === 'no_pin_in_link') return 'That link has no map pin. Open the place in Google Maps, tap Share, copy the link.';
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
  !p.name.trim() ? 'Add the venue name to save.' : p.lat === null || p.lng === null ? 'This place has no map pin yet. Pick a result, paste a link or use a postcode.' : null;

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
    return { q: str(d.q), place: pl ? { name: str(pl.name), street: str(pl.street), city: str(pl.city), postcode: str(pl.postcode), lat: num(pl.lat), lng: num(pl.lng) } : null };
  } catch { return null; }
}
