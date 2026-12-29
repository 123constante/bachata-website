// The person's own dancer profile (Me's cache entry) for the area status words, read only with the switch
// VITE_ENABLE_DANCER_PROGRESS_COUNT on. Your areas and account home both read it, so both word the dancer row
// from the same thingsLeftWords. Switch off: disabled, never pending, never fetched.
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { progressCountEnabled } from '@/modules/dancer-app/api/nextStep';
import { useFirstQuestion } from '@/modules/dancer-app/api/useFirstQuestion';
import { fetchMyDancerEdit } from '@/modules/dancer-app/api/rpc';
import { myDancerEditKey } from '@/modules/dancer-app/api/useMyDancerEdit';

export function useDancerForAreas() {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: myDancerEditKey(user?.id),
    queryFn: fetchMyDancerEdit,
    enabled: progressCountEnabled() && Boolean(user?.id),
    retry: false,
  });
  // Home's own count (P844), when Home asks questions at all.
  const asked = useFirstQuestion(q.data, progressCountEnabled() && flags.dancerSignupPoster);
  // A disabled query reports isPending forever: only an enabled, unanswered one is "loading".
  return { data: q.data && { ...q.data, askedLeft: asked.left, askedNext: asked.first }, isPending: (q.isPending && q.fetchStatus !== 'idle') || asked.isPending };
}
