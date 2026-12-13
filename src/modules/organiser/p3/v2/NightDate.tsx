import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { EventWorkspace } from '../../events/eventModel';
import type { WorkspaceDate } from '../../shared/seriesModel';
import { fullDate, WEEKDAY_NAMES } from '../../shared/dateWords';
import { commandErrorMessage } from '../../shared/selfServeErrors';
import { londonTodayKey } from '@/lib/londonDate';
import { flags } from '@/lib/featureFlags';
import { dateActions, moveNoticesOf, moveOutcomeCopy } from '../model';
import { DATE_COPY, KeyRing, PLAN, PlanStepError, seriesFactsOf, takenDays, useSendPlan } from '../data/dates';
import { MD, MoveDateSheet, peopleOf, type MoveReply } from './MoveDateSheet';
import './moveDate.css';

/**
 * Move this night's date (frames ev-d-move-*): the button, the sheet, then the done box with Undo.
 * Weekly nights only; one-off events move their date in WhenSheet. Flag off: nothing.
 */
export function NightDate({ ws, date }: { ws: EventWorkspace; date: WorkspaceDate; soldCount: number; onOpenTickets?: () => void }) {
  const send = useSendPlan(ws.series.id);
  const [, setParams] = useSearchParams();
  // Pin this night in ?night= BEFORE the write: the reload that follows a move can make another night the default, and the done box and Undo would vanish.
  const pinNight = (id: string) => setParams((p) => { const n = new URLSearchParams(p); n.set('night', id); return n; }, { replace: true, preventScrollReset: true });
  const ring = useRef(new KeyRing());
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<{ text: string; id: string; from: string; version: number | null } | null>(null);
  const [undoErr, setUndoErr] = useState<string | null>(null);
  const [undoBusy, setUndoBusy] = useState(false);
  if (!flags.organiserMatchEventPage || ws.series.format === 'one_off') return null;

  const today = londonTodayKey();
  // Move's reason (past, cancelled, festival, ended series) never reads the weekly rule, so no rule facts are built.
  const facts = { date: date.occurrence_date, state: date.lifecycle_status === 'cancelled' ? 'cancelled' as const : 'scheduled' as const, ruleDate: null, ownDetails: false };
  const reason = dateActions(seriesFactsOf(ws, today), facts, today).find((r) => r.action === 'move')?.reason ?? null;
  const errorWords = (e: unknown) => (e instanceof PlanStepError ? e.message : commandErrorMessage(e));

  const move = async (to: string, acknowledge: boolean): Promise<MoveReply> => {
    const plan = PLAN.move(date, to, acknowledge);
    pinNight(date.id);
    // A confirmed resend is a NEW write: never reuse the key of the refused one.
    try {
      const reply = await send(plan, ring.current.for(plan), ws.series.version);
      ring.current.forget(plan);
      const text = moveOutcomeCopy(moveNoticesOf(reply), DATE_COPY.done.move(fullDate(to, today))).done;
      setDone({ text, id: date.id, from: date.occurrence_date, version: typeof reply?.new_version === 'number' ? reply.new_version : null });
      setUndoErr(null);
      setOpen(false);
      return { ok: true, text };
    } catch (e) {
      const people = peopleOf(e);
      if (people) return { ok: false, error: null, people };
      return { ok: false, error: errorWords(e) };
    }
  };

  // The done box belongs to the night that moved; another night on screen never shows it or Undoes it.
  const shown = done && done.id === date.id ? done : null;
  const undo = async () => {
    if (!shown || undoBusy) return;
    setUndoBusy(true);
    setUndoErr(null);
    // Back to the old day at the date's NEW version, acknowledged: buyers were told the new day, so they are emailed again.
    const plan = PLAN.move({ ...date, id: done.id, version: done.version ?? date.version }, done.from, true);
    ring.current.forget(plan);
    pinNight(done.id);
    try {
      await send(plan, ring.current.for(plan), ws.series.version);
      ring.current.forget(plan);
      setDone(null);
    } catch (e) {
      setUndoErr(MD.undoFailed + errorWords(e));
    } finally { setUndoBusy(false); }
  };

  return (
    <div className="md-wrap" data-testid="night-date">
      {shown && (
        <>
          <div className="md-done" role="status" data-testid="md-done">{shown.text}</div>
          {undoErr && <p className="md-err" role="alert" data-testid="md-undo-error">{undoErr}</p>}
          <button type="button" className="md-ghost" disabled={undoBusy} data-testid="md-undo" onClick={() => void undo()}>{MD.undo}</button>
        </>
      )}
      {!shown && (
        <>
          <button type="button" className="md-open" disabled={!!reason} data-testid="md-open" onClick={() => setOpen(true)}>{MD.open}</button>
          {reason && <p className="md-reason" data-testid="md-reason">{reason}</p>}
        </>
      )}
      {open && !reason && (
        <MoveDateSheet today={today} current={date.occurrence_date} weekday={WEEKDAY_NAMES[new Date(`${date.occurrence_date}T00:00:00Z`).getUTCDay()]} taken={takenDays(ws)} onSend={move} onClose={() => setOpen(false)} />
      )}
    </div>
  );
}
