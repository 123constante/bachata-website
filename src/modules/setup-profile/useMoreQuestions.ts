import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { onFinishSaved, readProfileFinish, type ExtraKey, type FinishAnswer, type MustKey } from './profileFinishApi';
import { readSetupMarker } from './setupMarker';
import { accountAge, orderedQuestions, pageComesFirst } from './questionOrder';
import { readSkipped } from './skippedQuestions';

/** A read slower than this counts as failed, so nobody waits on a blank page. */
const READ_CAP_MS = 6000;

/** The server's list, or a failure after 6 seconds. */
export const readCapped = () => new Promise<FinishAnswer>((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('timeout')), READ_CAP_MS);
  readProfileFinish().then(resolve, reject).finally(() => clearTimeout(t));
});

/** Is a must or an optional question still unanswered? Asked at sign-in: a "Not now" or "Skip" of an earlier one does not count. A failed or slow read is "no". */
export const moreLeft = async (): Promise<boolean> => {
  try {
    const { more, extras } = await readCapped();
    const asked = orderedQuestions({ basics: [], musts: more, extras }, []);
    return asked.musts.length + asked.extras.length > 0;
  } catch {
    return false;
  }
};

/**
 * The server's "this account must finish first" (must_finish), for the two gates. Never on doubt: no key, a failed or slow
 * read, no profile, and an old cached answer all read as false. `left`: a must the questions can ask (else a lock would send
 * the person round for ever). `waiting`: no answer yet; only the gate that replaces a whole page waits.
 */
export const useMustFinish = (on = true): { mustFinish: boolean; left: boolean; waiting: boolean } => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const userId = user?.is_anonymous ? undefined : user?.id;
  const enabled = on && Boolean(userId);
  const q = useQuery({ queryKey: ['profile-must-finish', userId ?? null], queryFn: readCapped, enabled, retry: false, networkMode: 'always', staleTime: 0, refetchOnMount: 'always' });
  useEffect(() => {
    if (!enabled) return;
    // Another profile's late answer is not this person's.
    return onFinishSaved((answer) => {
      qc.setQueryData<FinishAnswer>(['profile-must-finish', userId], (old) => (old?.profileId === answer.profileId ? answer : old));
    });
  }, [enabled, userId, qc]);
  // A later check that fails keeps what the server said during this visit; only an answer never had stays open.
  const [mountedAt] = useState(() => Date.now());
  const said = enabled && Boolean(q.data?.mustFinish) && (q.isSuccess || q.dataUpdatedAt >= mountedAt);
  const mustFinish = said && q.isFetchedAfterMount;
  return { mustFinish, left: mustFinish && Boolean(q.data?.more.length), waiting: enabled && (q.isPending || (said && !mustFinish)) };
};

const NO_MUSTS: readonly MustKey[] = [];
const NO_EXTRAS: readonly ExtraKey[] = [];

/**
 * Which must-answer questions are missing, and which of the others. One read shared by
 * /finish-profile and the redirect around it, so the page is not left while they are asked. A failed read counts as
 * nothing to ask, never as unanswered. `target`: where the person is going next.
 * `extrasAtSignUpOnly`: the ones that can be skipped only right after sign-up (the sign-up flow's own ending).
 */
export const useMoreQuestions = (userId: string | undefined, hasProfile: boolean, target?: string | null, extrasAtSignUpOnly = false) => {
  const { user } = useAuth();
  const enabled = Boolean(userId) && hasProfile;
  const q = useQuery({
    queryKey: ['profile-finish-more', userId ?? null],
    queryFn: readCapped,
    enabled,
    retry: false,
    // A second reader of a failed read must not start the wait again.
    retryOnMount: false,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    staleTime: Infinity,
    gcTime: 0,
  });
  const data = enabled ? q.data : undefined;
  // Right after sign-up: the account is new, or "Set up my profile" has just made the profile.
  const signUp = accountAge(user?.created_at) === 'new' || readSetupMarker(userId) === 'create';
  // On the way to an invite or an organiser page: the must-answer ones only, the others wait.
  const withExtras = !pageComesFirst(target) && (signUp || (flags.dancerSignupPoster && !extrasAtSignUpOnly));
  const asked = data ? orderedQuestions({ basics: [], musts: data.more, extras: withExtras ? data.extras : [] }, readSkipped(userId)) : null;
  return {
    loading: enabled && q.isLoading,
    failed: enabled && q.isError,
    retry: () => void q.refetch(),
    missing: asked?.musts ?? NO_MUSTS,
    extras: asked?.extras ?? NO_EXTRAS,
  };
};
