import { useQuery } from '@tanstack/react-query';
import { fetchHasPaidTicket } from '@/modules/organiser/tickets/ticketsApi';

/**
 * "This page has a paid ticket" (any of its series, ended ones too). undefined = not known: not asked,
 * still loading, or the read failed. Home offers "Set up payouts" only on true.
 */
export function usePaidTicket(organiserId: string | null, seriesIds: readonly string[], enabled: boolean): boolean | undefined {
  const q = useQuery({
    queryKey: ['r4-paid-ticket', organiserId, ...seriesIds],
    queryFn: () => fetchHasPaidTicket(organiserId as string, seriesIds),
    enabled: enabled && !!organiserId && seriesIds.length > 0,
    retry: false,
  });
  return seriesIds.length === 0 ? false : q.data;
}
