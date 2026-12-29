// The admin's archived event with its real data and restore. The drawn part is ArchivedAdmin.tsx.
import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { londonTodayKey } from '@/lib/londonDate';
import type { EventWorkspace } from '../../events/eventModel';
import { fetchOrganiserPages } from '../../events/programmeSeriesApi';
import { fullDate } from '../../shared/dateWords';
import { fetchCanRestore, restoreEndedSeries } from '../../shared/selfServeApi';
import { newIdempotencyKey } from '../../shared/seriesCommands';
import { commandErrorMessage } from '../../shared/selfServeErrors';
import { eventPageOf } from '../data/eventPage';
import { RetryButton, StateCard } from '../screens/parts';
import { ArchivedAdmin, type RestoreStep } from './ArchivedAdmin';
import { saveFailure } from './saveFailure';
import { useReloadWorkspace } from './useReloadWorkspace';

type TodaySession = 'ran' | 'not_running';

/** `onHold`: keep this screen up once the restore lands, so the result can be read. */
export function ArchivedControl({ ws, place, onHold }: { ws: EventWorkspace; place: string | null; onHold: (hold: boolean) => void }) {
  const today = londonTodayKey();
  const [step, setStep] = useState<RestoreStep>({ kind: 'closed' });
  const reload = useReloadWorkspace(ws.series.id);
  const can = useQuery({ queryKey: ['series-can-restore', ws.series.id], queryFn: () => fetchCanRestore(ws.series.id) });
  const ids = ws.organiserIds;
  const pages = useQuery({ queryKey: ['org-organiser-pages', ...ids], queryFn: () => fetchOrganiserPages(ids), enabled: ids.length > 0 });
  const names = (pages.data ?? []).map((p) => p.name);
  const who = ids.length === 0 ? 'No organiser' : names.length === 0 ? '' : names.length === 1 ? names[0] : `${names[0]} +${names.length - 1}`;
  const todaySession = useRef<TodaySession | null>(null);
  const key = useRef<{ answer: TodaySession | null; key: string } | null>(null);
  const going = useRef(false);

  if (can.isPending) return <StateCard title="Loading the event&hellip;" testId="p3-event-loading">This takes a second.</StateCard>;
  if (can.isError && !can.data && step.kind === 'closed') {
    return (
      <StateCard title="We couldn&rsquo;t load this event" testId="p3-event-error">
        <p>Check your connection, then try again.</p>
        <RetryButton onClick={() => void can.refetch()} />
      </StateCard>
    );
  }

  const answer = (next: RestoreStep) => setStep((s) => (s.kind === 'closed' ? s : next));
  const hasToday = ws.dates.some((d) => d.occurrence_date === today && d.lifecycle_status !== 'cancelled');

  const restore = async (ran: boolean | null) => {
    if (going.current) return;
    if (ran !== null) todaySession.current = ran ? 'ran' : 'not_running';
    else if (hasToday && !todaySession.current) { setStep({ kind: 'today' }); return; }
    going.current = true;
    const sent = todaySession.current;
    // A retry of the same answer is the same write; another answer is another one.
    if (key.current?.answer !== sent || !key.current) key.current = { answer: sent, key: newIdempotencyKey() };
    setStep({ kind: 'confirm', busy: true });
    onHold(true);
    try {
      const r = await restoreEndedSeries(ws.series.id, ws.series.version, sent, key.current.key);
      await reload();
      setStep({ kind: 'done', result: { lastNight: r.lastNight ? fullDate(r.lastNight, today) : 'not known', happened: r.happened, neverRan: r.neverRan, comingCancelled: r.comingCancelled } });
    } catch (e) {
      onHold(false);
      const why = saveFailure(e);
      if (why.kind === 'retry') answer({ kind: 'confirm', failed: why.failed, reload: why.reload });
      else {
        key.current = null;
        // A date became today since the screen was read: ask, then send again.
        if (/today_session_required/.test(String((e as { message?: unknown }).message))) { await reload(); answer({ kind: 'today' }); }
        // The server words "no night to prove" the same way for ending; on a restore it reads differently.
        else if (/has no night this platform can evidence/.test(String((e as { message?: unknown }).message))) answer({ kind: 'refused', why: 'No past date can be proved, so it cannot be restored.' });
        else answer({ kind: 'refused', why: commandErrorMessage(e) });
      }
    } finally {
      going.current = false;
    }
  };

  const reread = async () => {
    key.current = null;
    setStep({ kind: 'confirm', busy: true });
    await Promise.all([reload(), can.refetch()]);
    answer({ kind: 'confirm' });
  };

  const change = (next: RestoreStep) => {
    // Not closed mid-save: its answer, a failure most of all, has to be seen.
    if (going.current) return;
    if (next.kind === 'closed') {
      todaySession.current = null;
      if (step.kind === 'done') onHold(false);
    }
    setStep(next);
  };

  return (
    <ArchivedAdmin v={eventPageOf(ws, today)} ws={ws} who={who} place={place} canRestore={step.kind === 'done' || can.data === true}
      step={step} onStep={change} onRestore={(ran) => void restore(ran)} onReload={() => void reread()} />
  );
}
