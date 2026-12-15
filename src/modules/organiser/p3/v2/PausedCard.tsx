import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { EventWorkspace } from '../../events/eventModel';
import { eventWorkspaceQueryKey } from '../../shared/runCommands';
import { setBackOnCommand } from '../../shared/seriesCommands';
import { londonTodayKey } from '@/lib/londonDate';
import { mapPauseError } from '../data/pauseError';
import { PauseUntilSheet } from './EventStatusSheets';
import { PAUSED_CARD, pauseNights, shortDay } from './eventStatusModel';
import type { OnSave } from './WhenSheet';
import type { WriteStep } from './editorModel';
import './eventStatus.css';

const P = PAUSED_CARD;

/**
 * Paused card on the Every tab (flag pauseUntil, paused weekly series): "Back on <day>" from ws.backOn or the Not sure yet
 * line, Resume now, Change the date (W2's picker; ONE series.set_back_on). `keep` = arrived from the email's Keep link: nothing is
 * written, the card shows highlighted. `openPicker` = the email's Push back link opens the picker once.
 */
export function PausedCard({ ws, saveNow, onResume, resuming, onSeeDates, keep = false, openPicker = false, onParamUsed }: {
  ws: EventWorkspace; saveNow: OnSave; onResume: () => void; resuming?: boolean; onSeeDates?: () => void;
  keep?: boolean; openPicker?: boolean; onParamUsed?: () => void;
}) {
  const qc = useQueryClient();
  const s = ws.series;
  // Latched at mount: EditorV2 clears the URL param right after, the card keeps its look.
  const [kept] = useState(keep);
  const [open, setOpen] = useState(openPicker);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState<{ text: string; network: boolean } | null>(null);
  const [gone, setGone] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const today = londonTodayKey();
  const nights = pauseNights(ws.dates, s.removed_dates ?? [], today);
  const long = ws.backOn ? shortDay(ws.backOn) : null;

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
      const step: WriteStep = { part: 'Back on', target: 'series', id: s.id, version: s.version, command: setBackOnCommand(b), order: 1 };
      const r = await saveNow([step], [], b ? P.changed(shortDay(b)) : P.cleared, { noUndo: true });
      if (r.ok) { setOpen(false); return; }
      const raw = r.raw ?? { text: '', network: false };
      if (!raw.network && mapPauseError(raw.text).kind === 'notPaused') {
        // The event is not paused any more (resumed elsewhere): refresh the page, never show raw text.
        setOpen(false);
        setGone(true);
        void qc.invalidateQueries({ queryKey: eventWorkspaceQueryKey(s.id) });
        return;
      }
      setFail(raw);
    } finally { setBusy(false); }
  };

  return (
    <div className="grp" data-testid="paused-card" ref={ref}>
      <div className="card pu-paused">
        <div className="pp-target" data-testid="paused-target" data-kept={kept ? 'true' : 'false'}>
          <b data-testid="paused-head">{long ? P.head(long) : P.headNoDate}</b>
          <p>{long ? P.auto : P.noDateLine}</p>
        </div>
        {kept && <p className="pp-kept" role="status" data-testid="paused-kept">{P.kept}</p>}
        {gone && <p className="pp-sub" role="status" data-testid="paused-gone">{P.gone}</p>}
        <button type="button" className="pp-btn pp-go" data-testid="paused-resume" disabled={!!resuming} onClick={onResume}>{resuming ? P.resuming : P.resume}</button>
        <button type="button" className="pp-btn" data-testid="paused-change" onClick={() => { setFail(null); setOpen(true); }}>{P.change}</button>
      </div>
      {open && (
        <PauseUntilSheet change name={s.name ?? ''} nights={nights} today={today} busy={busy} failure={fail} onClose={() => { setOpen(false); setFail(null); }}
          onConfirm={(b) => void change(b)} onClearFailure={() => setFail(null)} onSeeDates={() => { setOpen(false); onSeeDates?.(); }} />
      )}
    </div>
  );
}
