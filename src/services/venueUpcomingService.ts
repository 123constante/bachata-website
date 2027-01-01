// What's on at one venue, next 60 days. Shared by the /venue-entity loader (server HTML)
// and the page's own query, so both read the same thing.
import { supabase } from '@/integrations/supabase/client';
import type { VenueWhatsOnEvent } from '@/components/venue/VenueWhatsOnList';

export async function fetchVenueUpcomingEvents(venueId: string): Promise<VenueWhatsOnEvent[]> {
  const now = new Date().toISOString();
  const sixtyDaysLater = new Date(Date.now() + 60 * 86400000).toISOString();
  const { data, error } = await supabase.rpc('calendar_events_dto' as never, {
    p_from: now,
    p_to: sixtyDaysLater,
    p_city_id: null,
    p_venue_id: venueId,
  } as never);
  // Throw, or the failure is cached as a successful empty list.
  if (error) throw error;
  return (data as VenueWhatsOnEvent[] | null) ?? [];
}
