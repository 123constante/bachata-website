import { useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { MoreQuestionsFlow } from '@/modules/setup-profile/MoreQuestionsFlow';
import { useMoreQuestions } from '@/modules/setup-profile/useMoreQuestions';
import { myDancerEditKey } from '../../api/useMyDancerEdit';

/** A read slower than this lets the person carry on. */
const READ_CAP_MS = 6000;
const UNWIND_CAP_MS = 500;

export type MoreBeforeLeavingProps = { onOver: (over: true) => void; loading: ReactNode };

/** The history entries the questions added on top of /app/welcome (MoreQuestionsFlow's `smq`). */
const addedEntries = (): number => {
  const smq = (window.history.state as { smq?: unknown } | null)?.smq;
  return typeof smq === 'number' ? smq + 1 : 0;
};

/** The three questions over the whole screen, only what is missing. Done, Not now and a failed or slow read all end in onOver. */
export const MoreBeforeLeaving = ({ onOver, loading }: MoreBeforeLeavingProps) => {
  const { user } = useAuth();
  const userId = user?.id;
  const qc = useQueryClient();
  const more = useMoreQuestions(userId, true);
  const [closed, setClosed] = useState(false);
  const close = () => setClosed(true);
  const reading = more.loading;

  useEffect(() => {
    if (!reading) return;
    const t = setTimeout(() => setClosed(true), READ_CAP_MS);
    return () => clearTimeout(t);
  }, [reading]);

  const over = closed || (!reading && more.missing.length === 0);
  useEffect(() => {
    if (!over) return;
    // Home reads the new answers on its next visit; nothing re-reads under this screen.
    void qc.invalidateQueries({ queryKey: myDancerEditKey(userId), refetchType: 'none' });
    const added = addedEntries();
    if (added === 0) { onOver(true); return; }
    // Take the questions' entries away first, so browser Back from the end never re-opens onboarding (M10/M24).
    const finish = () => onOver(true);
    const t = setTimeout(finish, UNWIND_CAP_MS);
    window.addEventListener('popstate', finish, { once: true });
    window.history.go(-added);
    return () => { clearTimeout(t); window.removeEventListener('popstate', finish); };
  }, [over, onOver, qc, userId]);

  if (over || reading) return <>{loading}</>;
  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-[#f2eadb]" data-testid="onboarding-more">
      <MoreQuestionsFlow missing={more.missing} before={0} onDone={close} onLeave={close} />
    </div>
  );
};
