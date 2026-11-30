import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { flags } from '@/lib/featureFlags';

export interface DiscoveryPerson {
  id: string;
  name: string;
  slug: string | null;
  avatar_url: string | null;
  kind: 'teacher' | 'dj';
}

export interface DiscoveryEvent {
  public_event_id: string;
  name: string;
  next_start_utc: string | null;
  city_name: string | null;
  cover_url: string | null;
}

export interface DiscoveryRowsData {
  people: DiscoveryPerson[];
  events: DiscoveryEvent[];
}

const EMPTY: DiscoveryRowsData = { people: [], events: [] };

type UntypedRpc = (
  fn: string,
  args: Record<string, unknown>,
) => Promise<{ data: unknown; error: unknown }>;

// Two swipe rows for the empty search box (nav v2). Degrades to empty lists on
// any error, like usePopularSearches, so the box never shows an error state.
export function useSearchDiscoveryRows(citySlug?: string | null) {
  return useQuery<DiscoveryRowsData>({
    queryKey: ['search-discovery-rows', citySlug ?? null],
    staleTime: 5 * 60_000,
    enabled: flags.navV2,
    queryFn: async () => {
      try {
        const rpc = supabase.rpc.bind(supabase) as unknown as UntypedRpc;
        const { data, error } = await rpc('search_discovery_rows_v1', { p_city_slug: citySlug ?? null });
        if (error || !data) return EMPTY;
        const d = data as Partial<DiscoveryRowsData>;
        return {
          people: Array.isArray(d.people) ? d.people : [],
          events: Array.isArray(d.events) ? d.events : [],
        };
      } catch {
        return EMPTY;
      }
    },
  });
}
