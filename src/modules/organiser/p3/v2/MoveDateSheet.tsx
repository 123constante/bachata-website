import { useState } from 'react';
import { createPortal } from 'react-dom';
import { fullDate } from '../../shared/dateWords';
import { DATE_HAS_PEOPLE, MOVE_PEOPLE_COPY, peopleCountsOf, pickDayProblem, type PeopleCounts } from '../model';
import './moveDate.css';

/** The new words of the move-a-date sheet (frames ev-d-move-*). Kept here, not in copy.ts. */
export const MD = {
  open: 'Move this date',
  title: 'Move this date',
  why: 'Pick the new day. This date only. Your other Fridays stay.',
  label: 'Move to',
  go: 'Move date',
  cancel: 'Cancel',
  undo: 'Undo',
  undoFailed: 'Could not move it back. ',
} as const;

/** A refusal for people on the date: the raw `date_has_people:` text, or the friendly line the shared runner turns it into. */
export const isPeopleRefusal = (msg: unknown): boolean =>
  typeof msg === 'string' && (DATE_HAS_PEOPLE.test(msg.trim()) || /^Some people are on this date\./.test(msg.trim()));

/** What a send reports back: ok, a plain-words error, or the people on the date (the confirm step). */
export type MoveReply = { ok: true; text: string } | { ok: false; error: string | null; people?: { counts: PeopleCounts | null } };

/**
 * The sheet: pick the day, then (when the server says people are on the date) the confirm step.
 * Typed input is never lost: an error keeps the day, and "Choose another day" returns with it.
 */
export function MoveDateSheet({ today, current, taken, initialDay, initialPeople, onSend, onClose }: {
  today: string;
  /** The date's day now; choosing it again sends nothing. */
  current: string;
  taken: Set<string>;
  initialDay?: string;
  initialPeople?: { counts: PeopleCounts | null } | null;
  onSend: (to: string, acknowledge: boolean) => Promise<MoveReply>;
  onClose: () => void;
}) {
  const [day, setDay] = useState(initialDay ?? '');
  const [people, setPeople] = useState<{ counts: PeopleCounts | null } | null>(initialPeople ?? null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const same = day !== '' && day === current;
  const problem = day && !same ? pickDayProblem(day, today, taken) : null;

  const send = async (acknowledge: boolean) => {
    if (busy || !day || same) return;
    setBusy(true);
    setError(null);
    try {
      const r = await onSend(day, acknowledge);
      if (r.ok !== false) return;
      if (r.people) { setPeople(r.people); return; }
      setError(r.error);
    } finally { setBusy(false); }
  };

  const c = people?.counts ?? null;
  const body = MOVE_PEOPLE_COPY.body(c);
  return createPortal(
    <div className="md-scrim" data-testid="md-scrim" onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="md-sheet" role="dialog" aria-modal="true" aria-label={people ? MOVE_PEOPLE_COPY.title(c?.total ?? null) : MD.title}
        data-testid={people ? 'md-people' : 'md-sheet'}>
        {people ? (
          <>
            <h2 data-testid="md-people-title">{MOVE_PEOPLE_COPY.title(c?.total ?? null)}</h2>
            {body && <p className="md-body" data-testid="md-people-body">{body}</p>}
            <p className="md-tell" data-testid="md-people-tell">{MOVE_PEOPLE_COPY.tell(c)}</p>
            {error && <p className="md-err" role="alert" data-testid="md-error">{error}</p>}
            <button type="button" className="md-main" disabled={busy} data-testid="md-anyway" onClick={() => void send(true)}>{MOVE_PEOPLE_COPY.anyway}</button>
            <button type="button" className="md-ghost" disabled={busy} data-testid="md-another" onClick={() => { setPeople(null); setError(null); }}>{MOVE_PEOPLE_COPY.another}</button>
          </>
        ) : (
          <>
            <h2>{MD.title}</h2>
            <p className="md-why">{MD.why}</p>
            <label className="md-lab" htmlFor="md-day">{MD.label}</label>
            <input id="md-day" className="md-in" type="date" min={today} value={day} data-testid="md-day" onChange={(e) => setDay(e.target.value)} />
            {same && <p className="md-warn" role="alert" data-testid="md-same">That is the day it is already on.</p>}
            {problem && <p className="md-warn" role="alert" data-testid="md-problem">{problem}</p>}
            {error && <p className="md-err" role="alert" data-testid="md-error">{error}</p>}
            <button type="button" className="md-main" disabled={!day || same || !!problem || busy} data-testid="md-go" onClick={() => void send(false)}>{MD.go}</button>
            <button type="button" className="md-ghost" disabled={busy} data-testid="md-cancel" onClick={onClose}>{MD.cancel}</button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** A read of a refusal: people on the date (with counts) or null. */
export function peopleOf(e: unknown): { counts: PeopleCounts | null } | null {
  const msg = e && typeof e === 'object' ? (e as { message?: unknown }).message : null;
  return isPeopleRefusal(msg) ? { counts: peopleCountsOf(e) } : null;
}

export const dayWords = (d: string, today: string) => fullDate(d, today);
