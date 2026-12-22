import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { eventWorkspaceQueryKey } from '../../shared/runCommands';
import type { EventWorkspace } from '../../events/eventModel';
import {
  BLOCK_MAX, MONTH_COPY, defaultCount, defaultFirstDate, monthAccess, monthFailure, monthPreview, monthProblem, usualTime,
  type MonthDraft, type MonthFailure,
} from '../model';
import { eventOf } from '../data/eventPage';
import { KeyRing, PLAN, useSendPlan } from '../data/dates';
import { Sheet } from './Sheet';

/** Where a draft waits while the organiser signs in again (the round trip keeps date, count and skips). */
const monthDraftKey = (seriesId: string) => `p3-add-month:${seriesId}`;

export function keptMonthDraft(seriesId: string): MonthDraft | null {
  try {
    const raw = window.sessionStorage.getItem(monthDraftKey(seriesId));
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<MonthDraft>;
    if (typeof d.first !== 'string' || typeof d.count !== 'number' || !Array.isArray(d.skip)) return null;
    return { first: d.first, count: d.count, skip: d.skip.filter((x): x is string => typeof x === 'string') };
  } catch {
    return null;
  }
}

export function dropMonthDraft(seriesId: string): void {
  try { window.sessionStorage.removeItem(monthDraftKey(seriesId)); } catch { /* nothing kept */ }
}

/** The sheet's first draft for a course: a week after the last class, the usual count. */
export function firstMonthDraft(ws: EventWorkspace, today: string): MonthDraft {
  return { first: defaultFirstDate(ws.dates, today), count: defaultCount(ws.series.course_total_sessions), skip: [] };
}

const STEP = { width: 52, minHeight: 44, fontSize: 20 } as const;

/**
 * "Add next month" (website slice B): the next block of a course's weekly classes, ONE
 * owner_add_next_block_v1 call with ONE key per form (a new key on any change). The draft lives
 * in All dates, so Close then re-open keeps it.
 */
export function AddMonthSheet({ ws, today, draft, onDraft, onClose, onAdded }: {
  ws: EventWorkspace; today: string; draft: MonthDraft; onDraft: (d: MonthDraft) => void; onClose: () => void; onAdded: (n: number) => void;
}) {
  const qc = useQueryClient();
  const send = useSendPlan(ws.series.id);
  const ring = useRef(new KeyRing());
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState<MonthFailure | null>(null);
  const [capHit, setCapHit] = useState(false);
  const access = monthAccess(ws.series.lifecycle_status);
  const taken = new Set([...ws.dates.map((d) => d.occurrence_date), ...ws.series.removed_dates]);
  const problem = monthProblem(draft, today, taken);
  const rows = monthPreview(draft, today);
  const usual = eventOf(ws).sessions.find((s) => s.start) ?? null;

  const change = (d: MonthDraft) => { setFail(null); setCapHit(false); onDraft(d); };
  const setCount = (n: number) => {
    if (n > BLOCK_MAX) { setCapHit(true); return; }
    change({ first: draft.first, count: Math.max(1, n), skip: [] });
  };
  const skip = (date: string) => change({ ...draft, skip: [...draft.skip, date] });

  const keepDraft = () => {
    try { window.sessionStorage.setItem(monthDraftKey(ws.series.id), JSON.stringify(draft)); } catch { /* private mode: the round trip starts fresh */ }
  };

  const add = async () => {
    if (sending.current || problem) return;
    sending.current = true;
    setBusy(true);
    setFail(null);
    const plan = PLAN.addBlock(draft.first, draft.count, draft.skip);
    try {
      await send(plan, ring.current.for(plan), ws.series.version);
      ring.current.forget(plan);
      dropMonthDraft(ws.series.id); // a draft kept for a sign-in round trip is spent now
      onAdded(rows.length);
    } catch (e) {
      const f = monthFailure(e, today);
      if (f.kind === 'signedOut') keepDraft(); // an auth redirect must not lose it
      // re-read the course before the refusal shows, so it is never a stale one. Signed out, that read is
      // refused too and would swap the sheet for the load error: cancel the one useSendPlan just started
      const course = { queryKey: eventWorkspaceQueryKey(ws.series.id) };
      if (f.kind === 'signedOut') await qc.cancelQueries(course);
      else if (f.kind !== 'offline') await qc.refetchQueries(course).catch(() => undefined);
      setFail(f);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  const signIn = () => {
    keepDraft();
    window.location.assign(`/auth?returnTo=${encodeURIComponent(`${window.location.pathname}?addMonth=1`)}`);
  };

  const failSkip = fail?.kind === 'taken' && fail.date && !draft.skip.includes(fail.date) ? fail.date : null;
  // a stale sheet: the server says conflict, the re-read shows a taken date, and that line has the way out
  const stale = fail?.kind === 'conflict' && !!problem?.skipDate;
  const note = stale ? problem : fail ?? (capHit ? { text: MONTH_COPY.cap16 } : problem);
  const noteSkip = failSkip ?? (stale || (!fail && !capHit) ? problem?.skipDate ?? null : null);
  const goWords = busy ? MONTH_COPY.sending
    : fail?.kind === 'offline' ? MONTH_COPY.tryAgain
    : MONTH_COPY.go(rows.length);

  return (
    <Sheet title={MONTH_COPY.title} onClose={onClose} locked={busy}>
      {!access.can ? <p className="p3-warn" data-testid="p3-month-why">{access.why}</p> : (
        <>
          <p className="p3-note" data-testid="p3-month-intro">{MONTH_COPY.intro(usualTime(usual))}</p>
          <label className="p3-field" htmlFor="p3-month-first">{MONTH_COPY.first}</label>
          <input id="p3-month-first" className="p3-in" type="date" min={today} value={draft.first} data-testid="p3-month-first"
            onChange={(e) => change({ first: e.target.value, count: draft.count, skip: [] })} />
          <span className="p3-field" id="p3-month-count-l">{MONTH_COPY.count}</span>
          <div className="p3-row" role="group" aria-labelledby="p3-month-count-l" style={{ gap: 12, alignItems: 'center' }}>
            <button type="button" className="p3-btn p3-btn-line" style={STEP} aria-label="One less" disabled={busy || draft.count <= 1}
              onClick={() => setCount(draft.count - 1)} data-testid="p3-month-minus">&minus;</button>
            <span className="p3-num" style={{ fontSize: 20, minWidth: 32, textAlign: 'center' }} data-testid="p3-month-count">{draft.count}</span>
            <button type="button" className="p3-btn p3-btn-line" style={STEP} aria-label="One more" disabled={busy}
              onClick={() => setCount(draft.count + 1)} data-testid="p3-month-plus">+</button>
          </div>
          {rows.length > 0 && (
            <ul className="p3-list p3-flush" data-testid="p3-month-preview">
              {rows.map((r) => <li key={r.date} className="p3-row p3-row-t">{r.label}</li>)}
            </ul>
          )}
          {note && (
            <div className="p3-stack-s">
              <p className="p3-error" role="alert" data-testid="p3-month-error">{note.text}</p>
              {noteSkip && (
                <button type="button" className="p3-link" style={{ minHeight: 44, textAlign: 'left' }} disabled={busy}
                  onClick={() => skip(noteSkip)} data-testid="p3-month-skip">{MONTH_COPY.skip}</button>
              )}
            </div>
          )}
          <p className="p3-note">{MONTH_COPY.foot}</p>
          {fail?.kind === 'signedOut' ? (
            <button type="button" className="p3-btn" onClick={signIn} data-testid="p3-month-signin">{MONTH_COPY.signIn}</button>
          ) : (
            <button type="button" className="p3-btn" disabled={busy || !!problem || fail?.kind === 'closed'} onClick={() => void add()} data-testid="p3-month-go">
              {goWords}
            </button>
          )}
        </>
      )}
    </Sheet>
  );
}
