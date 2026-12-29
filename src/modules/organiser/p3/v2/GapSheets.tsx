import type { ReactNode } from 'react';
import { V2Sheet } from './V2Sheet';
import './firstDate.css';
import type { Often } from '../model/repeat';
import './gaps.css';
import { WEEKDAY_NAMES } from '../../shared/dateWords';

// Shows only: state comes in as props.

const OFTEN: [Often, string][] = [['weekly', 'Every week'], ['fortnightly', 'Every 2 weeks'], ['except_last', 'Every week except the last one of the month']];
const DAYS: [number, string][] = [1, 2, 3, 4, 5, 6, 0].map((n) => [n, WEEKDAY_NAMES[n].slice(0, 3)]);

/** The Repeats sheet with "how often". `booked`: coming dates this change would remove that have people on them. */
export function RepeatSheetOften({ day: d, often, starts, start, end, problem, off, notes, onDay, onOften, onStart, onEnd, adds, removes, booked, checking, busy, saveFailed, onCancelDate, onSave, onClose }: {
  day: number; /** null = the stored pattern is none of the three. */ often: Often | null; starts: string[]; start: number; end: string; adds: string[]; removes: string[]; booked?: { date: string; words: string }[];
  checking?: boolean; busy?: boolean; /** A string says why the server refused. */ saveFailed?: boolean | string;
  /** What is wrong with the choice; Save is off. */
  problem?: string | null;
  /** Save is off for a reason shown in `notes` (the check failed). */
  off?: boolean; notes?: ReactNode;
  onDay: (day: number) => void; onOften: (often: Often) => void; onStart: (start: number) => void; onEnd: (end: string) => void;
  onCancelDate: (date: string) => void; onSave: () => void; onClose: () => void;
}) {
  const stuck = !!booked?.length;
  return (
    <V2Sheet open title="Repeats" onClose={onClose} closeWord="Close" className="fd-sheet fd-ev">
      <div className="fd-days" role="group" aria-label="Day">
        {DAYS.map(([n, w]) => <button key={n} type="button" className="fd-day" aria-pressed={n === d} disabled={busy} onClick={() => onDay(n)}>{w}</button>)}
      </div>
      <p className="fd-p"><b>How often</b></p>
      {OFTEN.map(([v, w]) => <button key={v} type="button" className="gap-pick" aria-pressed={often === v} disabled={busy} onClick={() => onOften(v)}>{w}</button>)}
      {often === 'fortnightly' && (
        <>
          <p className="fd-p"><b>Which week is the first one?</b></p>
          <div className="gap-two" role="group" aria-label="First week">
            {starts.map((s, i) => <button key={s} type="button" className="gap-pick" aria-pressed={i === start} disabled={busy} onClick={() => onStart(i)}>{s}</button>)}
          </div>
        </>
      )}
      <p className="fd-p"><b>Last date</b></p>
      <input type="date" className="fd-input fd-sm" aria-label="Last date" value={end} disabled={busy} onChange={(e) => onEnd(e.target.value)} />
      <p className="fd-why">Leave empty to keep repeating.</p>
      {problem && <p className="fd-err" role="alert" data-testid="repeat-error">{problem}</p>}
      {checking && <p className="fd-why" role="status" data-testid="dry-checking">Checking your dates&hellip;</p>}
      {!checking && !stuck && removes.length > 0 && <p className="fd-why" data-testid="gap-removes"><b>Dates that come off:</b> {removes.join(', ')}</p>}
      {!checking && !stuck && adds.length > 0 && <p className="fd-why"><b>Dates that are added:</b> {adds.join(', ')}</p>}
      {notes}
      {stuck && (
        <div className="gap-block" role="alert">
          <b>You cannot save this yet</b>
          <span>This change would remove dates that people are booked on. Cancel each date first.</span>
          {booked!.map((b) => (
            <button key={b.date} type="button" className="gap-link" onClick={() => onCancelDate(b.date)}><b>{b.date}</b><span>{b.words}</span><i>Cancel this date</i></button>
          ))}
        </div>
      )}
      {saveFailed && <p className="fd-err" role="alert">{typeof saveFailed === 'string' ? saveFailed : 'Not saved. Your choice is still here.'}</p>}
      <button type="button" className="fd-main" data-testid="repeat-done" disabled={stuck || checking || busy || !!problem || off} onClick={onSave}>{busy ? 'Saving\u2026' : saveFailed ? 'Try again' : 'Save'}</button>
    </V2Sheet>
  );
}

/** Admin only, under the raffle choices of a one night event. */
export function AdminRaffleLock({ locked, busy, failed, onToggle }: { locked: boolean; busy?: boolean; /** A string says why the server refused. */ failed?: boolean | string; onToggle: () => void }) {
  return (
    <div className="gap-lock" data-testid="gap-lock">
      <b>Lock (admin only)</b>
      <span>{locked ? 'Locked. The organiser cannot change the raffle.' : 'Not locked. The organiser can change the raffle.'}</span>
      <button type="button" disabled={busy} onClick={onToggle}>{busy ? 'Saving\u2026' : locked ? 'Unlock the raffle' : 'Lock the raffle'}</button>
      {failed && <span className="gap-fail" role="alert">{typeof failed === 'string' ? failed : 'Not saved. Try again.'}</span>}
    </div>
  );
}

/** What the organiser reads on a raffle that admin has locked. */
export function RaffleLockedNote() {
  return <div className="gap-lock"><b>Bachata Calendar has locked this raffle</b><span>Message us to change it.</span></div>;
}

/** Admin only: "Back to draft?", after the move is picked in the status sheet. `blocked`: why it cannot go back now. */
export function AdminStatusDraft({ checking, checkFailed, onRetryCheck, blocked, busy, failed, onDraft, onClose }: {
  checking?: boolean; blocked?: string | null; busy?: boolean; /** A string says why the server refused. */ failed?: boolean | string;
  /** Who has booked could not be read: it cannot go back until that is known. */
  checkFailed?: boolean; onRetryCheck: () => void;
  onDraft: () => void; onClose: () => void;
}) {
  return (
    <V2Sheet open title="Back to draft?" onClose={onClose} closeWord="Close" className="evs-sheet">
      {checking ? <p className="gap-wait" role="status">Checking who has booked&hellip;</p> : checkFailed ? (
        <>
          <div className="gap-block" role="alert"><b>Could not check who has booked</b><span>Nothing was changed. Check your signal and try again.</span></div>
          <button type="button" className="as-go" onClick={onRetryCheck}>Try again</button>
        </>
      ) : blocked ? (
        <>
          <div className="gap-block" role="alert"><b>This event cannot go back to draft</b><span>{blocked}</span></div>
          <button type="button" className="as-go" onClick={onClose}>OK</button>
        </>
      ) : (
        <>
          <p className="as-ask">Dancers will no longer see this event or be able to book. No email is sent. Nothing is deleted.</p>
          {failed && <p className="evs-alert" role="alert">{typeof failed === 'string' ? failed : 'Not saved. Try again.'}</p>}
          <button type="button" className="as-go" data-testid="draft-go" disabled={busy} onClick={onDraft}>{busy ? 'Saving\u2026' : failed ? 'Try again' : 'Back to draft'}</button>
        </>
      )}
    </V2Sheet>
  );
}
