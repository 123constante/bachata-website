import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { fetchIncomingAccessRequests, incomingAccessRequestsQueryKey } from '@/modules/organiser/shared/selfServeApi';
import { fetchOnboardingStatus, onboardingStatusKey } from '@/modules/organiser/p3/onboarding/statusQuery';
import { fetchTeamR2People, teamR2PeopleKey } from '@/modules/organiser/p3/r4/r4TeamR2Api';

/** The three reads behind You: the same caches the Team, join-request and onboarding screens read. */
export function useYouData(organiserId: string | undefined) {
  const requests = useQuery({
    queryKey: incomingAccessRequestsQueryKey(organiserId),
    queryFn: () => fetchIncomingAccessRequests(organiserId!),
    enabled: !!organiserId,
  });
  // The Team screen's own read and its own counting rule (door helpers included), so the count
  // on the Team line here and the count on the Team screen always agree.
  const people = useQuery({ queryKey: teamR2PeopleKey(organiserId), queryFn: () => fetchTeamR2People(organiserId!), enabled: !!organiserId });
  // The Home banner's read and count (one mapping), for the page shown here.
  const { user } = useAuth();
  const status = useQuery({ queryKey: onboardingStatusKey(user?.id), queryFn: fetchOnboardingStatus, enabled: !!user?.id && !!organiserId, staleTime: 60_000, retry: false });
  return { requests, people, status };
}
