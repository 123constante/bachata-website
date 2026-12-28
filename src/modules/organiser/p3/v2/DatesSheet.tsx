import { useState } from 'react';
import { fullDate } from '../../shared/dateWords';
import type { WorkspaceDate } from '../../shared/seriesModel';
import { V2 } from './copy';
import { DATE_TAG_WORD, dateTagOf } from './editorModel';
import { V2Sheet } from './V2Sheet';
import { DateTools } from './DateTools';
import type { CancelDates } from './useCancelDates';
import { flags } from '@/lib/featureFlags';
import { londonTodayKey } from '@/lib/londonDate';
import { addDateButton } from '../../shared/addDate';
import type { SeriesWorkspace } from '../../shared/seriesModel';
import './datesSheet.css';

const DATES_SHEET_ROWS = 12;

/** Sheet "All dates": the first 12 coming nights (the read holds at most the newest 100). */
export function DatesSheet({ open, dates, seriesStatus, onPick, onClose, onAdd, minDate, ws, onAddDate, onCancel, loading, onRetry }: {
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
        {!waiting && <DateTools ws={ws} dates={dates} today={today} status={seriesStatus} onPick={onPick} onCancel={onCancel} />}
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
