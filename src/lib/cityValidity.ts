import { rpcLoose } from '@/integrations/supabase/rpcLoose';

/**
 * "Is this a real city?" -- answered ONLY by the DB's is_valid_city_slug
 * (cities.slug = lower(trim(p_slug)) AND cities.is_active). The /city/:slug
 * loader, the catchall's status gate (app/catchallGate.ts) and the client's
 * CityContext all ask here; there is no second list of cities in this repo.
 * A town it says no to may still be a real one with no events: city_nearby_v1 knows.
 *
 * THROWS when the lookup fails, carrying the PostgREST/Postgres `code` so a
 * caller can tell a starved DB from a bug. A failed lookup is never "not a
 * city": callers answer 503 / their degraded path, never a 404 guess.
 */
export async function isRealCitySlug(slug: string): Promise<boolean> {
  const { data, error } = await rpcLoose('is_valid_city_slug', { p_slug: slug });
  if (error) {
    throw Object.assign(new Error(`is_valid_city_slug failed: ${error.message}`), {
      code: (error as { code?: unknown }).code,
    });
  }
  if (data === true) return true;
  // A real town with nothing listed is not "active", but it has a nearby page. No answer = as before: not a city.
  try {
    return (await cityNearby({ slug })) !== null;
  } catch {
    return false;
  }
}

type NearbyPlace = { name: string; country_name: string | null; lat: number | null; lng: number | null };
export type CityNearby = {
  city: (NearbyPlace & { slug: string; country_code: string | null }) | null;
  has_events_90d: boolean;
  near: (NearbyPlace & { slug: string; country_code: string | null; events_next_7d: number | null; km: number | null })[];
  festivals: {
    id: string; name: string; city_name: string | null; country_name: string | null; lat: number | null; lng: number | null;
    km: number | null; start_date: string; end_date: string | null; poster_url: string | null;
  }[];
};

/**
 * city_nearby_v1: the closest cities and festivals, for a slug or for a position.
 * null = that slug is unknown or hidden. THROWS when the lookup fails.
 */
export async function cityNearby(at: { slug: string } | { lat: number; lng: number }): Promise<CityNearby | null> {
  const { data, error } = await rpcLoose('city_nearby_v1', 'slug' in at
    ? { p_slug: at.slug.trim().toLowerCase(), p_lat: null, p_lng: null }
    : { p_slug: null, p_lat: at.lat, p_lng: at.lng });
  if (error) throw new Error(`city_nearby_v1 failed: ${error.message}`);
  const found = data as CityNearby | null;
  if (!found || !Array.isArray(found.near) || !Array.isArray(found.festivals)) return null;
  return 'slug' in at && !found.city ? null : found;
}
