import { useEffect, useRef, useState } from 'react';
import { fullDate } from '../../shared/dateWords';
import type { WorkspaceDate } from '../../shared/seriesModel';
import { V2 } from './copy';
import { DATE_TAG_WORD, dateTagOf } from './editorModel';
import { V2Sheet } from './V2Sheet';
import { flags } from '@/lib/featureFlags';
import { londonTodayKey } from '@/lib/londonDate';
import { addDateButton } from '../../shared/addDate';
import type { SeriesWorkspace } from '../../shared/seriesModel';
import './datesSheet.css';

const DATES_SHEET_ROWS = 12;
const EXTRA_PAGE = 20;

/** Sheet "All dates": the first 12 coming nights (the read holds at most the newest 100). */
export function DatesSheet({ open, dates, seriesStatus, onPick, onClose, onAdd, minDate, ws, onAddDate }: {
  open: boolean; dates: readonly WorkspaceDate[]; seriesStatus: string; onPick: (id: string) => void; onClose: () => void;
  /** Adds one date (series.add_date). Only offered while there are no upcoming dates. */
  onAdd?: (date: string) => Promise<{ ok: boolean; error: string | null }>; minDate?: string;
  /** Flag organiserExtraDate: the event, and the opener of the same add form as the floating button. */
  ws?: SeriesWorkspace; onAddDate?: () => void;
}) {
  const [shown, setShown] = useState(EXTRA_PAGE);
  useEffect(() => { if (!open) setShown(EXTRA_PAGE); }, [open]);
  const [val, setVal] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const empty = dates.length === 0;
  // Full page: the phone Back button closes it too (one history entry while it is open).
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });
  useEffect(() => {
    if (!open || !flags.organiserExtraDate || typeof window === 'undefined') return undefined;
    let popped = false;
    window.history.pushState({ ...(window.history.state ?? {}), datesPage: true }, '');
    const onPop = () => { popped = true; onCloseRef.current(); };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      if (!popped && window.history.state?.datesPage) window.history.back();
    };
  }, [open]);
  const add = async () => {
    if (!onAdd || !val) return;
    const r = await onAdd(val);
    if (r.ok) { setVal(''); setProblem(null); onClose(); } else setProblem(r.error);
  };
  if (flags.organiserExtraDate) {
    const today = londonTodayKey();
    const b = ws && onAddDate ? addDateButton(ws, today) : { show: false as const };
    const sorted = [...dates].sort((a, c) => a.occurrence_date.localeCompare(c.occurrence_date));
    const rows = sorted.slice(0, shown);
    const left = sorted.length - rows.length;
    return (
      <V2Sheet page className="ds-page" open={open} title={V2.allDates} onClose={onClose}>
        {empty ? <p className="hint" data-testid="dates-empty">{V2.noUpcomingDates}</p> : <p className="hint">{V2.allDatesHint}</p>}
        {b.show && (
          <>
            <button type="button" className="ds-add" data-testid="dates-add-open" disabled={!!b.blocked} onClick={() => { onClose(); onAddDate?.(); }}>+ {V2.addADate}</button>
            {b.blocked && <p className="ds-why" data-testid="dates-add-blocked">{b.blocked}</p>}
          </>
        )}
        {empty && !b.show && onAdd && (
          <div className="grp">
            <label className="flab" htmlFor="dates-add">{V2.addADate}</label>
            <input id="dates-add" type="date" className="fld" min={minDate} value={val} onChange={(e) => setVal(e.target.value)} data-testid="dates-add-input" />
            <button type="button" className="btn sec" disabled={!val} data-testid="dates-add-go" onClick={() => void add()}>{V2.addADate}</button>
            {problem && <p className="err" role="alert" data-testid="dates-add-problem">{problem}</p>}
          </div>
        )}
        {!empty && (
          <div className="ds-list">
            {rows.map((d) => {
              const tag = dateTagOf(d, seriesStatus);
              const word = tag === 'cancelled' || tag === 'changed' ? DATE_TAG_WORD[tag] : '';
              return (
                <button key={d.id} type="button" className="row" data-testid="dates-row" onClick={() => onPick(d.id)}>
                  <span>
                    <b>{fullDate(d.occurrence_date, today)}</b>
                    {d.added_by_hand === true && <>{' '}<span className="x-pill" data-testid="extra-pill">Extra</span></>}
                    {word && <>{' '}<small className="ds-tag">{word}</small></>}
                  </span>
                  <span className="chev">&rsaquo;</span>
                </button>
              );
            })}
          </div>
        )}
        {left > 0 && <button type="button" className="ds-more" data-testid="dates-more" onClick={() => setShown((n) => n + EXTRA_PAGE)}>Show {left} more {left === 1 ? 'date' : 'dates'}</button>}
      </V2Sheet>
    );
  }
  return (
    <V2Sheet open={open} title={V2.allDates} onClose={onClose}>
      {empty ? <p className="hint" data-testid="dates-empty">{V2.noUpcomingDates}</p> : <p className="hint">{V2.allDatesHint}</p>}
      {empty && onAdd && (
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
