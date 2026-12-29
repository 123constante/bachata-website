import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { missingProfileFields } from '@/lib/profileCompletion';
import { firstTitle, orderedQuestions, thingsLeft } from '@/modules/setup-profile/questionOrder';
import { readSkipped } from '@/modules/setup-profile/skippedQuestions';
import { readCapped } from '@/modules/setup-profile/useMoreQuestions';
import type { MyDancerEdit } from './types';

/**
 * The ONE "what is left to ask" read (P844): Home, the Switch sheet and Your areas all count with it.
 * `first` is null and `left` 0 when nothing is to be asked, only the photo is left (its own screen), or the read is
 * pending or failed.
 */
export function useFirstQuestion(profile: MyDancerEdit | undefined, enabled = true): { first: string | null; left: number; isPending: boolean } {
  const { user } = useAuth();
  const on = enabled && Boolean(user?.id);
  const q = useQuery({
    queryKey: ['profile-things-left', user?.id ?? null], queryFn: readCapped, enabled: on,
    retry: false, networkMode: 'always', refetchOnWindowFocus: false, gcTime: 0,
  });
  const asked = profile && q.data && orderedQuestions({ basics: missingProfileFields(profile), musts: q.data.more, extras: q.data.extras }, readSkipped(user?.id));
  const photoAlone = asked?.musts.length === 0 && asked.extras.length === 0 && asked.basics.length === 1 && asked.basics[0] === 'avatar_url';
  const first = asked && !photoAlone ? firstTitle(asked) : null;
  return { first, left: (first && asked && thingsLeft(asked)?.left) || 0, isPending: on && q.isPending };
}
