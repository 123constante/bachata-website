import { useState } from 'react';
import { addDaysToKey, weekdayOfKey } from '@/lib/londonDate';
import { MONTH_NAMES } from '../../shared/dateWords';
import { shortDay } from './eventStatusModel';

const HEAD = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const pad = (n: number) => String(n).padStart(2, '0');
const monthOf = (key: string) => key.slice(0, 7);
const shiftMonth = (ym: string, by: number): string => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
};

/**
 * Month calendar for "Pick a date", drawn as mockup v3 screen B (a card, M T W T F S S, one month).
 * Only the event's REAL coming nights can be tapped: `disabled = !nightSet.has(key)`, where the set is
 * `nights` (already not cancelled, not removed) kept to tomorrow..cap. cap = the last night or today+365,
 * whichever is earlier; month navigation stops there. Busy (saving) disables every day and the arrows.
 */
export function PauseCalendar({ nights, today, value, busy, onPick }: { nights: readonly string[]; today: string; value: string | null; busy?: boolean; onPick: (key: string) => void }) {
  const min = addDaysToKey(today, 1);
  const yearOut = addDaysToKey(today, 365);
  const sorted = nights.filter((k) => k >= min && k <= yearOut).sort();
  const nightSet = new Set(sorted);
  const max = sorted.length ? sorted[sorted.length - 1] : min;
  const [picked, setYm] = useState(monthOf(value && nightSet.has(value) ? value : sorted[0] ?? min));
  // Clamp: if the nights change while open, never sit on a month outside min..max.
  const ym = picked < monthOf(min) ? monthOf(min) : picked > monthOf(max) ? monthOf(max) : picked;
  const [y, m] = ym.split('-').map(Number);
  const first = `${ym}-01`;
  const lead = (weekdayOfKey(first) + 6) % 7;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${ym}-${pad(i + 1)}`)];
  const prevOff = !!busy || ym <= monthOf(min);
  const nextOff = !!busy || ym >= monthOf(max);
  return (
    <div className="pu-card pu-cal" data-testid="evs-nights">
      <div className="pu-cal-head">
        <button type="button" className="pu-cal-nav" aria-label="Previous month" disabled={prevOff} onClick={() => setYm(shiftMonth(ym, -1))}>&lsaquo;</button>
        <b data-testid="pu-cal-month">{MONTH_NAMES[m - 1]} {y}</b>
        <button type="button" className="pu-cal-nav" aria-label="Next month" disabled={nextOff} onClick={() => setYm(shiftMonth(ym, 1))}>&rsaquo;</button>
      </div>
      <div className="pu-cal-grid" role="grid">
        {HEAD.map((h, i) => <i key={`h${i}`} className="pu-cal-dow" aria-hidden="true">{h}</i>)}
        {cells.map((k, i) => k === null ? <span key={`b${i}`} /> : (
          <button key={k} type="button" className="pu-cal-day" aria-label={shortDay(k)} aria-pressed={value === k} disabled={!!busy || !nightSet.has(k)} onClick={() => onPick(k)}>{Number(k.slice(8))}</button>
        ))}
      </div>
    </div>
  );
}
