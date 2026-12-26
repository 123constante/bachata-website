import { useQuery } from '@tanstack/react-query';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { readStateOf, type ReadState } from '@/lib/readState';
import { isWinsReply } from './raffleWinModel';

/** Holds door codes: personal, memory only. Never add it to PUBLIC_QUERY_ROOTS. */
export const myRaffleWinsKey = (userId: string | null | undefined) => ['raffle-my-wins', userId ?? null] as const;

/** The signed-in person's wins, as the server sent them. Throws on an error or a reply that is not a wins list. */
export async function fetchMyRaffleWins(): Promise<unknown> {
  const { data, error } = await rpcLoose('raffle_my_wins_v1');
  if (error) throw new Error(error.message);
  if (!isWinsReply(data)) throw new Error('raffle_my_wins_v1: not a wins list');
  return data;
}

/**
 * Reads again on every visit; a failed re-read keeps the last good answer. No refetch on focus: the
 * function also sweeps no-shows (a write). `since` (ms): an answer older than this no longer counts.
 */
export function useMyRaffleWins(userId: string | undefined, since = 0): ReadState<unknown> {
  const query = useQuery({
    queryKey: myRaffleWinsKey(userId),
    queryFn: fetchMyRaffleWins,
    enabled: !!userId,
    staleTime: 0,
    retry: false,
    networkMode: 'always',
    refetchOnWindowFocus: false,
  });
  return readStateOf({ ...query, data: query.dataUpdatedAt >= since ? query.data : undefined });
}
