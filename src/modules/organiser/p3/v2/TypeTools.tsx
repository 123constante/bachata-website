// Stop repeating: the admin ticks the coming dates that stay.
import { useState } from 'react';
import { fullDate } from '../../shared/dateWords';
import type { EventWorkspace } from '../../events/eventModel';
import { V2Sheet } from './V2Sheet';
import './cancelSheets.css';
import './adminBar.css';

export interface ToolResult { ok: boolean; error: string | null }

type Night = EventWorkspace['dates'][number];
const bookedOf = (d: Night) => (d.tickets_sold ?? 0) + (d.going ?? 0) + (d.guest_list ?? 0);
const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'} booked`;
const coming = (ws: EventWorkspace, today: string) => ws.dates.filter((d) => d.occurrence_date >= today && d.lifecycle_status !== 'cancelled');

/** "12 people booked on 3 coming dates.", or null when nobody is. */
export function bookedLine(ws: EventWorkspace, today: string): string | null {
  const nights = coming(ws, today).filter((d) => bookedOf(d) > 0);
  if (!nights.length) return null;
  return `${people(nights.reduce((n, d) => n + bookedOf(d), 0))} on ${nights.length} coming ${nights.length === 1 ? 'date' : 'dates'}.`;
}

export function StopRepeatSheet({ ws, today, onClose, onStop }: {
  ws: EventWorkspace; today: string; onClose: () => void;
  onStop: (keepIds: string[]) => Promise<ToolResult>;
}) {
  // The server never takes off a date that is today, so only later dates can be unticked.
  const nights = coming(ws, today).filter((d) => d.occurrence_date > today);
  // The read holds the newest 100 dates. When all of them are still to come, nearer ones may be missing, and the server would take those off.
  const unseen = ws.hasMore && ws.dates.every((d) => d.occurrence_date > today);
  const [dropped, setDropped] = useState<ReadonlySet<string>>(new Set());
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const gone = nights.filter((d) => dropped.has(d.id));
  const goneBooked = gone.filter((d) => bookedOf(d) > 0);
  const booked = bookedLine(ws, today);

  const go = async () => {
    setBusy(true);
    setProblem(null);
    const r = await onStop(nights.filter((d) => !dropped.has(d.id)).map((d) => d.id));
    setBusy(false);
    if (r.ok) onClose();
    else setProblem(r.error);
  };

  return (
    <V2Sheet open title="Stop repeating" onClose={onClose} closeWord="Close" className="cn1 stop-sheet">
      {booked && <p className="cn1-note" data-testid="stop-booked-count">{booked}</p>}
      <p className="stop-note">Ticked dates stay. After this you add new dates one by one.</p>
      {unseen && <p className="cn1-note" data-testid="stop-unseen">This event has too many coming dates to list here, so it cannot stop repeating from this page.</p>}
      {nights.length === 0 && <p className="stop-note">No dates are coming up, so none come off.</p>}
      <div className="stop-checks" role="group" aria-label="Dates to keep">
        {nights.map((d) => (
          <label key={d.id} className="stop-check">
            <input type="checkbox" checked={!dropped.has(d.id)} data-testid="stop-keep" onChange={() => setDropped((old) => {
              const n = new Set(old);
              if (n.has(d.id)) n.delete(d.id); else n.add(d.id);
              return n;
            })} />
            <span>{fullDate(d.occurrence_date, today)}</span>
            {bookedOf(d) > 0 && <em>{people(bookedOf(d))}</em>}
          </label>
        ))}
      </div>
      <p className={gone.length ? 'cn1-note' : 'stop-note'} data-testid="stop-count">{gone.length ? `${gone.length} ${gone.length === 1 ? 'date comes' : 'dates come'} off.` : 'Every coming date stays.'}</p>
      {goneBooked.length > 0 && (
        <p className="cn1-note" data-testid="stop-booked">{goneBooked.map((d) => fullDate(d.occurrence_date, today)).join(', ')} {goneBooked.length === 1 ? 'has' : 'have'} bookings. {goneBooked.length === 1 ? 'It is' : 'They are'} cancelled, not removed.</p>
      )}
      {problem && <p className="cn1-err" role="alert" data-testid="evs-error">{problem}</p>}
      <button type="button" className="cn1-main" data-testid="stop-go" disabled={busy || unseen} onClick={() => void go()}>Stop repeating</button>
    </V2Sheet>
  );
}
