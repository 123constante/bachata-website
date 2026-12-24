// Is this event's raffle switch on? raffle_event_is_on_v1 ships from the admin repo and is not in
// the generated types yet (hence rpcLoose). Until it is live the call errors, and 'error' means
// "show the page as before".
import { useQuery } from '@tanstack/react-query';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';

export type RaffleSwitch = 'loading' | 'on' | 'off' | 'error';

async function fetchRaffleSwitch(eventId: string, occurrenceId: string | null): Promise<boolean> {
  const { data, error } = await rpcLoose('raffle_event_is_on_v1', {
    p_event_id: eventId,
    p_occurrence_id: occurrenceId,
  });
  if (error) throw new Error(error.message);
  if (typeof data !== 'boolean') throw new Error('raffle_event_is_on_v1: not a boolean');
  return data;
}

export function useRaffleSwitch(eventId: string | null, occurrenceId: string | null = null): RaffleSwitch {
  const { data, errorUpdateCount } = useQuery({
    queryKey: ['raffle-switch', eventId, occurrenceId],
    queryFn: () => fetchRaffleSwitch(eventId as string, occurrenceId),
    enabled: !!eventId,
    staleTime: 0,
    retry: false,
    // Offline must reach 'error' (box shown as before), not sit paused as 'loading'.
    networkMode: 'always',
  });
  if (data !== undefined) return data ? 'on' : 'off';
  // errorUpdateCount, not isError: a refetch after a failure resets the status to pending, which
  // would pull the box (and an open entry form) off the page on every tab return.
  return errorUpdateCount > 0 ? 'error' : 'loading';
}
