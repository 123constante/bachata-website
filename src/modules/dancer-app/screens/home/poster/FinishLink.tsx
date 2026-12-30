import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { flags } from '@/lib/featureFlags';
import { questionsHref } from '@/modules/setup-profile/questionOrder';
import { nextStepLine, progressCountEnabled } from '../../../api/nextStep';
import type { MyDancerEdit } from '../../../api/types';
import { useFirstQuestion } from '../../../api/useFirstQuestion';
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
