import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import type { MyDancerEdit } from '../../api/types';
import { myDancerEditKey } from '../../api/useMyDancerEdit';
import { Message } from '../cream/Signup';
import { creamCard } from './modelV3';
import { CreamPage } from './PosterSteps';

type Props = { firstName: string; /** Empty = the list could not be read. */ left: string[]; onStep: () => void; onNotNow: () => void };

/** First screen after the reminder email's button, with an unfinished profile. */
export const WelcomeBack = ({ firstName, left, onStep, onNotNow }: Props) => {
  // The caller has just read the profile: the badge shows that copy, and never reads it again.
  const { user } = useAuth();
  const profile = useQueryClient().getQueryData<MyDancerEdit>(myDancerEditKey(user?.id));
  const card = profile ? { ...creamCard(profile), name: firstName } : { name: firstName, line: '' };
  const rest = left.length === 1 && left[0] === 'your photo' ? 'Only your photo is left.' : left.length === 0 ? 'A few questions are left.' : `About 2 minutes. Left: ${left.join(', ')}.`;
  return (
    <div data-testid="welcome-back" className="mx-auto max-w-[520px]">
      <CreamPage tags={{ '.foot > .btn': { 'data-testid': 'welcome-step' }, '.foot > .link': { 'data-testid': 'welcome-not-now' } }}>
        <Message card={card} title="Welcome back" sub={`Your answers are saved. ${rest}`} main="Carry on where I was" onMain={onStep} quiet="Not now" onQuiet={onNotNow} />
      </CreamPage>
    </div>
  );
};
