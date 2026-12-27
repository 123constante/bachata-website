import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { flags } from '@/lib/featureFlags';

export interface SearchResultEvent {
  id: string;
  name: string;
  poster_url: string | null;
  city_slug: string | null;
  event_type: string | null;
  start_time: string | null;
  /** v6: the series has ended (start_time is then null). */
  is_ended?: boolean | null;
  /** Courses only; absent until the server sends it. */
  course?: { state: 'coming' | 'running' | 'finished'; n?: number; of?: number; date?: string };
  // search_public_v6 and up. derived_level is null until the
  // series has enough dancer ratings; absent on v4/v5 envelopes.
  derived_level?: string | null;
  level_vote_count?: number;
}

interface SearchResultOrganiser {
  id: string;
  name: string | null;
  avatar_url: string | null;
}

interface SearchResultPerson {
  id: string;
  first_name: string | null;
  surname: string | null;
  display_name: string | null;
  photo_url: string | null;
  avatar_url: string | null;
  slug: string | null;
  /** ISO alpha-2 from search_public_v6/v7, or null (no flag). */
  nationality_code?: string | null;
  /** false = no page to open. Absent = linkable. */
  linkable?: boolean;
  /** search_public_v7: the roles whose page exists. */
  linkable_roles?: string[];
}

/** search_public_v7: ONE row per human; roles in the fixed order teacher, dj, dancer. */
interface SearchResultPersonV7 extends SearchResultPerson {
  roles: ('teacher' | 'dj' | 'dancer')[];
  primary_role: 'teacher' | 'dj' | 'dancer';
}

interface SearchResultVenue {
  id: string;
  name: string | null;
  photo_url: string[] | null;
  address: string | null;
}

interface SearchResultVendor {
  id: string;
  name: string | null;
  photo_url: string | null;
  short_description: string | null;
}

interface SearchResultCity {
  id: string;
  name: string | null;
  slug: string | null;
  country_name: string | null;
  image_url: string | null;
}

export interface SearchResultsPayload {
  query: string;
  events: SearchResultEvent[];
  organisers: SearchResultOrganiser[];
  teachers: SearchResultPerson[];
  djs: SearchResultPerson[];
  dancers: SearchResultPerson[];
  /** search_public_v7 only (flags.searchV7); [] on every other path. */
  people?: SearchResultPersonV7[];
  venues: SearchResultVenue[];
  vendors: SearchResultVendor[];
  cities: SearchResultCity[];
  total_count: number;
  did_you_mean: string | null;
  // v6 only: null when no level is selected, otherwise how many matching
  // events the level filter hid because they are not rated yet.
  unrated_event_count?: number | null;
  /** search_public_v8 (explore) only: the true number of matching events. */
  event_count?: number;
  /** True matches per section, before the row cap (v7, v8). Absent on older reads. */
  section_counts?: Partial<Record<'events' | 'venues' | 'organisers' | 'people' | 'teachers' | 'djs' | 'dancers' | 'vendors' | 'cities', number>>;
}

export interface SearchFilterOpts {
  includePast?: boolean;
  eventTypes?: string[];      // legacy `type` tokens (v5 only) — kept for back-compat
  formats?: string[];         // SHAPE: one_off|recurring|course|festival (v5 only)
  categories?: string[];      // GENRE: party|class|workshop|masterclass (v5 only)
  styles?: string[];          // v5 only
  dateFrom?: string | null;   // YYYY-MM-DD (v5 only)
  dateTo?: string | null;     // v5 only
  citySlugOverride?: string | null;
  levels?: string[];          // dancer-rated level (v6 and up)
  /** Explore page (flags.searchExplore): search_public_v8, runs on an empty query too. */
  explore?: boolean;
  /** Explore only: p_section_limit (default 8; the results page asks for 60+). */
  sectionLimit?: number;
}

type RpcResult = { data: Partial<SearchResultsPayload> | null; error: { message: string } | null };
type RpcCaller = (fn: string, args: Record<string, unknown>) => Promise<RpcResult>;

/** ?city=all: search every city (the RPC's p_city_slug NULL). */
export const ALL_CITIES = 'all';

export function useSearchResults(
  query: string,
  citySlug: string | null,
  opts: SearchFilterOpts = {},
) {
  const term = query.trim();
  const includePast = opts.includePast ?? false;
  const city = opts.citySlugOverride === ALL_CITIES ? null : (opts.citySlugOverride ?? citySlug);
  const etype = opts.eventTypes && opts.eventTypes.length ? opts.eventTypes : null;
  const formats = opts.formats && opts.formats.length ? opts.formats : null;
  const categories = opts.categories && opts.categories.length ? opts.categories : null;
  const styles = opts.styles && opts.styles.length ? opts.styles : null;
  const from = opts.dateFrom || null;
  const to = opts.dateTo || null;
  const levels = opts.levels && opts.levels.length ? opts.levels : null;
  const v7 = flags.searchV7;
  const explore = opts.explore === true;
  // Explore swaps in its own options; the object below is today's, untouched.
  const exploreOpts = explore ? exploreQueryOptions(term, city, { formats, categories, styles, from, to, levels }, opts.sectionLimit ?? 8) : null;

  return useQuery<SearchResultsPayload>(exploreOpts ?? {
    queryKey: ['search-results', term, city, includePast, etype, formats, categories, styles, from, to, levels, ...(v7 ? ['v7'] : [])],
    enabled: term.length > 0,
    // Phase 3 (IO optimization arc, resumed): 60s -> 3min.
    staleTime: 3 * 60_000,
    queryFn: async () => {
      const fn = v7 ? 'search_public_v7' : 'search_public_v6';
      const args: Record<string, unknown> = {
        p_query: term,
        p_city_slug: city,
        // B18: the server cap. section_counts carries the true totals past it.
        p_section_limit: 50,
        p_include_past: includePast,
        p_event_type: etype,
        p_styles: styles,
        p_date_from: from,
        p_date_to: to,
        p_format: formats,
        p_category: categories,
        p_level: levels,
      };

      const { data, error } = await (supabase.rpc as never as RpcCaller)(fn, args);
      if (error) throw new Error(error.message);
      const d = data ?? {};
      // Read v5-only keys defensively so a partial envelope (vendors/cities/did_you_mean
      // absent) still resolves to a complete, well-typed envelope.
      const base = {
        query: d.query ?? term,
        events: d.events ?? [],
        organisers: d.organisers ?? [],
        teachers: d.teachers ?? [],
        djs: d.djs ?? [],
        dancers: d.dancers ?? [],
        venues: d.venues ?? [],
        vendors: d.vendors ?? [],
        cities: d.cities ?? [],
        total_count: d.total_count ?? 0,
        did_you_mean: d.did_you_mean ?? null,
        section_counts: d.section_counts,
      };
      // `people` exists on the envelope only on the v7 path.
      return {
        ...base,
        events: base.events.map((e) => ({
          ...e,
          derived_level: e.derived_level ?? null,
          level_vote_count: e.level_vote_count ?? 0,
        })),
        unrated_event_count: d.unrated_event_count ?? null,
        ...(v7 ? { people: d.people ?? [] } : {}),
      };
    },
  });
}

type ExploreArgs = {
  formats: string[] | null; categories: string[] | null; styles: string[] | null;
  from: string | null; to: string | null; levels: string[] | null;
};

/** Query key for the explore path: today's search key plus an 'explore' tail. */
const exploreQueryKey = (term: string, city: string | null, a: ExploreArgs, limit: number) =>
  ['search-results', term, city, false, null, a.formats, a.categories, a.styles, a.from, a.to, 'explore', a.levels, limit] as const;

// search_public_v8: v7's args; an empty query + filters returns upcoming events
// soonest first, with a true event_count. Not in the generated types (cast below).
function exploreQueryOptions(term: string, city: string | null, a: ExploreArgs, limit: number) {
  return {
    queryKey: exploreQueryKey(term, city, a, limit) as readonly unknown[],
    enabled: true,
    staleTime: 3 * 60_000,
    queryFn: async (): Promise<SearchResultsPayload> => {
      const { data, error } = await (supabase.rpc as never as RpcCaller)('search_public_v8', {
        p_query: term,
        p_city_slug: city,
        p_section_limit: limit,
        p_include_past: false,
        p_event_type: null,
        p_styles: a.styles,
        p_date_from: a.from,
        p_date_to: a.to,
        p_format: a.formats,
        p_category: a.categories,
        p_level: a.levels,
      });
      if (error) throw new Error(error.message);
      const d = data ?? {};
      return {
        query: d.query ?? term,
        events: (d.events ?? []).map((e) => ({ ...e, derived_level: e.derived_level ?? null, level_vote_count: e.level_vote_count ?? 0 })),
        organisers: d.organisers ?? [],
        teachers: d.teachers ?? [],
        djs: d.djs ?? [],
        dancers: d.dancers ?? [],
        people: d.people ?? [],
        venues: d.venues ?? [],
        vendors: d.vendors ?? [],
        cities: d.cities ?? [],
        total_count: d.total_count ?? 0,
        did_you_mean: d.did_you_mean ?? null,
        unrated_event_count: d.unrated_event_count ?? null,
        event_count: d.event_count ?? 0,
        section_counts: d.section_counts,
      };
    },
  };
}
