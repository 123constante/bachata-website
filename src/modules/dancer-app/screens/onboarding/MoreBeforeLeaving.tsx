import { useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { MoreQuestionsFlow } from '@/modules/setup-profile/MoreQuestionsFlow';
import { useMoreQuestions } from '@/modules/setup-profile/useMoreQuestions';
import { myDancerEditKey } from '../../api/useMyDancerEdit';

/** A read slower than this lets the person carry on. */
const READ_CAP_MS = 6000;
const UNWIND_CAP_MS = 500;

export type MoreBeforeLeavingProps = { onOver: (finished: boolean) => void; target: string | null; mustsOnly: boolean; loading: ReactNode; /** Questions already answered in this visit ("5 of 7"). */ before?: number; /** The skippable ones for every member, not only right after sign-up. */ everyExtra?: boolean; /** Told of a failed or slow read (steady identity). Left out: the person carries on. */ onFailed?: () => void };

/** The history entries the questions added on top of /app/welcome (MoreQuestionsFlow's `smq`). */
const addedEntries = (): number => {
  const smq = (window.history.state as { smq?: unknown } | null)?.smq;
  return typeof smq === 'number' ? smq + 1 : 0;
};

/** The questions over the whole screen, only what is missing. Done, Back on the first one and a failed or slow read all end in onOver. */
export const MoreBeforeLeaving = ({ onOver, target, mustsOnly, loading, before = 0, everyExtra = false, onFailed }: MoreBeforeLeavingProps) => {
  const { user } = useAuth();
  const userId = user?.id;
  const qc = useQueryClient();
  const more = useMoreQuestions(userId, true, target, !everyExtra);
  const extras = mustsOnly ? [] : more.extras;
  const [closed, setClosed] = useState(false);
  const [finished, setFinished] = useState(true);
  const leave = (done: boolean) => { setFinished(done); setClosed(true); };
  const reading = more.loading;

  useEffect(() => {
    if (!reading) return;
    const t = setTimeout(() => (onFailed ? onFailed() : setClosed(true)), READ_CAP_MS);
    return () => clearTimeout(t);
  }, [reading, onFailed]);
  const lost = Boolean(onFailed) && more.failed;
  useEffect(() => {
    if (lost) onFailed?.();
  }, [lost, onFailed]);

  const over = closed || (!reading && !lost && more.missing.length + extras.length === 0);
  useEffect(() => {
    if (!over) return;
    // Home reads the new answers on its next visit; nothing re-reads under this screen.
    void qc.invalidateQueries({ queryKey: myDancerEditKey(userId), refetchType: 'none' });
    const added = addedEntries();
    if (added === 0) { onOver(finished); return; }
    // Take the questions' entries away first, so browser Back from the end never re-opens onboarding (M10/M24).
    const finish = () => onOver(finished);
    const t = setTimeout(finish, UNWIND_CAP_MS);
    window.addEventListener('popstate', finish, { once: true });
    window.history.go(-added);
    return () => { clearTimeout(t); window.removeEventListener('popstate', finish); };
  }, [over, finished, onOver, qc, userId]);

  if (over || reading || lost) return <>{loading}</>;
  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-[#f2eadb]" data-testid="onboarding-more">
      <MoreQuestionsFlow missing={more.missing} extras={extras} before={before} onDone={() => leave(true)} onLeave={leave} />
    </div>
  );
};
