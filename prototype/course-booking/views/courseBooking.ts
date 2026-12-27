// The one place that decides what a course page says about price, joining late and booking.
// Pure: the page, the organiser screen's preview and the admin editor all read this.

export type LateRule = 'unset' | 'no' | 'upto' | 'any';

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
}

export interface CoursePriceCell { amount: string; label: string; note: string | null }

export interface CourseBookingView {
  prices: CoursePriceCell[];
  /** The joining line; null = keep today's line. */
  join: { open: boolean; words: string; note: string | null } | null;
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
  if (i.oneClassPrice != null) prices.push({ amount: pounds(i.oneClassPrice), label: 'One class', note: i.coursePrice != null ? 'Pay as you go' : null });

  const typed = prices.length > 0 || i.late !== 'unset';
  const over = i.nextClass == null;
  const started = !over && i.nextClass! > 1;
  // "Up to class 9" on an 8-class course is the same as any time.
  const late: LateRule = i.late === 'upto' && i.upTo >= i.classCount ? 'any' : i.late;
  const by = i.upToDate ? `class ${i.upTo}, ${i.upToDate}` : `class ${i.upTo}`;
  const closed = started && (late === 'no' || (late === 'upto' && i.nextClass! > i.upTo));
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
  else if (closed && !oneClass) bar = { kind: 'words', words: JOIN_CLOSED };
  else if (i.hasLink) bar = { kind: 'link', label: closed ? 'BOOK ONE CLASS' : 'BOOK WITH THE ORGANISER' };
  else if (i.dropIn) bar = { kind: 'asToday' };
  else bar = { kind: 'words', words: BOOK_FIRST };

  return { prices, join, bar };
}
