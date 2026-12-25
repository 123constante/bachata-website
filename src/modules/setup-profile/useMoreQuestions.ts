import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { readProfileFinish, type ExtraKey, type FinishAnswer, type MustKey } from './profileFinishApi';
import { readSetupMarker } from './setupMarker';
import { readSkipped } from './skippedQuestions';

/** A read slower than this counts as failed, so nobody waits on a blank page. */
const READ_CAP_MS = 6000;
/** "Right after sign-up": the account is this new, or "Set up my profile" has just made the profile. */
const NEW_ACCOUNT_MS = 24 * 60 * 60 * 1000;

const readCapped = () => new Promise<FinishAnswer>((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('timeout')), READ_CAP_MS);
  readProfileFinish().then(resolve, reject).finally(() => clearTimeout(t));
});

const isNewAccount = (createdAt: string | undefined): boolean => {
  const at = createdAt ? Date.parse(createdAt) : NaN;
  return Number.isFinite(at) && Date.now() - at < NEW_ACCOUNT_MS;
};

const NO_MUSTS: readonly MustKey[] = [];
const NO_EXTRAS: readonly ExtraKey[] = [];

/**
 * On the way to making or claiming an organiser page? Then nothing more is asked yet: the page comes first
 * (organiser/p3 OnboardingFlow asks as they leave its "live" screen). `o=` names a page that already exists.
 */
const pageComesFirst = (target: string | null | undefined): boolean => {
  if (!target || /[?&]o=[^&#]/.test(target)) return false;
  return /^\/(account\/(o|p3)|start-organiser|invite)([/?#]|$)/i.test(target) || /[?&]claim=1([&#]|$)/.test(target);
};

/**
 * Which must-answer questions are missing, and (right after sign-up only) which of the others. One read shared by
 * /finish-profile and the redirect around it, so the page is not left while they are asked. A failed read counts as
 * nothing to ask, never as unanswered. `target`: where the person is going next.
 */
export const useMoreQuestions = (userId: string | undefined, hasProfile: boolean, target?: string | null) => {
  const { user } = useAuth();
  const enabled = Boolean(userId) && hasProfile && !pageComesFirst(target);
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
  const signUp = isNewAccount(user?.created_at) || readSetupMarker(userId) === 'create';
  const skipped = signUp ? readSkipped(userId) : [];
  return {
    loading: enabled && q.isLoading,
    missing: data?.more ?? NO_MUSTS,
    extras: signUp && data?.extras ? data.extras.filter((k) => !skipped.includes(k)) : NO_EXTRAS,
  };
};
