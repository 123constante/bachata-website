import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { searchPublicWithCounts } from '@/lib/searchRpc';
import { recordSearchQuery } from '@/lib/searchTelemetry';

// Debounced federated search hook for the header search omnibox. Fires the
// search RPC once the (trimmed) query reaches 2 chars, debounced ~220ms, 3
// results per section. The omnibox is upcoming-only - no toggle. The full
// /search page exposes an "All time" toggle for the back-catalogue.
export function usePublicSearch(rawQuery: string, citySlug?: string | null) {
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebounced(rawQuery.trim()), 220);
    return () => clearTimeout(t);
  }, [rawQuery]);

  const enabled = debounced.length >= 2;

  const query = useQuery({
    queryKey: ['public-search', debounced, citySlug ?? null, false],
    queryFn: async () => {
      const found = await searchPublicWithCounts(debounced, citySlug, 3, false);
      recordSearchQuery({ query: debounced, resultsCount: found.rows.length, source: 'header' });
      return found;
    },
    enabled,
    // Phase 3 (IO optimization arc, resumed): 60s -> 3min. Live typed search;
    // a 3-minute window is invisible to the user (each keystroke rebuilds the
    // query key anyway) and cuts repeat-query IO for common terms.
    staleTime: 3 * 60_000,
  });

  return {
    results: query.data?.rows ?? [],
    counts: query.data?.counts,
    isLoading: enabled && query.isLoading,
    isFetching: query.isFetching,
    term: debounced,
    hasQuery: enabled,
  };
}

// Enter-results view in the phone search overlay: same RPC, upcoming only, up to
// 30 per section. No debounce (the term is a submitted string). Separate query key
// from the typing hook so the two caches never mix.
export function usePublicSearchFull(rawTerm: string, citySlug?: string | null) {
  const term = rawTerm.trim();
  const enabled = term.length >= 2;
  const query = useQuery({
    queryKey: ['public-search-full', term, citySlug ?? null, false],
    queryFn: () => searchPublicWithCounts(term, citySlug, 30, false),
    enabled,
    staleTime: 3 * 60_000,
  });
  return {
    results: query.data?.rows ?? [],
    counts: query.data?.counts,
    isLoading: enabled && query.isLoading,
    isError: enabled && query.isError,
    refetch: query.refetch,
  };
}
