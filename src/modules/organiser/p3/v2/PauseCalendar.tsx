import { useState } from 'react';
import { addDaysToKey, weekdayOfKey } from '@/lib/londonDate';
import { MONTH_NAMES } from '../../shared/dateWords';
import { shortDay } from './eventStatusModel';

const HEAD = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const pad = (n: number) => String(n).padStart(2, '0');
const monthOf = (key: string) => key.slice(0, 7);
const shiftMonth = (ym: string, by: number): string => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
};

/** Month calendar for "Pick a date". Only the event's own nights (weekdays 0=Sun..6=Sat) within min..max (inclusive) can be tapped. Monday first. */
export function PauseCalendar({ min, max, value, weekdays, onPick }: { min: string; max: string; value: string | null; weekdays: readonly number[]; onPick: (key: string) => void }) {
  const [ym, setYm] = useState(monthOf(value && value >= min && value <= max ? value : min));
  const [y, m] = ym.split('-').map(Number);
  const first = `${ym}-01`;
  const lead = (weekdayOfKey(first) + 6) % 7;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${ym}-${pad(i + 1)}`)];
  const prevOff = monthOf(addDaysToKey(first, -1)) < monthOf(min);
  const nextOff = shiftMonth(ym, 1) > monthOf(max);
  return (
    <div className="pu-cal" data-testid="evs-nights">
      <div className="pu-cal-head">
        <button type="button" className="pu-cal-nav" aria-label="Previous month" disabled={prevOff} onClick={() => setYm(shiftMonth(ym, -1))}>&lsaquo;</button>
        <b data-testid="pu-cal-month">{MONTH_NAMES[m - 1]} {y}</b>
        <button type="button" className="pu-cal-nav" aria-label="Next month" disabled={nextOff} onClick={() => setYm(shiftMonth(ym, 1))}>&rsaquo;</button>
      </div>
      <div className="pu-cal-grid" role="grid">
        {HEAD.map((h) => <span key={h} className="pu-cal-dow">{h}</span>)}
        {cells.map((k, i) => k === null ? <span key={`b${i}`} /> : (
          <button key={k} type="button" className="pu-cal-day" aria-label={shortDay(k)} aria-pressed={value === k} disabled={k < min || k > max || !weekdays.includes(weekdayOfKey(k))} onClick={() => onPick(k)}>{Number(k.slice(8))}</button>
        ))}
      </div>
    </div>
  );
}
