import { useRef, useState } from 'react';
import { V2Sheet } from './V2Sheet';
import { V2 } from './copy';
import { WEEKDAY_NAMES } from '../../shared/dateWords';
import { MAX_UPCOMING, endWithinCap, maxRuleEnd } from '../../events/dateCap';
import { addDaysToKey, weekdayOfKey } from '@/lib/londonDate';
import { flags } from '@/lib/featureFlags';
import type { EventWorkspace } from '../../events/eventModel';
import { useRepeatDryRun, type RepeatPick } from './useRepeatDryRun';
import { shortDate } from './EventShell';
import { RepeatSheetOften } from './GapSheets';
import { REPEAT_FAIL, REPEAT_WHY, firstWeeks, oftenOfRule, onPattern, sameFortnight, type Often, type OftenPick } from '../model/repeat';

const E = V2.every;

/** How the event repeats, as the sheet hands it on: part of the pick every caller sends. */
export type RepeatPattern = Pick<RepeatPick, 'often' | 'anchor' | 'keepEnd'>;
/** What a sheet that shows its own failed save reads of the answer. */
export type SaveAnswer = { ok: boolean; error: string | null; busy?: boolean; raw?: { network: boolean } | null } | undefined;

interface RepeatSheetProps {
  ws: EventWorkspace; day: number; endedOn: string | null; startDate: string; today: string;
  /** Save even the day and end it opened with: the event does not repeat yet. */
  always?: boolean;
  onSave: (day: number, end: string | null, pattern?: RepeatPattern) => void | Promise<unknown>;
  /** A booked date the change would remove: go to where it is cancelled. Absent: the sheet closes on that date's own page. */
  onCancelDate?: (date: string, id: string | null) => void;
  onClose: () => void;
}

type Dated = EventWorkspace['dates'][number];
const bookedOf = (x: Dated) => (x.tickets_sold ?? 0) + (x.going ?? 0) + (x.guest_list ?? 0);

/** Coming dates with people on them that a pattern has no night for: they would be cancelled. */
export function bookedOffPattern(ws: EventWorkspace, today: string, pick: OftenPick, end: string | null): { date: string; id: string | null }[] {
  return ws.dates.filter((x) => x.occurrence_date >= today && x.lifecycle_status !== 'cancelled' && bookedOf(x) > 0
    && (!onPattern(x.occurrence_date, pick) || (!!end && x.occurrence_date > end))).map((x) => ({ date: x.occurrence_date, id: x.id }));
}

/** The 30 coming dates cap for a pattern that skips weeks: only the nights it really has count. */
export function patternWithinCap(pick: OftenPick, first: string, today: string, end: string): boolean {
  if (end > maxRuleEnd(today)) return false;
  let n = 0;
  for (let k = first; k <= end; k = addDaysToKey(k, 7)) if (onPattern(k, pick)) n += 1;
  return n <= MAX_UPCOMING;
}

const people = (n: number) => (n > 0 ? `${n} ${n === 1 ? 'person' : 'people'} booked` : 'People are booked');

/** "Repeats" with how often: every week, every 2 weeks, every week except the last. */
function OftenSheet({ ws, day: shownDay, endedOn, startDate, today, always, onSave, onCancelDate, onClose }: RepeatSheetProps) {
  const rule = always ? null : (ws.series.recurrence_rule as { mode?: unknown; anchor_date?: unknown; weekdays?: unknown; monthly?: { weekday?: unknown }; end?: { kind?: unknown } } | null);
  // the rule's own weekday, not that of a date that was moved
  const ownDay = rule?.mode === 'weekly' && Array.isArray(rule.weekdays) && rule.weekdays.length === 1 ? rule.weekdays[0] : rule?.monthly?.weekday;
  const day = typeof ownDay === 'number' ? ownDay : shownDay;
  const stored = oftenOfRule(rule);
  const coming = ws.dates.filter((x) => x.occurrence_date >= today && x.lifecycle_status !== 'cancelled').sort((a, b) => a.occurrence_date.localeCompare(b.occurrence_date));
  const from = startDate > today ? startDate : today;
  const [d, setD] = useState(day);
  const [often, setOften] = useState<Often | null>(always ? 'weekly' : stored);
  const [end, setEnd] = useState(endedOn ?? '');
  const [startPick, setStartPick] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<boolean | string>(false);
  const going = useRef(false);

  const weeks = firstWeeks(d, from);
  // the half the event runs in now: its stored first week, else its next date on this weekday
  const seen = typeof rule?.anchor_date === 'string' && weekdayOfKey(rule.anchor_date) === d ? rule.anchor_date : coming.find((x) => weekdayOfKey(x.occurrence_date) === d)?.occurrence_date;
  const startNow = stored === 'fortnightly' && d === day && seen && sameFortnight(seen, weeks[1]) ? 1 : 0;
  const start = startPick ?? startNow;
  const endVal = end || null;
  const newPattern = always || d !== day || often !== stored || (often === 'fortnightly' && start !== startNow);
  const changed = newPattern || endVal !== endedOn;
  const keepEnd = !!rule && rule.end?.kind === 'after_count' && endVal === endedOn;
  const keepable = rule?.mode === 'weekly' || rule?.mode === 'monthly';
  const closed = !always && !['live', 'paused', 'draft'].includes(ws.series.lifecycle_status);
  const problem = closed ? (ws.series.lifecycle_status === 'ended' ? REPEAT_WHY.ended : ws.series.lifecycle_status === 'archived' ? REPEAT_WHY.archived : REPEAT_WHY.review)
    : changed && !often && (d !== day || !keepable) ? 'Pick how often it repeats.'
    : !changed || !endVal || keepEnd ? null
    : weekdayOfKey(endVal) !== d ? V2.lastDateWeekday(WEEKDAY_NAMES[d])
    : endVal < today ? V2.lastDatePast
    : often === 'fortnightly' && endVal < weeks[start] ? REPEAT_FAIL.until_before_start
    : !(often && often !== 'weekly' ? patternWithinCap({ day: d, often, anchor: weeks[start] }, weeks[0], today, endVal) : endWithinCap({ today, startDate }, endVal)) ? E.repeatCap
    : null;
  const pattern: RepeatPattern = {
    ...(newPattern && often ? { often, ...(often === 'fortnightly' ? { anchor: weeks[start] } : {}) } : { often: 'keep' as const }),
    ...(keepEnd ? { keepEnd } : {}),
  };
  const dry = useRepeatDryRun(ws, changed && !problem ? { ...pattern, day: d, end: endVal } : null);
  const bookedOn = (date: string) => people(ws.dates.filter((x) => x.occurrence_date === date).reduce((n, x) => n + bookedOf(x), 0));
  // An event that does not repeat yet has no dry run on the server: its own booked dates are checked here.
  const hit = always && often ? bookedOffPattern(ws, today, { day: d, often, anchor: weeks[start] }, endVal)
    : dry.data?.bookedDates ?? [];

  const touch = (set: () => void) => { set(); setFailed(false); };
  const save = async () => {
    if (problem || going.current) return;
    if (!changed) { onClose(); return; }
    if (hit.length || dry.hold() || dry.off) return;
    going.current = true;
    setBusy(true); setFailed(false);
    try {
      const r = (await onSave(d, endVal, pattern)) as SaveAnswer;
      if (r?.ok === false && !r.busy) setFailed(r.raw?.network ? true : r.error || true);
    } catch { setFailed(true); } finally { going.current = false; setBusy(false); }
  };
  const cancelDate = (label: string) => {
    const b = hit.find((x) => shortDate(x.date) === label);
    if (b && onCancelDate) onCancelDate(b.date, b.id); else onClose();
  };
  // Not closed mid-save: a refusal is shown here and nowhere else.
  const close = () => { if (!going.current) onClose(); };
  return (
    <RepeatSheetOften day={d} often={often} starts={weeks.map(shortDate)} start={start} end={end} problem={problem} off={dry.off}
      adds={(dry.data?.addedDates ?? []).map(shortDate)} removes={(dry.data?.removedDates ?? []).map(shortDate)}
      booked={hit.map((x) => ({ date: shortDate(x.date), words: bookedOn(x.date) }))}
      checking={dry.checking} busy={busy} saveFailed={failed} notes={dry.checking ? null : dry.lines('fd', ['added', 'removed', 'booked'])}
      onDay={(n) => touch(() => { setD(n); setStartPick(null); })} onOften={(v) => touch(() => setOften(v))} onStart={(i) => touch(() => setStartPick(i))} onEnd={(v) => touch(() => setEnd(v))}
      onCancelDate={cancelDate} onSave={() => void save()} onClose={close} />
  );
}

/** SH-REPEAT: "Repeats" sheet (day + last date). A change shows which dates move (dry run) before it is saved. */
export function RepeatSheetV2(p: RepeatSheetProps) {
  return flags.organiserMatchEventPage ? <OftenSheet {...p} /> : <PlainSheet {...p} />;
}

/** The look before the match event page: day and last date only. */
function PlainSheet({ ws, day, endedOn, startDate, today, always, onSave, onClose }: RepeatSheetProps) {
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
