import { useState } from 'react';
import { V2Sheet } from './V2Sheet';
import './firstDate.css';

/** Words for the ev-b3 D3 first-date and repeat frames (kept out of v2/copy.ts). */
export const FD = {
  title: 'First date',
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
} as const;

/** The "First date" sheet: moves the first date of a draft to today or later. Typed input stays on an error. */
export function FirstDateSheet({ date, today, onSave, onClose }: {
  date: string; today: string;
  /** Sends the move (existing date command); resolves to an error text, or null when it landed. */
  onSave: (to: string) => Promise<string | null>; onClose: () => void;
}) {
  const [val, setVal] = useState(date);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const tooEarly = !!val && val < today;
  const go = async () => {
    if (!val) { setErr(FD.empty); return; }
    if (tooEarly) { setErr(FD.tooEarly); return; }
    if (val === date) { onClose(); return; }
    setBusy(true);
    const e = await onSave(val);
    setBusy(false);
    if (e) setErr(e); else onClose();
  };
  return (
    <V2Sheet open title={FD.title} onClose={onClose} closeWord={FD.close} className="fd-sheet">
      <p className="fd-why" style={{ marginTop: 0 }}>{FD.hint}</p>
      <label htmlFor="fd-date" className="fd-why">{FD.label}</label>
      <input id="fd-date" data-testid="fd-date" type="date" className="fd-input fd-sm" min={today} value={val} onChange={(e) => { setVal(e.target.value); setErr(null); }} />
      {(err || tooEarly) && <p className="fd-err" role="alert" data-testid="fd-error">{err ?? FD.tooEarly}</p>}
      <button type="button" className="fd-main" data-testid="fd-done" disabled={busy} onClick={() => void go()}>{FD.done}</button>
    </V2Sheet>
  );
}
