import { useState } from 'react';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import '@/modules/organiser/p3/v2/firstDate.css';
import './gaps.css';

// Shows only: state comes in as props. These parts move into src once "build this" is said.

export type Often = 'weekly' | 'fortnightly' | 'except_last';
const OFTEN: [Often, string][] = [['weekly', 'Every week'], ['fortnightly', 'Every 2 weeks'], ['except_last', 'Every week except the last one of the month']];
const DAYS: [number, string][] = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];

/** The Repeats sheet with "how often". `booked`: coming dates this change would remove that have people on them. */
export function RepeatSheetOften({ day, often: oftenStart, starts, start: startStart, adds, removes, booked, checking, busy, saveFailed, onCancelDate, onSave, onClose }: {
  day: number; often: Often; starts: string[]; start?: number; adds: string[]; removes: string[]; booked?: { date: string; words: string }[];
  checking?: boolean; busy?: boolean; saveFailed?: boolean;
  onCancelDate: (date: string) => void; onSave: () => void; onClose: () => void;
}) {
  const [d, setD] = useState(day);
  const [often, setOften] = useState<Often>(oftenStart);
  const [start, setStart] = useState(startStart ?? 0);
  const stuck = !!booked?.length;
  return (
    <V2Sheet open title="Repeats" onClose={onClose} closeWord="Close" className="fd-sheet fd-ev">
      <div className="fd-days" role="group" aria-label="Day">
        {DAYS.map(([n, w]) => <button key={n} type="button" className="fd-day" aria-pressed={n === d} onClick={() => setD(n)}>{w}</button>)}
      </div>
      <p className="fd-p"><b>How often</b></p>
      {OFTEN.map(([v, w]) => <button key={v} type="button" className="gap-pick" aria-pressed={often === v} onClick={() => setOften(v)}>{w}</button>)}
      {often === 'fortnightly' && (
        <>
          <p className="fd-p"><b>Which week is the first one?</b></p>
          <div className="gap-two" role="group" aria-label="First week">
            {starts.map((s, i) => <button key={s} type="button" className="gap-pick" aria-pressed={i === start} onClick={() => setStart(i)}>{s}</button>)}
          </div>
        </>
      )}
      <p className="fd-p"><b>Last date</b></p>
      <input type="date" className="fd-input fd-sm" aria-label="Last date" defaultValue="" />
      <p className="fd-why">Leave empty to keep repeating.</p>
      {checking && <p className="fd-why" role="status">Checking your dates&hellip;</p>}
      {!checking && !stuck && removes.length > 0 && <p className="fd-why" data-testid="gap-removes"><b>Dates that come off:</b> {removes.join(', ')}</p>}
      {!checking && !stuck && adds.length > 0 && <p className="fd-why"><b>Dates that are added:</b> {adds.join(', ')}</p>}
      {stuck && (
        <div className="gap-block" role="alert">
          <b>You cannot save this yet</b>
          <span>This change would remove dates that people are booked on. Cancel each date first.</span>
          {booked!.map((b) => (
            <button key={b.date} type="button" className="gap-link" onClick={() => onCancelDate(b.date)}><b>{b.date}</b><span>{b.words}</span><i>Cancel this date</i></button>
          ))}
        </div>
      )}
      {saveFailed && <p className="fd-err" role="alert">Not saved. Your choice is still here.</p>}
      <button type="button" className="fd-main" disabled={stuck || checking || busy} onClick={onSave}>{busy ? 'Saving\u2026' : saveFailed ? 'Try again' : 'Save'}</button>
    </V2Sheet>
  );
}

/** Admin only, under the raffle choices of a one night event. */
export function AdminRaffleLock({ locked, busy, failed, onToggle }: { locked: boolean; busy?: boolean; failed?: boolean; onToggle: () => void }) {
  return (
    <div className="gap-lock" data-testid="gap-lock">
      <b>Lock (admin only)</b>
      <span>{locked ? 'Locked. The organiser cannot change the raffle.' : 'Not locked. The organiser can change the raffle.'}</span>
      <button type="button" disabled={busy} onClick={onToggle}>{busy ? 'Saving\u2026' : locked ? 'Unlock the raffle' : 'Lock the raffle'}</button>
      {failed && <span className="gap-fail" role="alert">Not saved. Try again.</span>}
    </div>
  );
}

/** What the organiser reads on a raffle that admin has locked. */
export function RaffleLockedNote() {
  return <div className="gap-lock"><b>Bachata Calendar has locked this raffle</b><span>Message us to change it.</span></div>;
}

export type DraftStep = 'moves' | 'confirm';
/** The admin's status sheet with "Back to draft". `blocked`: why it cannot go back now. */
export function AdminStatusDraft({ word, repeats, step: stepStart, checking, blocked, busy, failed, onDraft, onClose }: {
  word: 'Live' | 'Paused'; repeats: boolean; step: DraftStep; checking?: boolean; blocked?: string | null; busy?: boolean; failed?: boolean;
  onDraft: () => void; onClose: () => void;
}) {
  const [step, setStep] = useState<DraftStep>(stepStart);
  const moves: [string, string][] = [
    word === 'Live' ? ['Pause', 'Dancers stop seeing coming dates until it is back on.'] : ['Put it live', 'Dancers can find it and book.'],
    ['Back to draft', 'Dancers no longer see it. Nothing is lost.'],
    ['End the event', 'Coming dates go. Past nights stay.'],
    ...(repeats ? [['Stop repeating', 'You keep the dates you pick. No new ones.'] as [string, string]] : []),
    ['Take it off the site', 'You choose whether past nights stay.'],
  ];
  return (
    <V2Sheet open title={step === 'moves' ? `Status: ${word}` : 'Back to draft?'} onClose={onClose} closeWord="Close" className="evs-sheet">
      {step === 'moves' ? moves.map(([t, s]) => (
        <button key={t} type="button" className="as-move" onClick={() => t === 'Back to draft' && setStep('confirm')}><strong>{t}</strong><span>{s}</span></button>
      )) : checking ? <p className="gap-wait" role="status">Checking who has booked&hellip;</p> : blocked ? (
        <>
          <div className="gap-block" role="alert"><b>This event cannot go back to draft</b><span>{blocked}</span></div>
          <button type="button" className="as-go" onClick={onClose}>OK</button>
        </>
      ) : (
        <>
          <p className="as-ask">Dancers will no longer see this event or be able to book. No email is sent. Nothing is deleted.</p>
          {failed && <p className="evs-alert" role="alert">Not saved. Try again.</p>}
          <button type="button" className="as-go" disabled={busy} onClick={onDraft}>{busy ? 'Saving\u2026' : failed ? 'Try again' : 'Back to draft'}</button>
        </>
      )}
    </V2Sheet>
  );
}
