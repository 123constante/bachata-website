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
  notHere: 'Open the event to fix this.',
} as const;

/** "Fri 18 Dec": the short date of the frames. */
export const shortDate = (k: string): string => { const [w, ...r] = fullDate(k).split(' '); return `${w.slice(0, 3)} ${r[0]} ${r[1].slice(0, 3)}`; };

type Dated = { id: string; occurrence_date: string; lifecycle_status: string; version: number };
/**
 * The moves that leave NO scheduled date before today (the server checks the earliest SCHEDULED date).
 * Every past scheduled date moves by the same number of days as the earliest one, so a multi-day event keeps
 * its day order and a weekly one keeps its weekday for a whole-week shift. A target already on the event
 * (any status, the server counts a cancelled one) steps on a week until it is free. Cancelled dates stay put.
 */
export function pastDateMoves(dates: readonly Dated[], today: string, to: string) {
  const past = dates.filter((d) => d.lifecycle_status === 'scheduled' && d.occurrence_date < today)
    .sort((a, b) => a.occurrence_date.localeCompare(b.occurrence_date));
  if (!past.length) return [];
  const shift = londonDaysBetweenKeys(past[0].occurrence_date, to);
  const used = new Set(dates.map((d) => d.occurrence_date));
  return past.map((d) => {
    let target = addDaysToKey(d.occurrence_date, shift);
    while (used.has(target)) target = addDaysToKey(target, 7);
    used.add(target);
    return moveDateStep(d, target);
  });
}

/** The "First date" sheet: moves the first date of a draft to today or later. Typed input stays on an error. */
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
    <V2Sheet open title={FD.title} onClose={onClose} closeWord={FD.close} className="fd-sheet">
      <p className="fd-why fd-hint">{FD.hint}</p>
      <label htmlFor="fd-date" className="fd-lab">{FD.label}</label>
      <input id="fd-date" data-testid="fd-date" type="date" className="fd-in2" min={today} value={val} onChange={(e) => { setVal(e.target.value); setErr(null); }} />
      {err && <p className="fd-err" role="alert" data-testid="fd-error">{err}</p>}
      <button type="button" className="fd-golive" data-testid="fd-done" disabled={busy} onClick={() => void go()}>{FD.done}</button>
    </V2Sheet>
  );
}
