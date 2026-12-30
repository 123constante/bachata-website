// The one place that decides what a course page says about price, joining late and booking.
// Pure: the page, the organiser screen's preview and the admin editor all read this.

import { wallClockDateKey } from '@/lib/time/wallClock';
import type { EventPageSnapshot, EventPageSnapshotOccurrence } from '@/modules/event-page/types';
import { courseLadderModel } from './courseLadderModel';

type LateRule = 'unset' | 'no' | 'upto' | 'any';

export interface CourseBookingInput {
  /** Pounds; null = not typed; 0 = free. */
  coursePrice: number | null;
  oneClassPrice: number | null;
  late: LateRule;
  /** Only read when late is 'upto': the last class a new dancer may join at. */
  upTo: number;
  /** "Tue 19 Jan" for class `upTo` of the run on screen; null when that class has no date. */
  upToDate: string | null;
  /** Classes in the run on screen, cancelled ones left out. */
  classCount: number;
  /** Number of the next class in that run; null when none is left. */
  nextClass: number | null;
  /** The organiser has a booking link. */
  hasLink: boolean;
  /** The course is "just turn up" (signup rule drop_in). */
  dropIn: boolean;
  /** "Tue 26 Jan": a later run is on the page too, starting then. */
  nextRunDate?: string | null;
}

interface CoursePriceCell { amount: string; label: string; note: string | null }

export interface CourseBookingView {
  prices: CoursePriceCell[];
  /** The joining line; null = keep today's line. */
  join: { open: boolean; words: string; note: string | null } | null;
  /** How to pay, as the page words it ("Free", "At the door"); the page adds it, not courseBooking(). */
  pay?: string | null;
  /** The run after the one on screen: the stored price is the one it is sold at ("" = none to show). */
  nextCourse?: { date: string; price: string };
  /** link = the big button opens her link; words = orange words, no tap; asToday = unchanged. */
  bar: { kind: 'link'; label: string } | { kind: 'words'; words: string } | { kind: 'asToday' };
}

export const BOOK_FIRST = 'Book with the organiser first.';
export const JOIN_CLOSED = 'Joining has closed for this course.';

/** 64 -> "£64", 9.5 -> "£9.50", 0 -> "Free". */
export const pounds = (n: number): string => (n === 0 ? 'Free' : `\u00a3${Number.isInteger(n) ? n : n.toFixed(2)}`);

export function courseBooking(i: CourseBookingInput): CourseBookingView {
  const prices: CoursePriceCell[] = [];
  if (i.coursePrice != null) {
    prices.push({ amount: pounds(i.coursePrice), label: 'Whole course', note: i.classCount > 0 ? `${i.classCount} classes` : null });
  }
  if (i.oneClassPrice != null) prices.push({ amount: pounds(i.oneClassPrice), label: 'One class', note: i.coursePrice != null ? (i.dropIn ? 'Pay as you go' : 'Book each class') : null });

  const typed = prices.length > 0 || i.late !== 'unset';
  const over = i.nextClass == null;
  const started = !over && i.nextClass! > 1;
  // "Up to class 9" on an 8-class course is the same as any time.
  const late: LateRule = i.late === 'upto' && i.upTo >= i.classCount ? 'any' : i.late;
  const by = i.upToDate ? `class ${i.upTo}, ${i.upToDate}` : `class ${i.upTo}`;
  const closed = !i.dropIn && started && (late === 'no' || (late === 'upto' && i.nextClass! > i.upTo));
  const oneClass = i.oneClassPrice != null;

  let join: CourseBookingView['join'] = null;
  if (over) join = null;
  else if (i.dropIn) join = typed ? { open: true, words: 'You can drop in at any class.', note: null } : null;
  else if (closed) {
    join = {
      open: false,
      words: late === 'no' ? 'This course has started. It is closed to new joiners.' : `Joining closed after class ${i.upTo}.`,
      note: oneClass ? 'You can still book one class.' : null,
    };
  } else if (late !== 'unset') {
    const fullPrice = started && i.coursePrice != null && i.coursePrice > 0 ? `Late joiners pay the full ${pounds(i.coursePrice)}.` : null;
    const words = late === 'no' ? 'Book before the first class. You can\u2019t join after it starts.'
      : late === 'any' ? (started ? 'Started, but you can still join at any class.' : 'You can join at any class.')
        : !started ? `You can join until ${by}.`
          : i.nextClass === i.upTo ? `Last chance to join: ${by}.`
            : `Started, but you can still join until ${by}.`;
    join = { open: true, words, note: fullPrice };
  }

  let bar: CourseBookingView['bar'];
  if (!typed || over) bar = { kind: 'asToday' };
  // Closed is only this run: with the next one open the bar still books.
  else if (closed && !oneClass && !i.nextRunDate) bar = { kind: 'words', words: JOIN_CLOSED };
  else if (i.hasLink) bar = { kind: 'link', label: closed && oneClass ? 'BOOK ONE CLASS' : 'BOOK WITH THE ORGANISER' };
  else if (i.dropIn) bar = { kind: 'asToday' };
  else bar = { kind: 'words', words: BOOK_FIRST };

  const price = i.coursePrice ? pounds(i.coursePrice).slice(1) : '';
  return { prices, join, bar, ...(!over && i.nextRunDate ? { nextCourse: { date: i.nextRunDate, price } } : {}) };
}

// ---- the real page's facts, turned into the input above ----

/** The dates, each carrying the server's run number when it sent one. */
export function withRuns({ occurrences, course }: Pick<EventPageSnapshot, 'occurrences' | 'course'>): EventPageSnapshotOccurrence[] {
  const runs = new Map(course?.classes.map((c) => [c.occurrenceId, c.runNo]));
  return course ? occurrences.map((o) => ({ ...o, blockNo: runs.get(o.occurrenceId) ?? o.blockNo })) : occurrences;
}

/** How many classes the run on screen has. One run = every class, as sent. */
export function runClassCount(snapshot: EventPageSnapshot): number {
  const { rows } = courseLadderModel(withRuns(snapshot));
  const run = (rows.find((r) => r.isNext) ?? rows[rows.length - 1])?.blockNo;
  const classes = snapshot.course?.classes ?? [];
  return new Set(classes.map((c) => c.runNo)).size > 1 ? classes.filter((c) => c.runNo === run).length : classes.length;
}

/** The typed price in pounds; missing, blank or not a price = null, never 0. */
export const typedPrice = (snapshot: EventPageSnapshot, kind: 'course' | 'one_class'): number | null => {
  const price = snapshot.event.tickets.find((t) => t.kind === kind)?.price?.trim();
  const n = price ? Number(price) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
};

const dayText = (key: string | null | undefined): string | null =>
  key ? new Date(`${key}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }) : null;

/** What this course's page says. `ownTicketsLive`: our own tickets are on sale, so the typed prices stand aside. */
export function courseBookingOf(snapshot: EventPageSnapshot, { hasLink, ownTicketsLive }: { hasLink: boolean; ownTicketsLive: boolean }): CourseBookingView {
  const { rows, weekCount } = courseLadderModel(withRuns(snapshot));
  const next = snapshot.course?.finished ? undefined : rows.find((r) => r.isNext);
  const later = next && rows.find((r) => r.blockNo > next.blockNo && !r.isPast && !r.isCancelled);
  const late = snapshot.event.lateJoin;
  const upTo = late?.rule === 'upto' ? late.upTo : 0;
  const upToKey = wallClockDateKey(rows.find((r) => r.blockNo === next?.blockNo && r.weekNumber === upTo)?.occurrence.localDate);
  return courseBooking({
    coursePrice: ownTicketsLive ? null : typedPrice(snapshot, 'course'),
    oneClassPrice: ownTicketsLive ? null : typedPrice(snapshot, 'one_class'),
    late: late?.rule ?? 'unset',
    upTo,
    upToDate: dayText(upToKey),
    classCount: weekCount,
    nextClass: next?.weekNumber ?? null,
    hasLink,
    dropIn: snapshot.event.signupRule === 'drop_in',
    nextRunDate: dayText(wallClockDateKey(later?.occurrence.localDate)),
  });
}
