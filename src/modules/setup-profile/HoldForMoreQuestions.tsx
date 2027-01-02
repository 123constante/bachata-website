import { useContext, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ProfileGateContext, useAuth } from '@/hooks/useAuth';
import { useMoreQuestions, useMustFinish } from './useMoreQuestions';

/**
 * Around /finish-profile's redirect. The redirect leaves as soon as the gate's four are there; while must-answer
 * questions (or, right after sign-up, the others) are still to ask (or not known yet) it reads "loading" here, which it waits on.
 * FinishProfile itself leaves after the last question. No other page is held, and no gate changes.
 */
export function HoldForMoreQuestions({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const gate = useContext(ProfileGateContext);
  const [params] = useSearchParams();
  const complete = gate !== null && gate !== 'loading' && gate.status === 'complete';
  const more = useMoreQuestions(user?.id, complete, params.get('returnTo'));
  // A failed question read must not send a locked new account away: held, and FinishProfile offers "Try again".
  const must = useMustFinish(complete);
  const lockedOut = more.failed && (must.waiting || must.left);
  const hold = complete && (more.loading || lockedOut || more.missing.length + more.extras.length > 0);
  return <ProfileGateContext.Provider value={hold ? 'loading' : gate}>{children}</ProfileGateContext.Provider>;
}
