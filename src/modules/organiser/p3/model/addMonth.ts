import { addDaysToKey, weekdayOfKey } from '@/lib/londonDate';
import { fullDate } from '../../shared/dateWords';
import { commandErrorMessage, isNetworkFailure, isVersionConflict } from '../../shared/selfServeErrors';
import { DATE_WHY } from './dates';
import { timeWord } from './time';
import type { IsoDate } from './types';

/**
 * "Add next month" (plans/FEATURE-add-next-month.md, website slice B): the next block of a
 * course's weekly classes, sent as ONE owner_add_next_block_v1 call (admin #3642; all or
 * nothing on the server). Pure: the sheet's preview, its defaults, its refusals and the
 * server's errors in the sheet's words, and the "Class n of N" numbering inside a block.
 */

/** owner_add_next_block_v1 refuses a block of more than 16 (count_over_cap). */
export const BLOCK_MAX = 16;

export const MONTH_COPY = {
  button: 'Add next month',
  title: 'Add next month',
  paused: 'Make the course live again to add next month.',
  ended: DATE_WHY.closed.replace('This event', 'This course'),
  notLive: 'Put the course live first to add next month.',
  intro: (time: string | null) =>
    `Classes repeat weekly${time ? `, ${time}` : ''}, like this month. Pick the first date and how many. Dancers see nothing until you tap Add.`,
  first: 'First class',
  count: 'Classes',
  foot: 'Venue and teachers stay the same. New month, new sale: last month\u2019s tickets do not carry over. Set this month\u2019s tickets after adding.',
  go: (n: number) => (n === 1 ? 'Add 1 class' : `Add ${n} classes`),
  sending: 'Adding\u2026',
  done: (n: number) => (n === 1 ? '1 class added' : `${n} classes added`),
  cap16: `A course can have ${BLOCK_MAX} classes at most.`,
  past: (day: IsoDate, today: IsoDate) => `${fullDate(day, today)} has passed. Pick today or later.`,
  /** first_date_past from the server (the sheet blocks past dates, so this is a stale clock): the refusal names no date. */
  pastServer: 'Not added. The first class has passed. Pick today or later.',
  notCourse: 'This is not a course, so it cannot have a next month.',
  taken: (day: IsoDate, today: IsoDate) => `${fullDate(day, today)} already has a date.`,
  skip: 'Skip this date',
  nothingLeft: 'Every date is skipped. Pick another first date or more classes.',
  conflict: 'Not added. Someone else just changed this course. Your changes are kept. Check them, then tap Add again.',
  offline: 'Not added. No signal. Your changes are kept.',
  signedOut: 'Not added. You were signed out. Your changes are kept.',
  tryAgain: 'Try again',
  signIn: 'Sign in again',
} as const;

export interface MonthDraft {
  first: IsoDate;
  count: number;
  /** Dates of the block left out (p_skip); cleared when first or count changes. */
  skip: IsoDate[];
}

const isKey = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

/** The block's weekly dates before skips: `count` dates from `first`, a week apart (calendar keys, so DST never moves a day). */
export function blockDates(first: IsoDate, count: number): IsoDate[] {
  if (!isKey(first)) return [];
  const n = Math.max(0, Math.min(BLOCK_MAX, Math.floor(count)));
  return Array.from({ length: n }, (_, i) => addDaysToKey(first, 7 * i));
}

export interface PreviewRow { date: IsoDate; label: string }

/** "Class i of n \u00b7 Wednesday 6 January 2027": the dates the server will add (skips dropped, n counts what is left). */
export function monthPreview(d: MonthDraft, today: IsoDate): PreviewRow[] {
  const skip = new Set(d.skip);
  const left = blockDates(d.first, d.count).filter((x) => !skip.has(x));
  return left.map((date, i) => ({ date, label: `Class ${i + 1} of ${left.length} \u00b7 ${fullDate(date, today)}` }));
}

type DateLike = { occurrence_date: string; lifecycle_status: string };

/**
 * The first class a week after the last running class; if that has passed, the first day on or
 * after today with the same weekday. No running class: today.
 */
export function defaultFirstDate(dates: ReadonlyArray<DateLike>, today: IsoDate): IsoDate {
  const running = dates.filter((x) => x.lifecycle_status !== 'cancelled').map((x) => x.occurrence_date).filter(isKey).sort();
  const last = running[running.length - 1];
  if (!last) return today;
  const next = addDaysToKey(last, 7);
  if (next >= today) return next;
  const gap = (weekdayOfKey(last) - weekdayOfKey(today) + 7) % 7;
  return addDaysToKey(today, gap);
}

/** The course's usual class count (course_total_sessions), 1..16; none stored: 4. */
export const defaultCount = (total: number | null | undefined): number =>
  typeof total === 'number' && Number.isFinite(total) ? Math.max(1, Math.min(BLOCK_MAX, Math.floor(total))) : 4;

export interface MonthProblem {
  text: string;
  /** A date that already exists: the note offers "Skip this date" for it. */
  skipDate?: IsoDate;
}

/** What stops Add before anything is sent; null = it can be sent. `taken` = every stored date and every removed date. */
export function monthProblem(d: MonthDraft, today: IsoDate, taken: ReadonlySet<string>): MonthProblem | null {
  if (!isKey(d.first)) return { text: 'Pick the first class.' };
  if (d.first < today) return { text: MONTH_COPY.past(d.first, today) };
  if (d.count > BLOCK_MAX) return { text: MONTH_COPY.cap16 };
  const rows = monthPreview(d, today);
  if (!rows.length) return { text: MONTH_COPY.nothingLeft };
  const clash = rows.find((r) => taken.has(r.date));
  if (clash) return { text: MONTH_COPY.taken(clash.date, today), skipDate: clash.date };
  return null;
}

/** The sheet's controls for the course as read: the button, or the line that says why not. */
export function monthAccess(lifecycle: string): { can: boolean; why: string | null } {
  if (lifecycle === 'live') return { can: true, why: null };
  if (lifecycle === 'paused') return { can: false, why: MONTH_COPY.paused };
  if (lifecycle === 'ended' || lifecycle === 'archived') return { can: false, why: MONTH_COPY.ended };
  return { can: false, why: MONTH_COPY.notLive };
}

export type MonthFailure =
  | { kind: 'taken'; date: IsoDate | null; text: string }
  | { kind: 'closed'; text: string }
  | { kind: 'conflict' | 'offline' | 'signedOut' | 'other'; text: string };

/** owner_add_next_block_v1 / _cmd_series_add_block_p5 refusals (read on prod 2026-12-22) in the sheet's words. */
export function monthFailure(error: unknown, today: IsoDate): MonthFailure {
  if (isNetworkFailure(error)) return { kind: 'offline', text: MONTH_COPY.offline };
  const msg = String((error as { message?: unknown } | null)?.message ?? '');
  const code = String((error as { code?: unknown } | null)?.code ?? '');
  // an anon call is refused by Postgres itself (42501 permission denied), not by the command
  if (/authentication_required|jwt expired/i.test(msg) || code === 'PGRST301' || code === '42501') return { kind: 'signedOut', text: MONTH_COPY.signedOut };
  // read a taken date BEFORE the version check, so a refusal naming the date keeps its Skip link
  const taken = msg.match(/date_(?:taken|removed):\s*(\d{4}-\d{2}-\d{2})?/);
  if (taken) return { kind: 'taken', date: taken[1] ?? null, text: taken[1] ? MONTH_COPY.taken(taken[1], today) : 'One of these days already has a date.' };
  if (isVersionConflict(error)) return { kind: 'conflict', text: MONTH_COPY.conflict };
  if (/first_date_past/.test(msg)) return { kind: 'other', text: MONTH_COPY.pastServer };
  if (/invalid_transition: not_a_course/.test(msg)) return { kind: 'other', text: MONTH_COPY.notCourse };
  if (/date_cap/.test(msg)) return { kind: 'other', text: DATE_WHY.cap };
  if (/count_over_cap/.test(msg)) return { kind: 'other', text: MONTH_COPY.cap16 };
  if (/nothing_left/.test(msg)) return { kind: 'other', text: MONTH_COPY.nothingLeft };
  if (/invalid_transition: paused/.test(msg)) return { kind: 'closed', text: MONTH_COPY.paused };
  if (/invalid_transition: (ended|archived)/.test(msg)) return { kind: 'closed', text: MONTH_COPY.ended };
  if (/invalid_transition: not_live/.test(msg)) return { kind: 'closed', text: MONTH_COPY.notLive };
  return { kind: 'other', text: commandErrorMessage(error) };
}

/** "7pm to 8pm" from the course's usual session; null when it has no start. */
export function usualTime(s: { start: string | null; end: string | null } | null | undefined): string | null {
  if (!s?.start) return null;
  return s.end ? `${timeWord(s.start)} to ${timeWord(s.end)}` : timeWord(s.start);
}

type BlockDate = DateLike & { id: string; block_no?: number | null };

/**
 * "Class n of N" for every running date of a course: n counts inside the date's block (block_no;
 * null = block 1) and N is the block's running count. Cancelled dates and breaks are not classes.
 */
export function classNumbers(dates: ReadonlyArray<BlockDate>, removed: ReadonlyArray<string>): Map<string, { n: number; of: number }> {
  const breaks = new Set(removed);
  const blocks = new Map<number, BlockDate[]>();
  for (const d of dates) {
    if (d.lifecycle_status === 'cancelled' || breaks.has(d.occurrence_date)) continue;
    const b = d.block_no ?? 1;
    blocks.set(b, [...(blocks.get(b) ?? []), d]);
  }
  const out = new Map<string, { n: number; of: number }>();
  for (const list of blocks.values()) {
    list.sort((a, b) => a.occurrence_date.localeCompare(b.occurrence_date));
    list.forEach((d, i) => out.set(d.id, { n: i + 1, of: list.length }));
  }
  return out;
}

export const classTag = (c: { n: number; of: number }): string => `Class ${c.n} of ${c.of}`;
