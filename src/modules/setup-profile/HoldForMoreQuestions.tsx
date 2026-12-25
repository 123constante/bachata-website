import { useContext, type ReactNode } from 'react';
import { ProfileGateContext, useAuth } from '@/hooks/useAuth';
import { useMoreQuestions } from './useMoreQuestions';

/**
 * Around /finish-profile's redirect. The redirect leaves as soon as the gate's four are there; while nationality,
 * languages or start year are still to ask (or not known yet) it reads "loading" here, which it waits on.
 * FinishProfile itself leaves after the last question or Not now. No other page is held, and no gate changes.
 */
export function HoldForMoreQuestions({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const gate = useContext(ProfileGateContext);
  const complete = gate !== null && gate !== 'loading' && gate.status === 'complete';
  const more = useMoreQuestions(user?.id, complete);
  const hold = complete && (more.loading || more.missing.length > 0);
  return <ProfileGateContext.Provider value={hold ? 'loading' : gate}>{children}</ProfileGateContext.Provider>;
}
