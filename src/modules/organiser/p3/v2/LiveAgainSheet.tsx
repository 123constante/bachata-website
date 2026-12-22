import { useState } from 'react';
import { fullDate } from '../../shared/dateWords';
import { Sheet } from '../screens/Sheet';
import { V2 } from './copy';
import './liveAgainSheet.css';

const E = V2.every;

/** One coming cancelled date and how its own cancel reason read: pending, failed, or read (null = none given). */
export interface LiveAgainRow { id: string; date: string; reason: { state: 'pending' | 'error' | 'ok'; text: string | null } }

function reasonWords(r: LiveAgainRow['reason']): string {
  if (r.state === 'pending') return E.pickReadingOne;
  if (r.state === 'error') return E.pickUnread;
  // a weekly date cancelled on its own is saved with the label "No reason"
  return r.text && r.text !== 'No reason' ? E.cancelledReason(r.text) : E.pickNoReason;
}

/**
 * Make it live again with two or more cancelled coming dates: the organiser picks which come back. Every row starts
 * ticked; an unticked one stays cancelled. While saving everything is locked (Close and the scrim too). Rows are the
 * dates still cancelled, so after a part-way save only the rest show, with the ticks they had.
 */
export function LiveAgainSheet({ rows, today, busy, error, onBring, onClose }: {
  rows: readonly LiveAgainRow[]; today: string; busy: boolean; error: string | null; onBring: (ids: string[]) => void; onClose: () => void;
}) {
  // the UNticked ids, so a date that stays listed keeps its tick across a refetch
  const [off, setOff] = useState<ReadonlySet<string>>(() => new Set());
  const on = rows.filter((r) => !off.has(r.id));
  const reading = rows.some((r) => r.reason.state === 'pending');
  const all = on.length === rows.length;
  const toggle = (id: string) => setOff((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <Sheet title={E.pickTitle} onClose={onClose} locked={busy} className="lva-sheet">
      <p className="lva-note">{E.pickNote}</p>
      <div className="lva-tools">
        <span className="lva-note">{E.pickCount(on.length, rows.length)}</span>
        <button type="button" className="p3-link lva-link" disabled={busy} onClick={() => setOff(all ? new Set(rows.map((r) => r.id)) : new Set())}>
          {all ? E.pickUntickAll : E.pickTickAll}
        </button>
      </div>
      <div className="p3-checks lva-checks">
        {rows.map((r) => (
          <label key={r.id} className="p3-check lva-check">
            <input type="checkbox" checked={!off.has(r.id)} disabled={busy} onChange={() => toggle(r.id)} />
            <span>{fullDate(r.date, today)}<small>{reasonWords(r.reason)}</small></span>
          </label>
        ))}
      </div>
      <div className="lva-foot">
        {error && <p className="p3-error" role="alert">{error}</p>}
        {on.length === 0 && <p className="lva-note">{E.pickNone}</p>}
        <button type="button" className="p3-btn lva-go" data-testid="lva-go" disabled={busy || reading || on.length === 0}
          onClick={() => onBring(on.map((r) => r.id))}>
          {busy ? E.pickSaving : reading ? E.pickReading : E.pickGo(on.length)}
        </button>
      </div>
    </Sheet>
  );
}
