// Organiser front door: the calls and the uploads. None of these functions is in the generated database types (UntypedRpc, as selfSignupApi does).
import { supabase } from '@/integrations/supabase/client';
import { signUploadMessage, uploadToR2 } from '@/lib/uploadToR2';
import { reportClientErrorLazy } from '@/lib/reportClientErrorLazy';
import { FlyerError, checkFlyerBytes, checkFlyerFile, reencodeFlyer } from '../shared/flyerModel';
import { reencodePhoto } from '../edit-in-place/organiserPhotoModel';
import { isSignedOutAnswer, parseNearVenues, parseSetupAnswer, parseSetupError, type NearVenue, type SetupAnswer, type Town } from './doorModel';

type UntypedRpc = { rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string; code?: string } | null; status?: number }> };
const rpc = (fn: string, args?: Record<string, unknown>) => (supabase as unknown as UntypedRpc).rpc(fn, args);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** UK towns only: search_cities_any_v1 answers towns of any country. Throws when the search itself fails. */
export async function searchTowns(query: string): Promise<Town[]> {
  const { data, error } = await rpc('search_cities_any_v1', { p_query: query.trim(), p_limit: 10 });
  if (error) throw new Error('town_search_failed');
  return (Array.isArray(data) ? (data as Record<string, unknown>[]) : [])
    .filter((r) => r?.country_name === 'United Kingdom' && str(r.city_id) && str(r.city_name))
    .map((r) => ({ id: str(r.city_id), name: str(r.city_name) }));
}

export interface CheckVenue { id: string; name: string; postcode: string | null; city_name: string | null }
/** Thrown when the person is signed out: the door goes back to the email step with every answer kept. */
export class SignedOutError extends Error {
  constructor() { super('signed_out'); this.name = 'SignedOutError'; }
}
/** organiser_setup_venue_check_v1: the venue list (chosen town first), and with a pin the venues within 50 metres. Read-only. */
export async function venueCheck(args: { city?: string | null; query?: string; lat?: number; lng?: number }): Promise<{ venues: CheckVenue[]; nearby: NearVenue[] }> {
  const { data, error, status } = await rpc('organiser_setup_venue_check_v1', { p_city: args.city ?? null, p_query: args.query?.trim() || null, p_lat: args.lat ?? null, p_lng: args.lng ?? null });
  const d = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  if (isSignedOutAnswer(status, error?.code) || d?.reason === 'not_authenticated') throw new SignedOutError();
  if (error || d?.ok !== true) throw new Error('venue_check_failed');
  const venues = (Array.isArray(d.venues) ? (d.venues as Record<string, unknown>[]) : []).filter((v) => str(v?.id) && str(v?.name))
    .map((v) => ({ id: str(v.id), name: str(v.name), postcode: str(v.postcode) || null, city_name: str(v.city_name) || null }));
  return { venues, nearby: parseNearVenues(d.nearby) };
}

/** THE one call: page, venue and first event, live, or nothing at all. The same key on every retry. */
export async function saveSetup(key: string, setup: Record<string, unknown>): Promise<SetupAnswer> {
  try {
    const { data, error, status } = await rpc('organiser_setup_v1', { p_setup_key: key, p_setup: setup });
    return error ? parseSetupError(error.message, error.code, status) : parseSetupAnswer(data);
  } catch {
    return { kind: 'failed', code: 'no_reply' };
  }
}

/**
 * Both names are on the storage-sign-upload allow-list (read from production 2026-12-23: images, events, venues, avatars,
 * teachers, venue-videos). Any signed-in account uploads into its own folder, <bucket>/u/<uid>/..., 10 MB cap, no page needed.
 * 'avatars' is what the organiser logo step already sends through uploadToR2. The page photo editor's and the flyer editor's
 * own stores (organiser-photos, organiser-flyers) are NOT reachable here: they need a page or an event that already exists.
 * OPEN for the owner (handover): the flyer rides in 'events'; uploadToR2 runs its "blank photo" check on 'avatars'.
 */
const BUCKET = { photo: 'avatars', flyer: 'events' } as const;
export type UploadResult = { url: string } | { problem: 'too_big' | 'second_email' | 'signed_out' | 'failed' };
/** Check, re-encode (the page photo editor's and the flyer editor's own re-encode), then upload into the signed-in account's own folder. Never throws. */
export async function uploadPicture(kind: 'photo' | 'flyer', file: File): Promise<UploadResult> {
  try {
    const bad = checkFlyerFile(file) ?? (await checkFlyerBytes(file));
    if (bad) return { problem: bad === 'too_big' ? 'too_big' : 'failed' };
    const enc = kind === 'photo' ? await reencodePhoto(file) : await reencodeFlyer(file);
    return { url: await uploadToR2(enc.blob, BUCKET[kind]) };
  } catch (e) {
    if (e instanceof Error && e.message.includes('signin_doorway_read_only')) return { problem: 'second_email' };
    // The upload function answers a signed-out caller with 401, which uploadToR2 turns into these words.
    if (e instanceof Error && e.message === signUploadMessage(401)) return { problem: 'signed_out' };
    return { problem: e instanceof FlyerError && e.problem === 'too_big' ? 'too_big' : 'failed' };
  }
}

/** The reason code only, never what the person typed. */
export function reportDoorProblem(code: string): void {
  reportClientErrorLazy(new Error(`organiser_door:${/^[a-z0-9_]{1,60}$/.test(code) ? code : 'unknown'}`), 'save_failed');
}
