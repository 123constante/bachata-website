import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { EventWorkspace } from '../../events/eventModel';
import { eventWorkspaceQueryKey } from '../../shared/runCommands';
import { setBackOnCommand } from '../../shared/seriesCommands';
import { londonTodayKey } from '@/lib/londonDate';
import { mapPauseError, pauseRanNothing } from '../data/pauseError';
import { DayTicketOrders, PauseUntilSheet, canOpenDayOrders } from './EventStatusSheets';
import { PAUSED_CARD, allNightsCancelled, dayMonth, longDay, pauseNights, pausedEveryLine } from './eventStatusModel';
import { upcomingOf } from './editorModel';
import { isDraftEvent } from './GoLiveBar';
import type { OnSave } from './WhenSheet';
import type { WriteStep } from './editorModel';
import './eventStatus.css';

const P = PAUSED_CARD;

/** ONE condition for "the paused card is on screen" (flag on, paused, not a draft, not every coming night cancelled): EveryBody and EditorV2 both read it. */
export function pausedCardShows(ws: EventWorkspace, today: string, flagOn: boolean): boolean {
  const s = ws.series;
  if (!flagOn || s.lifecycle_status !== 'paused' || isDraftEvent(ws)) return false;
  return !allNightsCancelled(upcomingOf(ws.dates ?? [], today));
}

/**
 * Paused card on the Every tab (flag pauseUntil, paused weekly series): "Back on <day>" from ws.backOn or the Not sure yet
 * line, Resume now, Change the date (W2's picker; ONE series.set_back_on). `keep` = arrived from the email's Keep link: nothing is
 * written, the card shows highlighted. `openPicker` = the email's Push back link opens the picker once. A lost answer keeps the
 * command's idempotency key for the retry (saveNow's hold); a definite refusal drops it (W8a, pauseRanNothing).
 */
export function PausedCard({ ws, saveNow, onResume, resuming, onSeeDates, keep = false, openPicker = false, onParamUsed, onNotPaused }: {
  ws: EventWorkspace; saveNow: OnSave; onResume: () => void; resuming?: boolean; onSeeDates?: () => void;
  keep?: boolean; openPicker?: boolean; onParamUsed?: () => void;
  /** The server says the event is not paused any more: the PAGE shows the words (this card unmounts after the refresh). */
  onNotPaused?: () => void;
}) {
  const qc = useQueryClient();
  const s = ws.series;
  // Latched at mount: EditorV2 clears the URL param right after, the card keeps its look.
  const [kept] = useState(keep);
  const [open, setOpen] = useState(openPicker);
  /** Push back (email link): only dates AFTER the current back-on date are offered. Change the date offers every coming night. */
  const [push, setPush] = useState(openPicker);
  const [busy, setBusy] = useState(false);
  /** W8b fix 2: a day-tickets-only blocked row opens the orders list (its refund sheet) over this page. */
  const [dayOrders, setDayOrders] = useState(false);
  const [fail, setFail] = useState<{ text: string; network: boolean } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const today = londonTodayKey();
  const allNights = pauseNights(ws.dates, s.removed_dates ?? [], today);
  const nights = push && ws.backOn && allNights ? allNights.filter((n) => n > ws.backOn!) : allNights;
  const long = ws.backOn ? longDay(ws.backOn, today) : null;

  // The email params act once, then EditorV2 clears them.
  useEffect(() => {
    if (kept) ref.current?.scrollIntoView?.({ block: 'center' });
    if (keep || openPicker) onParamUsed?.();
  }, [keep, openPicker]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = async (b: string | null) => {
    if (busy) return;
    setBusy(true);
    setFail(null);
    try {
      const step: WriteStep = { part: 'Back on', target: 'series', id: s.id, version: s.version, command: setBackOnCommand(b, push ? { afterCurrent: true } : undefined), order: 1 };
      const r = await saveNow([step], [], b ? P.changed(longDay(b, today)) : P.cleared, { noUndo: true, ranNothing: pauseRanNothing });
      if (r.ok) { setOpen(false); return; }
      const raw = r.raw ?? { text: '', network: false };
      if (!raw.network && mapPauseError(raw.text).kind === 'notPaused') {
        // The event is not paused any more (resumed elsewhere): refresh the page, never show raw text.
        setOpen(false);
        onNotPaused?.();
        void qc.invalidateQueries({ queryKey: eventWorkspaceQueryKey(s.id) });
        return;
      }
      setFail(raw);
    } finally { setBusy(false); }
  };

  const openIt = (pushBack: boolean) => { setFail(null); setPush(pushBack); setOpen(true); };
  return (
    <div className="grp" data-testid="paused-card" ref={ref}>
      <section className="pu-paused">
        <div data-testid="paused-header">
          <b style={{ display: 'block', fontSize: '17px', lineHeight: '22px' }}>{s.name ?? ''}</b>
          <p className="pp-sub" data-testid="paused-every">{pausedEveryLine(s)}</p>
        </div>
        {long ? (
          <div className="pp-target" data-testid="paused-target" data-kept={kept ? 'true' : 'false'}>
            <b data-testid="paused-head">{P.head(long)}</b>
            <p>{P.auto}</p>
          </div>
        ) : (
          <div className="pp-card" data-testid="paused-target" data-kept={kept ? 'true' : 'false'}>
            <p className="pp-sub" data-testid="paused-head">{P.noDate(ws.pausedOn ? dayMonth(ws.pausedOn) : null)}{' '}
              <button type="button" className="pp-link" data-testid="paused-add-date" onClick={() => openIt(false)}>{P.addDate}</button></p>
          </div>
        )}
        <button type="button" className="pp-btn pp-go" data-testid="paused-resume" disabled={!!resuming} onClick={onResume}>{resuming ? P.resuming : P.resume}</button>
        <button type="button" className="pp-btn" data-testid="paused-change" onClick={() => openIt(false)}>{P.change}</button>
      </section>
      {open && (
        <PauseUntilSheet change name={s.name ?? ''} nights={nights} today={today} pickFrom={push ? ws.backOn : null} busy={busy} failure={fail} onClose={() => { setOpen(false); setFail(null); }}
          onConfirm={(b) => void change(b)} onClearFailure={() => setFail(null)} onSeeDates={() => { setOpen(false); onSeeDates?.(); }}
          onSeeTickets={canOpenDayOrders() ? () => { setOpen(false); setDayOrders(true); } : undefined} />
      )}
      {dayOrders && <DayTicketOrders seriesId={s.id} onClose={() => setDayOrders(false)} />}
    </div>
  );
}
