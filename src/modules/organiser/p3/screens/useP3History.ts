import { useInfiniteQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { fetchHistory, historyKey, type HistoryPage } from '../data/history';

/** organiser_series_history_v1, newest first, one page at a time (a button, never infinite scroll). */
export function useP3History(seriesId: string) {
  const { user } = useAuth();
  return useInfiniteQuery({
    queryKey: historyKey(user?.id, seriesId),
    queryFn: ({ pageParam }) => fetchHistory(seriesId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last: HistoryPage) => (last.hasMore ? last.nextBefore : undefined),
    // no user = no read; unreachable in practice, the organiser area is behind the sign-in gate
    enabled: !!user?.id,
    staleTime: 30_000,
  });
}
