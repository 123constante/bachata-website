import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useGatedCopy } from '@/modules/organiser/p3/onboarding/gate';
import { goLiveCheckQueryKey } from '@/modules/organiser/shared/goLiveCheck';
import { invalidatePublicEventCaches } from '@/modules/organiser/shared/publicCache';
import { eventWorkspaceQueryKey } from '@/modules/organiser/shared/runCommands';
import { ORGANISER_HOME_KEY, dateDetailQueryKey, runBulkCommand, seriesWorkspaceQueryKey } from '@/modules/organiser/shared/selfServeApi';
import { commandErrorMessage, isNetworkFailure } from '@/modules/organiser/shared/selfServeErrors';
import { bulkShiftCommand, newIdempotencyKey } from '@/modules/organiser/shared/seriesCommands';
import { signedOutError } from '@/modules/organiser/p3/v2/useWhenDates';
import { fullDate } from '@/modules/organiser/shared/dateWords';
import type { WorkspaceDate } from '@/modules/organiser/shared/seriesModel';
import { V2 } from '@/modules/organiser/p3/v2/copy';
import { DATE_TAG_WORD, dateTagOf } from '@/modules/organiser/p3/v2/editorModel';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import { DateTools, type MoveDates } from '@/modules/organiser/p3/v2/DateTools';
import type { CancelDates } from '@/modules/organiser/p3/v2/useCancelDates';
import { flags } from '@/lib/featureFlags';
import { londonTodayKey } from '@/lib/londonDate';
import { addDateButton } from '@/modules/organiser/shared/addDate';
import type { SeriesWorkspace } from '@/modules/organiser/shared/seriesModel';
import '@/modules/organiser/p3/v2/datesSheet.css';

const DATES_SHEET_ROWS = 12;
/** admin_bulk_occurrence_command_p5 takes at most this many dates. */
const BULK_MAX = 500;

// After a lost answer the move may be in. The retry is the very same write (key AND version), so it can never move the dates, or email
// people, twice. Held outside the component: closing and opening the list again must not forget it.
let lost: { sig: string; key: string; version: number } | null = null;

/** Moves several dates by the same number of days: one all-or-nothing call on the event. The server emails the booked people. */
function useMoveDates(ws: SeriesWorkspace): MoveDates {
  const { user, isLoading } = useAuth();
  const uid = user?.id;
  const qc = useQueryClient();
  const gated = useGatedCopy();
  const seriesId = ws.series.id;
  const running = useRef(false);
  const reload = async () => {
    invalidatePublicEventCaches(qc);
    for (const queryKey of [seriesWorkspaceQueryKey(seriesId, uid), ORGANISER_HOME_KEY, goLiveCheckQueryKey(seriesId)]) void qc.invalidateQueries({ queryKey });
    await qc.invalidateQueries({ queryKey: eventWorkspaceQueryKey(seriesId) });
  };
  return async (dates, days) => {
    if (running.current || dates.length === 0) return { ok: false, error: null };
    if (!uid && !isLoading) return { ok: false, error: 'You are signed out. Nothing was saved.', signedOut: true };
    if (dates.length > BULK_MAX) return { ok: false, error: commandErrorMessage({ message: 'bulk_too_large' }) };
    const ids = dates.map((d) => d.id);
    const sig = JSON.stringify([uid, seriesId, ids, days]);
    const send = lost?.sig === sig ? lost : { sig, key: newIdempotencyKey(), version: ws.series.version };
    running.current = true;
    try {
      const { data } = await runBulkCommand(seriesId, send.version, bulkShiftCommand(ids, days), send.key);
      lost = null;
      await reload();
      for (const id of ids) void qc.invalidateQueries({ queryKey: dateDetailQueryKey(id, uid) });
      const count = typeof data?.affected_count === 'number' ? data.affected_count : ids.length;
      // The server leaves out dates that are cancelled or have passed.
      if (count === 0) return { ok: false, error: 'Nothing was moved: these dates are already cancelled or have passed.' };
      const n = data?.notices as { people?: unknown; no_address?: unknown } | null | undefined;
      return { ok: true, count, notices: n ? { people: Number(n.people) || 0, noAddress: Number(n.no_address) || 0 } : null };
    } catch (e) {
      if (isNetworkFailure(e)) { lost = send; void reload(); return { ok: false, error: 'Not saved. Your choices are still here.' }; }
      if (signedOutError(e)) return { ok: false, error: 'You are signed out. Nothing was saved.', signedOut: true };
      lost = null;
      await reload();
      return { ok: false, error: gated(e, commandErrorMessage) };
    } finally { running.current = false; }
  };
}

/** The list for someone who may change the dates: Cancel comes from the page, Move is sent from here. */
function DateToolsMoving({ ws, ...rest }: Parameters<typeof DateTools>[0] & { ws: SeriesWorkspace }) {
  return <DateTools {...rest} ws={ws} onMove={useMoveDates(ws)} />;
}

/** Sheet "All dates": the first 12 coming nights (the read holds at most the newest 100). */
export function DatesSheet({ open, dates, seriesStatus, onPick, onClose, onAdd, minDate, ws, onAddDate, onCancel, loading, onRetry, onAddClasses, classesBlocked }: {
  /** NEW (C): a course owner or admin can add classes after the last one. */
  onAddClasses?: () => void; classesBlocked?: string | null;
  open: boolean; dates: readonly WorkspaceDate[]; seriesStatus: string; onPick: (id: string) => void; onClose: () => void;
  /** Adds one date (series.add_date). Only offered while there are no upcoming dates. */
  onAdd?: (date: string) => Promise<{ ok: boolean; error: string | null }>; minDate?: string;
  /** Flag organiserExtraDate: the event, and the opener of the same add form as the floating button. */
  ws?: SeriesWorkspace & { hasMore?: boolean }; onAddDate?: () => void;
  /** Cancels the ticked dates. Absent: no Select. */
  onCancel?: CancelDates;
  /** Not every coming date is here yet: a loading line, never "No dates". `onRetry`: that read failed. */
  loading?: boolean; onRetry?: () => void;
}) {
  const [val, setVal] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const empty = dates.length === 0;
  const waiting = onRetry ? (
    <div>
      <p className="hint" role="alert" data-testid="dates-failed">We could not load the dates.</p>
      <button type="button" className="ds-more" data-testid="dates-retry" onClick={onRetry}>Try again</button>
    </div>
  ) : loading ? <p className="hint" role="status" data-testid="dates-loading">Loading the dates&hellip;</p> : null;
  const add = async () => {
    if (!onAdd || !val) return;
    const r = await onAdd(val);
    if (r.ok) { setVal(''); setProblem(null); onClose(); } else setProblem(r.error);
  };
  if (flags.organiserExtraDate) {
    const today = londonTodayKey();
    const b = ws && onAddDate ? addDateButton(ws) : { show: false as const };
    return (
      <V2Sheet page className="ds-page" open={open} title={V2.allDates} onClose={onClose}>
        {waiting ?? (empty ? <p className="hint" data-testid="dates-empty">{V2.noUpcomingDates}</p> : <p className="hint">{V2.allDatesHint}</p>)}
        {onAddClasses && (
          <>
            <button type="button" className="ds-add" data-testid="dates-more-classes" disabled={!!classesBlocked || !!waiting} onClick={onAddClasses}>+ Add more classes</button>
            {classesBlocked && <p className="ds-why">{classesBlocked}</p>}
          </>
        )}
        {b.show && (
          <>
            <button type="button" className="ds-add" data-testid="dates-add-open" disabled={!!b.blocked || !!waiting} onClick={() => onAddDate?.()}>+ {V2.addADate}</button>
            {b.blocked && <p className="ds-why" data-testid="dates-add-blocked">{b.blocked}</p>}
          </>
        )}
        {!waiting && empty && !b.show && onAdd && (
          <div className="grp">
            <label className="flab" htmlFor="dates-add">{V2.addADate}</label>
            <input id="dates-add" type="date" className="fld" min={minDate} value={val} onChange={(e) => setVal(e.target.value)} data-testid="dates-add-input" />
            <button type="button" className="btn sec" disabled={!val} data-testid="dates-add-go" onClick={() => void add()}>{V2.addADate}</button>
            {problem && <p className="err" role="alert" data-testid="dates-add-problem">{problem}</p>}
          </div>
        )}
        {!waiting && (ws && onCancel
          ? <DateToolsMoving ws={ws} dates={dates} today={today} status={seriesStatus} onPick={onPick} onCancel={onCancel} />
          : <DateTools ws={ws} dates={dates} today={today} status={seriesStatus} onPick={onPick} />)}
      </V2Sheet>
    );
  }
  return (
    <V2Sheet open={open} title={V2.allDates} onClose={onClose}>
      {waiting ?? (empty ? <p className="hint" data-testid="dates-empty">{V2.noUpcomingDates}</p> : <p className="hint">{V2.allDatesHint}</p>)}
      {!waiting && empty && onAdd && (
        <div className="grp">
          <label className="flab" htmlFor="dates-add">{V2.addADate}</label>
          <input id="dates-add" type="date" className="fld" min={minDate} value={val} onChange={(e) => setVal(e.target.value)} data-testid="dates-add-input" />
          <button type="button" className="btn sec" disabled={!val} data-testid="dates-add-go" onClick={() => void add()}>{V2.addADate}</button>
          {problem && <p className="err" role="alert" data-testid="dates-add-problem">{problem}</p>}
        </div>
      )}
      <div className="card">
        {dates.slice(0, DATES_SHEET_ROWS).map((d) => {
          const tag = dateTagOf(d, seriesStatus);
          const word = tag === 'cancelled' || tag === 'changed' ? DATE_TAG_WORD[tag] : '';
          return (
            <button key={d.id} type="button" className="row" data-testid="dates-row" onClick={() => onPick(d.id)}>
              <span><b>{fullDate(d.occurrence_date).replace(/ \d{4}$/, '')}</b></span>
              <span className="v">{word}</span>
              <span className="chev">&rsaquo;</span>
            </button>
          );
        })}
      </div>
    </V2Sheet>
  );
}
