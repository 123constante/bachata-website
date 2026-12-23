import { useQuery } from '@tanstack/react-query';
import { flags } from '@/lib/featureFlags';
import { NEEDS_YOU_ALL_KEY, NEEDS_YOU_KEY, fetchNeedsYou, fetchNeedsYouAll } from './frontDoorApi';


/** Front door on: the open take-over requests count too (the server's own `counts` leaves them out). */
function useCountWithRequests(enabled = true): number | null {
  const q = useQuery({ queryKey: NEEDS_YOU_ALL_KEY, queryFn: fetchNeedsYouAll, staleTime: 30_000, enabled, retry: false });
  return q.data ? q.data.items.length + q.data.requests.length : null;
}

function useItemCount(enabled = true): number | null {
  const q = useQuery({ queryKey: NEEDS_YOU_KEY, queryFn: fetchNeedsYou, staleTime: 30_000, enabled, retry: false });
  return q.data ? q.data.length : null;
}

/** The Needs you count for the entry point and the tab. Null while loading or when it failed: no badge, never a wrong number. The switch is fixed at build time. */
export const useNeedsYouCount = flags.organiserDoor ? useCountWithRequests : useItemCount;
