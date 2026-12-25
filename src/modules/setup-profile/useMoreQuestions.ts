import { useQuery } from '@tanstack/react-query';
import { readProfileFinish } from './profileFinishApi';

/**
 * Which of nationality, languages and start year are unanswered. One read shared by /finish-profile and the redirect
 * around it, so the page is not left while they are asked. A failed read counts as nothing to ask.
 */
export const useMoreQuestions = (userId: string | undefined, hasProfile: boolean) => {
  const q = useQuery({
    queryKey: ['profile-finish-more', userId ?? null],
    queryFn: readProfileFinish,
    enabled: Boolean(userId) && hasProfile,
    retry: false,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    staleTime: Infinity,
    gcTime: 0,
  });
  return { loading: q.isLoading, missing: q.data?.more ?? [] };
};
