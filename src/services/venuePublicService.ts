import { supabase } from '@/integrations/supabase/client';

export interface PublicVenue {
  id: string;
  entity_id: string | null;
  name: string;
  address: string | null;
  postcode: string | null;
  country: string | null;
  timezone: string | null;
  image_url: string[] | null;
  gallery_urls: string[] | null;
  description: string | null;
  capacity: number | null;
  floor_type: string | null;
  facilities: Record<string, unknown> | null;
  facilities_new: string[] | null;
  opening_hours: Record<string, unknown> | null;
  google_maps_url: string | null;
  google_maps_link: string | null;
  google_maps_href: string | null;
  website: string | null;
  instagram: string | null;
  facebook: string | null;
  phone: string | null;
  email: string | null;
  transport: string | null;
  transport_json: Record<string, unknown> | null;
  parking: string | null;
  parking_json: Record<string, unknown> | null;
  faq_json: unknown[] | null;
  bar_available: boolean | null;
  cloakroom_available: boolean | null;
  id_required: boolean | null;
  accessibility: string | null;
  city_id?: string | null;
  city_name?: string | null;
  rules?: string[] | null;
  video_urls?: string[] | null;
  parking_cost_notes?: string | null;
  water_situation?: string | null;
  food_situation?: string | null;
  late_night_notes?: string | null;
  last_entry_time?: string | null;
  publish_state?: string | null;
}

export async function fetchPublicVenue(venueId: string): Promise<PublicVenue | null> {
  const { data, error } = await supabase.rpc('get_public_venue_by_venues_id', {
    p_venue_id: venueId,
  });

  if (error || !data) return null;

  return data as unknown as PublicVenue;
}

export interface PublicVenueListItem {
  id: string;
  slug: string | null;
  name: string;
  /** Curated colloquial area label ("Covent Garden"); null until curated --
   *  the UI falls back to the postcode district. */
  neighbourhood: string | null;
  cover_image: string | null;
  city_name: string | null;
  capacity: number | null;
  floor_type: string | null;
  description: string | null;
  bar_available: boolean;
  cloakroom_available: boolean;
  has_parking: boolean;
  facilities_new: string[];
  upcoming_event_count: number;
  next_event_iso: string | null;
  next_event_name: string | null;
  nearest_station: string | null;
  nearest_station_minutes: number | null;
  /** Transport mode of the nearest stop (metro/airport/taxi/...); null on legacy
   *  rows -> treated as metro. Drives the card's icon/wording. */
  nearest_station_mode: string | null;
  day_pattern: string[];
  address: string | null;
  postcode: string | null;
}

/**
 * The London cut of a city-wide venue list: keeps a row whose city_name is
 * London (any case/spacing) or empty. Pure; fetchPublicVenuesList stays
 * uncut because the map and the organiser venue picker read it too.
 */
export function londonVenueRows<T extends { city_name?: string | null }>(rows: readonly T[]): T[] {
  return rows.filter((r) => {
    const c = (r.city_name ?? '').trim().toLowerCase();
    return c === '' || c === 'london';
  });
}

export async function fetchPublicVenuesList(): Promise<PublicVenueListItem[]> {
  const { data, error } = await supabase.rpc('get_public_venues_list_v4' as never);
  // Throw instead of resolving []: a failed RPC must NOT render as an empty
  // directory. Throwing restores React Query's retry and routes the failure
  // to Sentry via the global QueryCache onError; the page renders a distinct
  // error state from isError.
  if (error) throw error;
  return (data ?? []) as PublicVenueListItem[];
}
