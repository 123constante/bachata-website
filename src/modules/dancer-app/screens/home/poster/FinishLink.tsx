import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { missingProfileFields } from '@/lib/profileCompletion';
import { firstTitle, orderedQuestions, questionsHref, thingsLeft } from '@/modules/setup-profile/questionOrder';
import { readSkipped } from '@/modules/setup-profile/skippedQuestions';
import { readCapped } from '@/modules/setup-profile/useMoreQuestions';
import { nextStepLine, progressCountEnabled } from '../../../api/nextStep';
import type { MyDancerEdit } from '../../../api/types';
import { DANCER_HOME } from '../../../shell/routes';

type Props = { profile: MyDancerEdit; otherwise: string; className?: string; children: ReactNode };

/**
 * Home's "Finish profile" / "Finish": the unanswered questions, then Home again. Nothing left to ask, or the read is
 * still on its way or failed: `otherwise`, the page the link has always opened.
 */
export default function FinishLink(props: Props) {
  if (flags.dancerSignupPoster) return <AskingLink {...props} />;
  return <Link className={props.className} to={props.otherwise}>{props.children}</Link>;
}

/** The line beside "Finish": how much is left, and the question "Finish" opens first. */
export function FinishLine({ profile }: { profile: MyDancerEdit }) {
  return flags.dancerSignupPoster ? <AskingLine profile={profile} /> : <p>{nextStepLine(profile)}</p>;
}

/** What "Finish" opens first, or null: nothing to ask, only the photo (its own screen), or the read is pending or failed. */
function useFirstQuestion(profile: MyDancerEdit): { first: string | null; left: number } {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: ['profile-things-left', user?.id ?? null], queryFn: readCapped, enabled: Boolean(user?.id),
    retry: false, networkMode: 'always', refetchOnWindowFocus: false, gcTime: 0,
  });
  const asked = data && orderedQuestions({ basics: missingProfileFields(profile), musts: data.more, extras: data.extras }, readSkipped(user?.id));
  const photoAlone = asked?.musts.length === 0 && asked.extras.length === 0 && asked.basics.length === 1 && asked.basics[0] === 'avatar_url';
  return { first: asked && !photoAlone ? firstTitle(asked) : null, left: (asked && thingsLeft(asked)?.left) || 0 };
}

function AskingLine({ profile }: { profile: MyDancerEdit }) {
  // The same required list as the questions themselves, never the profile score's own.
  const { first, left: n } = useFirstQuestion(profile);
  if (!first) return <p>{nextStepLine(profile)}</p>;
  return <p>{progressCountEnabled() && n > 1 ? `${n} things left. ` : ''}Next: {first}</p>;
}

function AskingLink({ profile, otherwise, className, children }: Props) {
  const { first } = useFirstQuestion(profile);
  return <Link className={className} to={first ? questionsHref(DANCER_HOME) : otherwise}>{children}</Link>;
}
