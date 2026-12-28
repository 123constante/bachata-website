import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { missingProfileFields } from '@/lib/profileCompletion';
import { orderedQuestions, questionsHref } from '@/modules/setup-profile/questionOrder';
import { readSkipped } from '@/modules/setup-profile/skippedQuestions';
import { readCapped } from '@/modules/setup-profile/useMoreQuestions';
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

function AskingLink({ profile, otherwise, className, children }: Props) {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: ['profile-things-left', user?.id ?? null], queryFn: readCapped, enabled: Boolean(user?.id),
    retry: false, networkMode: 'always', refetchOnWindowFocus: false, gcTime: 0,
  });
  const asked = data && orderedQuestions({ basics: missingProfileFields(profile), musts: data.more, extras: data.extras }, readSkipped(user?.id));
  const photoAlone = asked?.musts.length === 0 && asked.extras.length === 0 && asked.basics.length === 1 && asked.basics[0] === 'avatar_url';
  const any = asked && asked.basics.length + asked.musts.length + asked.extras.length > 0;
  return <Link className={className} to={any && !photoAlone ? questionsHref(DANCER_HOME) : otherwise}>{children}</Link>;
}
