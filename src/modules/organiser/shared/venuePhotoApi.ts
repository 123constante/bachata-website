import { supabase } from '@/integrations/supabase/client';
import { FlyerError, flyerObjectPath, randomFlyerToken, type EncodedFlyer } from './flyerModel';
import { flyerUploadProblem } from './flyerUploadApi';

// CONTRACT with admin W8 (policy venues_insert_own_venue_photo):
//   bucket venues, path <venue uuid>/<32 lowercase hex>.<jpg|png|webp>, upsert false.
// Until W8 is applied the upload answers 403, which the sheet shows as the
// "Venue saved. The photo didn't upload." state.

export const VENUE_PHOTO_BUCKET = 'venues';
export const VENUE_PHOTO_PATH_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{32}\.(jpg|png|webp)$/;

export function venuePhotoPath(venueId: string, ext: EncodedFlyer['ext'], token: string = randomFlyerToken()): string {
  return flyerObjectPath(venueId, ext, token);
}

/** Upload a re-encoded photo and return its public URL. Never overwrites. */
export async function uploadVenuePhoto(venueId: string, encoded: EncodedFlyer): Promise<string> {
  const path = venuePhotoPath(venueId, encoded.ext);
  const bucket = supabase.storage.from(VENUE_PHOTO_BUCKET);
  const { error } = await bucket.upload(path, encoded.blob, { contentType: encoded.mime, upsert: false, cacheControl: '31536000' });
  if (error) throw new FlyerError(flyerUploadProblem(error));
  return bucket.getPublicUrl(path).data.publicUrl;
}

// organiser_update_venue_facts_v1 is not in the generated Database type; same narrow cast as createVenue.
type UntypedRpc = { rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }> };

/** Save the photo URL on the venue. true = saved. */
export async function setVenuePhoto(venueId: string, url: string): Promise<boolean> {
  try {
    const res = await (supabase as unknown as UntypedRpc).rpc('organiser_update_venue_facts_v1', { p_venue_id: venueId, p: { photo_url: [url] } });
    if (res.error) return false;
    const d = res.data as { ok?: unknown } | null;
    return d?.ok !== false;
  } catch { return false; }
}
