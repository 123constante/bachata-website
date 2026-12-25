import { useQuery } from '@tanstack/react-query';
import { readProfileFinish, type FinishAnswer } from './profileFinishApi';

/** A read slower than this counts as failed, so nobody waits on a blank page. */
const READ_CAP_MS = 6000;

const readCapped = () => new Promise<FinishAnswer>((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('timeout')), READ_CAP_MS);
  readProfileFinish().then(resolve, reject).finally(() => clearTimeout(t));
});

/**
 * Which of nationality, languages and start year are unanswered. One read shared by /finish-profile and the redirect
 * around it, so the page is not left while they are asked. A failed read counts as nothing to ask.
 */
export const useMoreQuestions = (userId: string | undefined, hasProfile: boolean) => {
  const q = useQuery({
    queryKey: ['profile-finish-more', userId ?? null],
    queryFn: readCapped,
    enabled: Boolean(userId) && hasProfile,
    retry: false,
    // A second reader of a failed read must not start the wait again.
    retryOnMount: false,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    staleTime: Infinity,
    gcTime: 0,
  });
  return { loading: q.isLoading, missing: q.data?.more ?? [] };
};
