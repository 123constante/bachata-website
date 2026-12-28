// Type of event, Stop repeating and Number of classes.
// Presentational: what each sends is passed in (onChange, onStop, onSave); without it the answer is "Not saved".
import { useState } from 'react';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { fullDate } from '../../shared/dateWords';
import type { EventWorkspace } from '../../events/eventModel';
import { V2Sheet } from './V2Sheet';
import { shortLabel } from './whenModel';
import './cancelSheets.css';
import './datesSheet.css';

export type EventKind = 'once' | 'repeats' | 'course' | 'festival';
export const KIND_WORD: Record<EventKind, string> = { once: 'One night', repeats: 'Repeats', course: 'Course', festival: 'Festival' };

export interface ToolResult { ok: boolean; error: string | null }
const notSaved = async (): Promise<ToolResult> => ({ ok: false, error: 'Not saved. Your choices are still here.' });

type Night = EventWorkspace['dates'][number];
const bookedOf = (d: Night) => (d.tickets_sold ?? 0) + (d.going ?? 0) + (d.guest_list ?? 0);
const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'} booked`;
const coming = (ws: EventWorkspace, today: string) => (ws.dates ?? []).filter((d) => d.occurrence_date >= today && d.lifecycle_status !== 'cancelled');

export function kindOfEvent(ws: EventWorkspace): EventKind {
  const f = ws.series.format;
  if (f === 'course' || f === 'festival') return f;
  return ws.series.recurrence_rule || (ws.dates ?? []).length > 1 ? 'repeats' : 'once';
}

export function KindSheet({ ws, today, onClose, onChange }: {
  ws: EventWorkspace; today: string; onClose: () => void;
  onChange?: (to: EventKind, keep: string | null, classes: number | null) => Promise<ToolResult>;
}) {
  const now = kindOfEvent(ws);
  const { isAdmin: admin } = useIsAdmin();
  const [to, setTo] = useState<EventKind | null>(null);
  const [keep, setKeep] = useState<string | null>(null);
  const [classes, setClasses] = useState('6');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nights = coming(ws, today);
  const kinds = (['once', 'repeats', 'course', 'festival'] as const).filter((k) => k !== now && (admin || (k !== 'festival' && now !== 'festival')));
  const live = ws.series.lifecycle_status === 'live' || ws.series.lifecycle_status === 'paused';
  const needRule = to === 'course' && live && !ws.series.recurrence_rule;
  const pickNight = to === 'once' && nights.length > 1;
  const gone = nights.filter((d) => d.id !== keep);
  const goneBooked = gone.filter((d) => bookedOf(d) > 0);

  const lost: string[] = [];
  if (to === 'once') {
    lost.push('It stops repeating.');
    if (pickNight && keep) lost.push(`${gone.length} other ${gone.length === 1 ? 'date is' : 'dates are'} cancelled.`);
  }
  if (to === 'festival') lost.push('It stops repeating.', 'A festival is set up by days. Your classes and parties become Day 1.');
  if (to === 'repeats') lost.push(now === 'course' ? 'It stops being a course with a set number of classes.' : 'Next, choose how often it repeats.');
  if (to === 'course') lost.push('People book the whole course.', 'It ends after the last class.');
  lost.push('Dates that have passed stay as they are.');

  const go = async () => {
    if (!to) return;
    setBusy(true);
    setProblem(null);
    const r = await (onChange ? onChange(to, keep, to === 'course' ? Number(classes) : null) : notSaved());
    setBusy(false);
    if (r.ok) onClose();
    else setProblem(r.error);
  };

  return (
    <V2Sheet open title="Type of event" onClose={onClose} closeWord="Close" className="cn1">
      <p className="dt-note">Now: {KIND_WORD[now]}. Nothing changes until you tap the dark button.</p>
      <div className="tt-list" role="group" aria-label="Change to">
        {kinds.map((k) => (
          <button key={k} type="button" className="tt-pick" aria-pressed={to === k} data-testid={`kind-${k}`} onClick={() => { setTo(k); setProblem(null); }}>{KIND_WORD[k]}</button>
        ))}
      </div>
      {!admin && <p className="dt-note">For a festival, ask the Bachata Calendar team.</p>}
      {needRule && <p className="cn1-err" role="alert">Set how often it repeats first, then make it a course.</p>}
      {to && !needRule && (
        <>
          {pickNight && (
            <div className="tt-list" role="group" aria-label="Which date stays?">
              <p className="tt-head">Which date stays?</p>
              {nights.map((d) => (
                <button key={d.id} type="button" className="tt-pick" aria-pressed={keep === d.id} data-testid="kind-keep" onClick={() => setKeep(d.id)}>
                  {shortLabel(d.occurrence_date)}{bookedOf(d) > 0 && <span>{people(bookedOf(d))}</span>}
                </button>
              ))}
            </div>
          )}
          {to === 'course' && (
            <label className="dt-days">How many classes?
              <input type="number" inputMode="numeric" min={2} max={30} value={classes} onChange={(e) => setClasses(e.target.value)} data-testid="kind-classes" />
            </label>
          )}
          <div className="tt-lost" data-testid="kind-lost">
            <p className="tt-head">What changes</p>
            <ul>{lost.map((l) => <li key={l}>{l}</li>)}</ul>
          </div>
          {pickNight && keep && goneBooked.length > 0 && (
            <p className="cn1-note" data-testid="kind-booked">{people(goneBooked.reduce((n, d) => n + bookedOf(d), 0))} on {goneBooked.map((d) => shortLabel(d.occurrence_date)).join(', ')}. {goneBooked.length === 1 ? 'That date is' : 'Those dates are'} cancelled.</p>
          )}
          {problem && <p className="cn1-err" role="alert">{problem}</p>}
          <button type="button" className="cn1-main" data-testid="kind-go" disabled={busy || (pickNight && !keep) || (to === 'course' && Number(classes) < 2)} onClick={() => void go()}>Change to {KIND_WORD[to]}</button>
        </>
      )}
    </V2Sheet>
  );
}

export function StopRepeatSheet({ ws, today, onClose, onStop }: {
  ws: EventWorkspace; today: string; onClose: () => void;
  onStop?: (keepIds: string[], reason: string) => Promise<ToolResult>;
}) {
  const nights = coming(ws, today);
  const [kept, setKept] = useState<ReadonlySet<string>>(() => new Set(nights.map((d) => d.id)));
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const course = ws.series.format === 'course' && (ws.series.lifecycle_status === 'live' || ws.series.lifecycle_status === 'paused');
  const gone = nights.filter((d) => !kept.has(d.id));
  const goneBooked = gone.filter((d) => bookedOf(d) > 0);

  const go = async () => {
    setBusy(true);
    setProblem(null);
    const r = await (onStop ? onStop([...kept], reason.trim()) : notSaved());
    setBusy(false);
    if (r.ok) onClose();
    else setProblem(r.error);
  };

  if (course) {
    return (
      <V2Sheet open title="Stop repeating" onClose={onClose} closeWord="Close" className="cn1">
        <p className="dt-note">A course that is live or paused cannot stop repeating. Cancel or move its classes instead.</p>
      </V2Sheet>
    );
  }
  return (
    <V2Sheet open title="Stop repeating" onClose={onClose} closeWord="Close" className="cn1">
      <p className="dt-note">Ticked dates stay. After this you add new dates one by one.</p>
      {nights.length === 0 && <p className="dt-note">No dates are coming up, so none come off.</p>}
      <div className="tt-checks" role="group" aria-label="Dates to keep">
        {nights.map((d) => (
          <label key={d.id} className="tt-check">
            <input type="checkbox" checked={kept.has(d.id)} data-testid="stop-keep" onChange={() => setKept((old) => {
              const n = new Set(old);
              if (n.has(d.id)) n.delete(d.id); else n.add(d.id);
              return n;
            })} />
            <span>{fullDate(d.occurrence_date, today)}</span>
            {bookedOf(d) > 0 && <em>{people(bookedOf(d))}</em>}
          </label>
        ))}
      </div>
      <p className={gone.length ? 'cn1-note' : 'dt-note'} data-testid="stop-count">{gone.length ? `${gone.length} ${gone.length === 1 ? 'date comes' : 'dates come'} off.` : 'Every coming date stays.'}</p>
      {goneBooked.length > 0 && (
        <>
          <p className="cn1-note" data-testid="stop-booked">{goneBooked.map((d) => shortLabel(d.occurrence_date)).join(', ')} {goneBooked.length === 1 ? 'has' : 'have'} bookings. {goneBooked.length === 1 ? 'It is' : 'They are'} cancelled, not removed.</p>
          <label className="dt-days dt-why">Why are you cancelling?
            <input type="text" value={reason} onChange={(e) => setReason(e.target.value)} data-testid="stop-reason" />
          </label>
        </>
      )}
      {problem && <p className="cn1-err" role="alert">{problem}</p>}
      <button type="button" className="cn1-main" data-testid="stop-go" disabled={busy || (goneBooked.length > 0 && !reason.trim())} onClick={() => void go()}>Stop repeating</button>
    </V2Sheet>
  );
}

export function ClassCountSheet({ ws, today, onClose, onSave }: {
  ws: EventWorkspace; today: string; onClose: () => void;
  onSave?: (count: number) => Promise<ToolResult>;
}) {
  const now = ws.classCount ?? coming(ws, today).length;
  const [count, setCount] = useState(String(now));
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const n = Number(count);
  const ownList = !ws.series.recurrence_rule;

  const go = async () => {
    setBusy(true);
    setProblem(null);
    const r = await (onSave ? onSave(n) : notSaved());
    setBusy(false);
    if (r.ok) onClose();
    else setProblem(r.error);
  };

  if (ownList) {
    return (
      <V2Sheet open title="Number of classes" onClose={onClose} closeWord="Close" className="cn1">
        <p className="dt-note">This course has its own list of dates, so the number is the number of dates. Add or remove a date instead.</p>
      </V2Sheet>
    );
  }
  const ok = Number.isInteger(n) && n >= 2 && n <= 30;
  return (
    <V2Sheet open title="Number of classes" onClose={onClose} closeWord="Close" className="cn1">
      <label className="dt-days">How many classes?
        <input type="number" inputMode="numeric" min={2} max={30} value={count} onChange={(e) => setCount(e.target.value)} data-testid="classes-count" />
      </label>
      {!ok && <p className="cn1-err" role="alert">Choose 2 to 30 classes.</p>}
      {ok && n > now && <p className="dt-note">{n - now} {n - now === 1 ? 'class is' : 'classes are'} added at the end.</p>}
      {ok && n < now && <p className="cn1-note">The last {now - n} {now - n === 1 ? 'class comes' : 'classes come'} off.</p>}
      {problem && <p className="cn1-err" role="alert">{problem}</p>}
      <button type="button" className="cn1-main" data-testid="classes-go" disabled={busy || !ok || n === now} onClick={() => void go()}>Save</button>
    </V2Sheet>
  );
}
