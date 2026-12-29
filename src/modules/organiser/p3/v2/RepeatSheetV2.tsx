import { useState } from 'react';
import { V2Sheet } from './V2Sheet';
import { V2 } from './copy';
import { WEEKDAY_NAMES } from '../../shared/dateWords';
import { endWithinCap } from '../../events/dateCap';
import { weekdayOfKey } from '@/lib/londonDate';
import { flags } from '@/lib/featureFlags';
import type { EventWorkspace } from '../../events/eventModel';
import { FD } from './FirstDateSheet';
import { useRepeatDryRun } from './useRepeatDryRun';
import './firstDate.css';

const E = V2.every;

/** SH-REPEAT: "Repeats" sheet (day + last date). A change shows which dates move (dry run) before it is saved. */
export function RepeatSheetV2({ ws, day, endedOn, startDate, today, always, onSave, onClose }: {
  ws: EventWorkspace; day: number; endedOn: string | null; startDate: string; today: string;
  /** Save even the day and end it opened with: the event does not repeat yet. */
  always?: boolean;
  onSave: (day: number, end: string | null) => void | Promise<unknown>; onClose: () => void;
}) {
  const [d, setD] = useState(day);
  const [end, setEnd] = useState(endedOn ?? '');
  const endVal = end || null;
  const problem = !endVal ? null
    : weekdayOfKey(endVal) !== d ? V2.lastDateWeekday(WEEKDAY_NAMES[d])
    : endVal < today ? V2.lastDatePast
    : !endWithinCap({ today, startDate }, endVal) ? E.repeatCap
    : null;
  const changed = always || d !== day || endVal !== endedOn;
  const dry = useRepeatDryRun(ws, changed && !problem ? { day: d, end: endVal } : null);
  const done = () => {
    if (problem) return;
    if (!changed) { onClose(); return; }
    if (dry.hold() || dry.off) return;
    void onSave(d, endVal);
  };
  const look = flags.organiserMatchEventPage ? { closeWord: FD.close, className: 'fd-sheet fd-ev' } : {};
  if (flags.organiserMatchEventPage) {
    return (
      <V2Sheet open title={E.repeats} onClose={onClose} {...look}>
        <div className="fd-days" role="group" aria-label={E.repeatEvery}>
          {[1, 2, 3, 4, 5, 6, 0].map((n) => (
            <button key={n} type="button" className="fd-day" aria-pressed={n === d} onClick={() => setD(n)}>{WEEKDAY_NAMES[n].slice(0, 3)}</button>
          ))}
        </div>
        <p className="fd-p"><b>{E.repeatLast.split(' (')[0]}</b></p>
        <input type="date" className="fd-input fd-sm" aria-label={E.repeatLast} value={end} onChange={(e) => setEnd(e.target.value)} />
        <p className="fd-why">{FD.noEnd}</p>
        {problem && <p className="fd-err" role="alert" data-testid="repeat-error">{problem}</p>}
        {dry.lines('fd')}
        <button type="button" className="fd-main" data-testid="repeat-done" disabled={!!problem || dry.off} onClick={done}>{E.repeatDone}</button>
      </V2Sheet>
    );
  }
  return (
    <V2Sheet open title={E.repeats} onClose={onClose}>
      <div className="grp">
        <label className="fld"><span className="lab">{E.repeatEvery}</span>
          <select aria-label={E.repeatEvery} value={d} onChange={(e) => setD(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6, 0].map((n) => <option key={n} value={n}>{WEEKDAY_NAMES[n]}</option>)}
          </select>
        </label>
        <label className="fld"><span className="lab">{E.repeatLast}</span>
          <input type="date" aria-label={E.repeatLast} value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
        {problem && <p className="txt" role="alert" data-testid="repeat-error">{problem}</p>}
        {dry.lines('v2')}
        <button type="button" className="btn pri" data-testid="repeat-done" disabled={!!problem || dry.off} onClick={done}>{E.repeatDone}</button>
      </div>
    </V2Sheet>
  );
}
