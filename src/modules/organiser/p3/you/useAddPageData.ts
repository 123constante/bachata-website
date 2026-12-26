import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ORGANISER_HOME_KEY, fetchMyAccessRequests, myAccessRequestsQueryKey } from '@/modules/organiser/shared/selfServeApi';

/** My join requests, and the refresh after a claim, request or create (the same reads R1 Home refreshes). */
export function useAddPageData(userId: string | undefined) {
  const queryClient = useQueryClient();
  const mine = useQuery({ queryKey: myAccessRequestsQueryKey(userId), queryFn: fetchMyAccessRequests, enabled: !!userId });
  const onChanged = () => {
    void queryClient.invalidateQueries({ queryKey: ORGANISER_HOME_KEY });
    void queryClient.invalidateQueries({ queryKey: myAccessRequestsQueryKey(userId) });
  };
  return { mine, onChanged };
}
