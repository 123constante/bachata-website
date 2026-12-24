import { useState } from 'react';
import { addDaysToKey, londonDaysBetweenKeys } from '@/lib/londonDate';
import { moveDateStep } from '../../shared/seriesCommands';
import { fullDate } from '../../shared/dateWords';
import { V2Sheet } from './V2Sheet';
import './firstDate.css';

/** Words for the ev-b3 D3 first-date and repeat frames (kept out of v2/copy.ts). */
export const FD = {
  title: 'First date',
  dateTitle: 'Date',
  hint: 'Today or later. This is the first date of the event.',
  label: 'First date',
  done: 'Done',
  close: 'Close',
  past: 'The first date has passed',
  pastWhy: 'Pick a date that is today or later.',
  gapsTitle: 'Before it can go live',
  gapsOne: 'One thing to fix.',
  gapsMany: (n: number) => `${n} things to fix.`,
  back: 'Back to the event',
  tooEarly: 'Pick a date that is today or later.',
  empty: 'Add a date.',
  noEnd: 'Leave empty for no end date.',
  changed: (when: string) => `Date changed to ${when}.`,
  live: 'It is live. Dancers can find it.',
  noDate: 'This event has no date to move. Add a date first.',
  inPast: 'Pick today or a later date.',
  tooFar: 'That date is too far ahead. Pick an earlier one.',
  notOnRule: 'Pick one of this event\u2019s usual days.',
  hasSales: 'A date that has passed has a ticket or a booking on it, so it cannot be moved or removed.',
  taken: 'This event already has a date on that day. Pick another day.',
  notPassed: 'The first date has not passed, so there is nothing to move.',
  restarted: (why: string) => `The passed dates are gone, but the event is not live yet. ${why}`,
  wasLive: 'This event has been live, so the first date cannot be changed here.',
  notHere: 'Open the event to fix this.',
} as const;

/** "Fri 18 Dec": the short date of the frames. */
export const shortDate = (k: string): string => { const [w, ...r] = fullDate(k).split(' '); return `${w.slice(0, 3)} ${r[0]} ${r[1].slice(0, 3)}`; };

/** The "First date" sheet: moves the first date of a draft (one series.restart_from) to today or later. Typed input stays on an error. */
export function FirstDateSheet({ date, today, onSave, onClose }: {
  date: string; today: string;
  /** Sends the move (existing date command); resolves to an error text, or null when it landed. */
  onSave: (to: string) => Promise<string | null>; onClose: () => void;
}) {
  const [val, setVal] = useState(date);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (!val) { setErr(FD.empty); return; }
    if (val < today) { setErr(FD.tooEarly); return; }
    if (val === date) { onClose(); return; }
    setBusy(true);
    const e = await onSave(val);
    setBusy(false);
    if (e) setErr(e); else onClose();
  };
  return (
    <V2Sheet open title={FD.title} onClose={onClose} className="fd-sheet">
      <p className="fd-why fd-hint">{FD.hint}</p>
      <label htmlFor="fd-date" className="fd-lab">{FD.label}</label>
      <input id="fd-date" data-testid="fd-date" type="date" className="fd-in2" min={today} value={val} onChange={(e) => { setVal(e.target.value); setErr(null); }} />
      {err && <p className="fd-err" role="alert" data-testid="fd-error">{err}</p>}
      <button type="button" className="fd-golive" data-testid="fd-done" disabled={busy} onClick={() => void go()}>{FD.done}</button>
    </V2Sheet>
  );
}
