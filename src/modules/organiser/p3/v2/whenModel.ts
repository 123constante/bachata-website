// "When is it?" (three answers for a repeating event's dates): what the event has now, what the sheet's choices mean, and the
// commands a save sends. Pure: no React, no network. The server contract is admin docs/briefs/when-dates-contract.md.
import { addDaysToKey, weekdayOfKey } from '@/lib/londonDate';
import { fullDate, WEEKDAY_NAMES } from '@/modules/organiser/shared/dateWords';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { stopRepeatingCommand } from '@/modules/organiser/events/eventModel';
import { blankDraft, draftOfRule, endWords, patternWords, rulePayload, type RepeatDraft } from '@/modules/organiser/p3/model/repeat';
import { addDateCommand, cancelCommand, skipDateCommand, unskipDateCommand, upsertCommand, type OwnerCommand } from '@/modules/organiser/shared/seriesCommands';

export type Answer = 'week' | 'month' | 'pick';
export const MAX_DATES = 30;
const WEEKS_SHOWN = 8;
const MONTH_DATES_SHOWN = 6;
const NTH_WORDS = ['first', 'second', 'third', 'fourth', 'last'];
const NTH_SHORT = ['1st', '2nd', '3rd', '4th', 'last'];
/** The sheet's week chips (0 = 1st .. 3 = 4th, 4 = Last) as the rule stores them. */
const NTH_STORED = [1, 2, 3, 4, -1];

export interface ComingDate { id: string; date: string; version: number; cancelled: boolean; sold: number; booked: boolean; byHand: boolean }
export interface Suggestion { kind: 'week' | 'month'; wd: number; nths: number[]; count: number }

/** The less common choices, under "More options". `day`: monthly on a date number (null = on a weekday). `count`: stop after. */
export interface MoreChoices { every: number; also: number[]; day: number | null; count: number | null }
export const NO_MORE: MoreChoices = { every: 1, also: [], day: null, count: null };
export const hasMore = (m: MoreChoices): boolean => m.every !== 1 || m.also.length > 0 || m.day !== null || m.count !== null;

/** What the server holds now, in the sheet's own terms. */
export interface WhenFacts {
  seriesId: string;
  name: string;
  version: number;
  hasRule: boolean;
  /** The saved answer; null = a saved rule the sheet has no buttons for (`unusual` says it in words). */
  answer: Answer | null;
  unusual: string | null;
  wd: number;
  nths: number[];
  more: MoreChoices;
  /** Dates from today on, cancelled ones too, soonest first. */
  coming: ComingDate[];
  /** Past nights that were on, oldest first. */
  last: string[];
  /** Skipped dates from today on (removed_dates). */
  skipped: string[];
  startDate: string | null;
  /** The first weekly night the sheet shows. */
  first: string;
  suggest: Suggestion | null;
}

/** What is chosen on the sheet. `added`: picked dates the event does not have yet. */
export interface WhenChoices extends MoreChoices { ans: Answer | null; wd: number; nths: number[]; off: string[]; added: string[]; first: string }

// ---- words and date maths -------------------------------------------------------------

/** "Sat 16 Jan" */
export const shortLabel = (iso: string): string => {
  const [day, n, month] = fullDate(iso).split(' ');
  return `${day.slice(0, 3)} ${n} ${month.slice(0, 3)}`;
};
/** Lists inside the sheet use the day and month only: "16 Jan". */
export const dayLabel = (iso: string): string => shortLabel(iso).slice(4);
export const listJoin = (a: readonly string[]): string => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
export const nthWords = (nths: readonly number[], words = NTH_WORDS): string => listJoin([...nths].sort((a, b) => a - b).map((i) => words[i]));
export const nextWeekday = (from: string, wd: number): string => addDaysToKey(from, (wd - weekdayOfKey(from) + 7) % 7);
export const monthOf = (iso: string): [number, number] => [Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1];

const monthKey = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
export const monthDays = (y: number, m: number): string[] =>
  Array.from({ length: new Date(Date.UTC(y, m + 1, 0)).getUTCDate() }, (_, i) => monthKey(y, m, i + 1));

/** The dates of month (y, m) that a month rule gives: week chips `nths` on weekday `wd`. */
function monthRuleDates(y: number, m: number, wd: number, nths: readonly number[]): string[] {
  const all = monthDays(y, m).filter((d) => weekdayOfKey(d) === wd);
  return [...new Set(nths.map((i) => (i === 4 ? all[all.length - 1] : all[i])))].sort();
}

/** The dates the sheet lists for its choices: 8 weeks, or the next 6 of a month rule. */
export function ruleDates(c: WhenChoices, facts: Pick<WhenFacts, 'startDate'>, today: string): string[] {
  if (c.ans === 'week') {
    const days = [c.wd, ...c.also];
    const want = Math.min(WEEKS_SHOWN, c.count ?? WEEKS_SHOWN);
    const weekly: string[] = [];
    for (let i = 0; weekly.length < want && i < 400; i += 1) {
      const d = addDaysToKey(c.first, i);
      if (days.includes(weekdayOfKey(d)) && Math.floor(i / 7) % c.every === 0) weekly.push(d);
    }
    return weekly;
  }
  if (c.ans !== 'month' || (c.day === null && !c.nths.length)) return [];
  // A draft can start later than today; the server makes nothing before its start.
  const from = facts.startDate && facts.startDate > today ? facts.startDate : today;
  const [y, m] = monthOf(from);
  const out: string[] = [];
  const want = Math.min(MONTH_DATES_SHOWN, c.count ?? MONTH_DATES_SHOWN);
  for (let i = 0; out.length < want && i < 48; i += c.every) {
    const yy = y + Math.floor((m + i) / 12);
    const mm = (m + i) % 12;
    // A month without the date number (30 February) has no night.
    const found = c.day === null ? monthRuleDates(yy, mm, c.wd, c.nths) : monthDays(yy, mm).slice(c.day - 1, c.day);
    out.push(...found.filter((d) => d >= from));
  }
  return out.slice(0, want);
}

// ---- what the event has now -----------------------------------------------------------

const isPlain = (d: RepeatDraft) => d.interval === 1 && d.end === 'none' && (d.freq === 'weekly' ? d.weekdays.length === 1 : d.monthBy === 'nth');

function unusualWords(rule: unknown, d: RepeatDraft | null, today: string): string {
  if (!d) {
    const m = (rule as { monthly?: { kind?: unknown; weekday?: unknown } } | null)?.monthly;
    const day = WEEKDAY_NAMES[Number(m?.weekday)];
    return m?.kind === 'weekday_except_last' && day ? `Every ${day} except the last of the month` : 'A pattern set by the Bachata Calendar team';
  }
  const words = d.freq === 'weekly' && d.interval === 2 && d.weekdays.length === 1 ? `Every other ${WEEKDAY_NAMES[d.weekdays[0]]}` : patternWords(d);
  return d.end === 'none' ? words : `${words}, ${endWords(d, today)}`;
}

/** The last nights of picked dates, when 3 or more of them in a row keep one clear pattern. */
export function suggestionOf(last: readonly string[]): Suggestion | null {
  if (last.length < 3) return null;
  const wd = weekdayOfKey(last[last.length - 1]);
  const run = (follows: (a: string, b: string) => boolean): number => {
    let n = 1;
    for (let i = last.length - 1; i > 0 && follows(last[i - 1], last[i]); i -= 1) n += 1;
    return n;
  };
  const weeks = run((a, b) => addDaysToKey(a, 7) === b);
  if (weeks >= 3) return { kind: 'week', wd, nths: [], count: weeks };
  const fits = (d: string, i: number) => monthRuleDates(...monthOf(d), wd, [i])[0] === d;
  const nextMonth = (a: string, b: string) => { const [y, m] = monthOf(a); const [y2, m2] = monthOf(b); return y2 * 12 + m2 - (y * 12 + m) === 1; };
  let best: Suggestion | null = null;
  for (let i = 0; i < 5; i += 1) {
    if (!fits(last[last.length - 1], i)) continue;
    const n = run((a, b) => nextMonth(a, b) && fits(a, i));
    if (n >= 3 && n > (best?.count ?? 0)) best = { kind: 'month', wd, nths: [i], count: n };
  }
  return best;
}

export function factsOf(ws: EventWorkspace, today: string): WhenFacts {
  const s = ws.series;
  const raw = s.recurrence_rule as { mode?: unknown } | null;
  const hasRule = !!raw && typeof raw === 'object';
  // A stored list of dates ("custom") reads as picked dates; saving it takes the list off first (it is still a rule to the server).
  const picked = !hasRule || raw.mode === 'custom';
  const d = picked ? null : draftOfRule(raw);
  // A stored last date has no button here: it stays in words.
  const week = !!d && d.freq === 'weekly' && d.end !== 'until_date';
  const month = !!d && d.freq === 'monthly' && d.end !== 'until_date' && (d.monthBy === 'day' || d.nths.every((n) => NTH_STORED.includes(n)));
  const answer: Answer | null = picked ? 'pick' : week ? 'week' : month ? 'month' : null;
  const rows = [...ws.dates].sort((a, b) => a.occurrence_date.localeCompare(b.occurrence_date));
  const coming = rows.filter((r) => r.occurrence_date >= today).map((r): ComingDate => ({
    id: r.id, date: r.occurrence_date, version: r.version, cancelled: r.lifecycle_status === 'cancelled', sold: r.tickets_sold ?? 0,
    booked: (r.tickets_sold ?? 0) + (r.going ?? 0) + (r.guest_list ?? 0) > 0, byHand: r.added_by_hand === true,
  }));
  const last = rows.filter((r) => r.occurrence_date < today && r.lifecycle_status !== 'cancelled').map((r) => r.occurrence_date);
  const skipped = (s.removed_dates ?? []).filter((x) => x >= today).sort();
  const live = coming.filter((c) => !c.cancelled);
  const suggest = picked && live.length === 0 ? suggestionOf(last) : null;
  const seed = live[0]?.date ?? last[last.length - 1] ?? s.default_start_date ?? today;
  const wd = suggest?.wd ?? (week ? d.weekdays[0] : month ? d.weekday : weekdayOfKey(seed));
  const natural = nextWeekday(s.default_start_date && s.default_start_date > today ? s.default_start_date : today, wd);
  const onDay = (x: string) => weekdayOfKey(x) === wd;
  // The first night on the list, or the first skipped one before it (so it can be brought back), at most a list's length earlier.
  const firstOn = coming.find((c) => onDay(c.date) && !c.byHand)?.date ?? null;
  const firstOff = firstOn ? skipped.find((x) => onDay(x) && x < firstOn && x > addDaysToKey(firstOn, -7 * WEEKS_SHOWN)) : undefined;
  return {
    seriesId: s.id, name: s.name, version: s.version, hasRule, answer, wd, coming, last, skipped, suggest,
    unusual: answer === null || (d && !isPlain(d)) ? unusualWords(raw, d, today) : null,
    more: !d || answer === null ? NO_MORE : {
      every: d.interval,
      also: week ? d.weekdays.filter((x) => x !== wd) : [],
      day: month && d.monthBy === 'day' ? d.day : null,
      count: d.end === 'after_count' ? d.count : null,
    },
    nths: suggest ? suggest.nths : month ? d.nths.map((n) => NTH_STORED.indexOf(n)) : [],
    startDate: s.default_start_date ?? null,
    first: answer === 'week' ? firstOff ?? firstOn ?? natural : natural,
  };
}

/** A plain weekly rule that only adds a last date: the screens keep their weekly "ends after" words. */
const endsWeekly = (rule: unknown): boolean => {
  const d = draftOfRule(rule);
  return d?.freq === 'weekly' && d.interval === 1 && d.weekdays.length === 1 && d.end === 'until_date';
};

/**
 * How a series says it repeats, as a heading and as a Repeats value. null = keep the weekday words: a weekly series, a course, a one-off,
 * a festival, and an ended series with no stored rule.
 */
export function dateWords(ws: EventWorkspace, today: string): { heading: string; value: string } | null {
  const s = ws.series;
  if (s.format === 'course' || s.format === 'one_off' || s.format === 'festival' || (s.recurrence_rule == null && s.lifecycle_status === 'ended')) return null;
  const f = factsOf(ws, today);
  if ((f.answer === 'week' && !f.unusual) || endsWeekly(s.recurrence_rule)) return null;
  if (f.answer === 'pick') return { heading: 'All dates', value: 'Dates you pick' };
  if (f.unusual) return { heading: 'All dates', value: f.unusual };
  const days = `${nthWords(f.nths, NTH_SHORT)} ${WEEKDAY_NAMES[f.wd]}`;
  const heading = days.charAt(0).toUpperCase() + days.slice(1);
  return { heading, value: `${heading} of the month` };
}

export const startChoices = (f: WhenFacts): WhenChoices => ({
  ans: f.suggest ? null : f.answer, wd: f.wd, nths: f.nths, off: f.skipped, added: [], first: f.first, ...f.more,
});

/** The picked list: every date that is on, plus the ones added on the sheet. */
export const pickedDates = (f: WhenFacts, c: WhenChoices): string[] => {
  const gone = new Set(f.coming.filter((x) => x.cancelled).map((x) => x.date));
  return [...new Set([...f.coming.map((x) => x.date), ...c.added])].filter((d) => !gone.has(d)).sort();
};

// ---- what a save sends ----------------------------------------------------------------

/** The dates a preview named: deleted, and booked ones that would be cancelled. */
export interface Shown { remove: string[]; cancel: string[] }
export type Step =
  | { target: 'series'; command: OwnerCommand; /** This command changes the rule: it is previewed, and carries `shown`. */ rule?: true }
  | { target: 'occurrence'; id: string; version: number; command: OwnerCommand };

function draftOfChoices(c: WhenChoices): RepeatDraft {
  const d: RepeatDraft = { ...blankDraft(c.wd), interval: c.every, ...(c.count === null ? {} : { end: 'after_count' as const, count: c.count }) };
  if (c.ans === 'week') return { ...d, weekdays: [c.wd, ...c.also].sort((a, b) => a - b) };
  return { ...d, freq: 'monthly', ...(c.day === null ? { nths: c.nths.map((i) => NTH_STORED[i]) } : { monthBy: 'day' as const, day: c.day }) };
}
const ruleOf = (c: WhenChoices): Record<string, unknown> => rulePayload(draftOfChoices(c));

/** The chosen rule in words, when it uses anything under "More options"; null = the sheet's plain sentence. */
export const moreWords = (c: WhenChoices, today: string): string | null => {
  if (!hasMore(c)) return null;
  const d = draftOfChoices(c);
  const words = d.freq === 'weekly' && d.interval === 2 && d.weekdays.length === 1 ? `Every other ${WEEKDAY_NAMES[d.weekdays[0]]}` : patternWords(d);
  return d.end === 'none' ? words : `${words}, ${endWords(d, today).replace(/ times?$/, (m) => (m.endsWith('s') ? ' nights' : ' night'))}`;
};

const sameMore = (a: MoreChoices, b: MoreChoices) =>
  a.every === b.every && a.day === b.day && a.count === b.count && sameNths(a.also, b.also);

const sameNths = (a: readonly number[], b: readonly number[]) => [...a].sort().join() === [...b].sort().join();

/** Is there enough chosen to save? */
export const complete = (f: WhenFacts, c: WhenChoices): boolean =>
  c.ans !== null && (c.ans !== 'month' || c.day !== null || c.nths.length > 0) && (c.ans !== 'pick' || pickedDates(f, c).length > 0);

/** Does the save change how the event repeats? */
function switches(f: WhenFacts, c: WhenChoices): boolean {
  if (!complete(f, c)) return false;
  // The saved rule stays when nothing about it was chosen again; a stored date list goes only with a real change.
  if (c.ans === 'pick') return f.hasRule && (f.answer !== 'pick' || c.added.length > 0);
  // A draft's first night moved before its start date: the rule makes nothing earlier until the start moves too.
  const earlier = c.ans === 'week' && (f.startDate ?? '') > c.first;
  return c.ans !== f.answer || c.wd !== f.wd || earlier || (c.ans === 'month' && !sameNths(c.nths, f.nths)) || !sameMore(c, f.more);
}

/** The change of rule on its own: the steps a preview runs, and a save starts with. */
export function switchSteps(f: WhenFacts, c: WhenChoices, today: string): Step[] {
  if (!switches(f, c)) return [];
  if (c.ans === 'pick') return [{ target: 'series', rule: true, command: stopRepeatingCommand(f.coming.filter((x) => !x.cancelled).map((x) => x.id)) }];
  const rule: Step = { target: 'series', rule: true, command: { kind: 'series.set_recurrence', payload: ruleOf(c) } };
  if (c.ans !== 'week') return [rule];
  const start: Step = { target: 'series', command: upsertCommand({ name: f.name, default_start_date: c.first }) };
  // With no rule yet the start date moves nothing, so a later first night is simply where the rule begins.
  if (!f.hasRule) return c.first > nextWeekday(today, c.wd) || (f.startDate ?? '') > c.first ? [start, rule] : [rule];
  // With a rule, a start moved LATER would take dates off that no preview names: those nights are skipped instead (earlySaved).
  return (f.startDate ?? '') > c.first ? [rule, start] : [rule];
}

/** Repeating nights already on the list before the chosen first night: a save takes them off. */
function earlySaved(f: WhenFacts, c: WhenChoices): ComingDate[] {
  if (c.ans !== 'week' || !f.hasRule || f.answer === 'pick') return [];
  return f.coming.filter((x) => !x.cancelled && !x.byHand && x.date < c.first && [c.wd, ...c.also].includes(weekdayOfKey(x.date)));
}

export interface WhenPlan {
  steps: Step[];
  /** The rule changes now; the nights to skip are only known once it has (read the event again, then plan again). */
  again: boolean;
  /** Booked dates that would be cancelled: a save needs one reason for them. */
  asks: string[];
}

/**
 * The next batch for these choices; null = nothing to send. `refused`: dates the server said are booked (or have raffle entries).
 * A booked night is cancelled with the reason, never quietly skipped.
 */
export function planOf(f: WhenFacts, c: WhenChoices, today: string, opts: { shown?: Shown | null; refused?: readonly string[]; reason?: string | null } = {}): WhenPlan | null {
  if (!complete(f, c)) return null;
  const early = earlySaved(f, c);
  const isBooked = (x: ComingDate) => x.booked || !!opts.refused?.includes(x.date);
  const change = switchSteps(f, c, today);
  if (change.length) {
    const cancel = opts.shown?.cancel ?? [];
    const asks = [...new Set([...cancel, ...early.filter(isBooked).map((x) => x.date)])].sort();
    return { steps: [...change, ...addSteps(f, c)], again: c.ans !== 'pick', asks };
  }
  if (c.ans === 'pick') {
    const steps = addSteps(f, c);
    return steps.length ? { steps, again: false, asks: [] } : null;
  }
  const grid = ruleDates(c, f, today);
  const off = f.coming.filter((x) => !x.cancelled && (early.includes(x) || (grid.includes(x.date) && c.off.includes(x.date))));
  const back = f.skipped.filter((d) => grid.includes(d) && !c.off.includes(d));
  const steps: Step[] = [
    ...back.map((d): Step => ({ target: 'series', command: unskipDateCommand(d) })),
    ...off.map((x): Step => (isBooked(x)
      ? { target: 'occurrence', id: x.id, version: x.version, command: cancelCommand(opts.reason ?? '') }
      : { target: 'series', command: skipDateCommand(x.id) })),
  ];
  return steps.length ? { steps, again: false, asks: off.filter(isBooked).map((x) => x.date) } : null;
}

const addSteps = (f: WhenFacts, c: WhenChoices): Step[] => {
  if (c.ans !== 'pick') return [];
  const have = new Set(f.coming.map((x) => x.date));
  return [...c.added].filter((d) => !have.has(d)).sort().map((d) => ({ target: 'series', command: addDateCommand(d) }));
};

/** Every date that would come off if this were saved, soonest first. */
export const comingOff = (f: WhenFacts, c: WhenChoices, shown: Shown | null): string[] =>
  [...new Set([...(shown ? [...shown.remove, ...shown.cancel] : []), ...earlySaved(f, c).map((x) => x.date)])].sort();

/** Something on the sheet is not saved yet (also an answer that is not finished). */
export const isDirty = (f: WhenFacts, c: WhenChoices, today: string): boolean =>
  planOf(f, c, today) !== null || (c.ans !== startChoices(f).ans && c.ans !== null && !complete(f, c));
