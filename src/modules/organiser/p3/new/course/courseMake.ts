// What a course being made is, and the rules its screens read. No screen code, no made-up data: moves into the app as is.
import { addDaysToKey, isRealDateKey, weekdayOfKey } from '@/lib/londonDate';
import type { PaymentMethod } from '@/modules/organiser/events/paymentModel';
import type { CreateVenue } from '@/modules/organiser/p3/new/model';
import type { LevelKey } from '@/modules/organiser/shared/programmeModel';

export type Pattern = 'week' | 'fortnight' | 'month' | 'picked';
export type Late = 'any' | 'upto' | 'no';
/** Must dancers book before they come? (event_series_p5.signup_rule) */
export type Rule = 'sign_up_first' | 'drop_in';
/** The London day and its minutes since midnight: a class today counts until it starts. */
export interface Now { today: string; minutes: number }
export type Status = 'idle' | 'saving' | 'error' | 'offline' | 'signedout';
export interface Teacher { id: string; name: string }

export interface CourseMake {
  name: string; venue: CreateVenue | null; cover: string | null; description: string;
  pattern: Pattern | null; first: string; count: number; start: string; end: string;
  /** Dates the course does not run on. The number of classes stays, the end moves. Never cleared: one that fits no class is just not used. */
  skipped: string[];
  /** Only for "Dates I pick". */
  picked: string[];
  /** Dates I pick: chosen in the date box, not on the list yet. */
  adding: string;
  level: LevelKey | null; teachers: Teacher[];
  price: string; onePrice: string; late: Late; upTo: number; pay: PaymentMethod[]; link: string; /** '' = not chosen yet. */ rule: Rule | '';
  /** The app's raffle switch: starts Off, as on every new event. */
  raffle: boolean;
}

export const COUNT_MIN = 2;
export const COUNT_MAX = 16;
export const PRICE_MAX = 999;
export const SKIP_MAX = 20;

export const blankCourse = (): CourseMake => ({
  name: '', venue: null, cover: null, description: '', pattern: null, first: '', count: 8, start: '', end: '', skipped: [], picked: [], adding: '',
  level: null, teachers: [], price: '', onePrice: '', late: 'any', upTo: 2, pay: [], link: '', rule: '', raffle: false,
});

export const WORDS = {
  count: 'Pick between 2 and 16 classes.',
  passed: 'That date has passed.',
  started: 'That class has already started. Pick a later time or another day.',
  far: 'Pick a date in the next 2 years.',
  endsFar: 'The last class is more than 2 years away. Pick fewer classes or an earlier first class.',
  skipMax: 'You can skip up to 20 dates.',
  twice: 'You already have a class on that date.',
  price: 'Type a price up to 999, like 80 or 80.50.',
  priceZero: 'A price cannot be 0. If the course is free, pick Free above.',
  onePriceZero: 'A price cannot be 0. Leave this empty, or pick Free above if the course is free.',
  noTimes: 'Add the start and end time.',
  badTimes: 'The end time must be after the start time.',
  ticketLink: 'Add your ticket link, or take Ticket link off.',
  link: 'Type a full link, like https://example.com/book',
  notSaved: 'Could not save. Your course is still here.',
  notLive: 'Your course is not live. Nothing was lost.',
  lost: 'The site did not answer, so your course may already be live. Tap Try again. You will never get two.',
  notDraft: 'Could not save the draft. Nothing was lost.',
  onPhone: 'Saved on this phone',
  asDraft: 'Saved as a draft',
  offline: 'Not saved yet',
  offlineDraft: 'No signal, so it is not saved as a draft yet. It is safe on this phone.',
  offlineNewest: 'No signal, so your newest changes are not in the draft yet. They are safe on this phone.',
  offlineLive: 'No signal, so your course is not live yet. It is safe on this phone.',
  backIn: 'You are signed in again. Nothing was lost.',
};

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const NTH = ['1st', '2nd', '3rd', '4th', 'last'];
const pad = (n: number) => String(n).padStart(2, '0');

export const weekdayWord = (key: string): string => DAYS[weekdayOfKey(key)];
/** "Tue 19 Jan" */
export const dayWords = (key: string): string => `${weekdayWord(key).slice(0, 3)} ${Number(key.slice(8))} ${MONTHS[Number(key.slice(5, 7)) - 1]}`;
/** "7:30pm", "8pm" */
export const clock = (t: string): string => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}${m ? `:${pad(m)}` : ''}${h < 12 ? 'am' : 'pm'}`;
};
export const classesWord = (n: number): string => `${n} class${n === 1 ? '' : 'es'}`;

/** Which one of its weekday in the month: 1 to 4, or 5 for a day after the 28th ("last"). */
const nthOf = (key: string): number => Math.ceil(Number(key.slice(8)) / 7);
export const monthlyWords = (first: string): string => `${NTH[nthOf(first) - 1]} ${weekdayWord(first)} of the month`;

function monthlyDate(first: string, i: number): string {
  const [y, m] = first.split('-').map(Number);
  const at = new Date(Date.UTC(y, m - 1 + i, 1));
  const start = `${at.getUTCFullYear()}-${pad(at.getUTCMonth() + 1)}-01`;
  const nth = nthOf(first);
  const day = addDaysToKey(start, ((weekdayOfKey(first) - weekdayOfKey(start) + 7) % 7) + (Math.min(nth, 4) - 1) * 7);
  if (nth < 5) return day;
  const later = addDaysToKey(day, 7);
  return later.slice(0, 7) === start.slice(0, 7) ? later : day;
}

export interface ClassRow { date: string; /** null = no class that week. */ n: number | null }

/** Every date on the list, in order: a skipped one has no number, and the classes after it keep counting. */
export function classRows(c: CourseMake): ClassRow[] {
  if (c.pattern === 'picked') return [...c.picked].sort().map((date, i) => ({ date, n: i + 1 }));
  if (!c.pattern || !isRealDateKey(c.first)) return [];
  const rows: ClassRow[] = [];
  for (let i = 0, n = 0; n < c.count && i < 200; i += 1) {
    const date = c.pattern === 'month' ? monthlyDate(c.first, i) : addDaysToKey(c.first, i * (c.pattern === 'week' ? 7 : 14));
    // The first class always runs: to move it, change the first date.
    if (i > 0 && c.skipped.includes(date)) rows.push({ date, n: null });
    else { n += 1; rows.push({ date, n }); }
  }
  return rows;
}

export const classDates = (c: CourseMake): string[] => classRows(c).filter((r) => r.n !== null).map((r) => r.date);

/** The newest date a class can have: 24 months from today. */
export const lastDay = (today: string): string => `${Number(today.slice(0, 4)) + 2}${today.slice(4)}`;
/** Today, at or after the start time. No start time yet = not known, so not refused. */
const begun = (date: string, start: string, now: Now): boolean => {
  if (date !== now.today || !start) return false;
  const [h, m] = start.split(':').map(Number);
  return h * 60 + m <= now.minutes;
};
export const isOver = (date: string, start: string, now: Now): boolean => date < now.today || begun(date, start, now);
/** What is wrong with one date a class could have, or null. */
export function dateBad(date: string, start: string, now: Now): string | null {
  if (!isRealDateKey(date) || date < now.today) return WORDS.passed;
  if (begun(date, start, now)) return WORDS.started;
  return date > lastDay(now.today) ? WORDS.far : null;
}
/** The first class is fine, and the last one lands too far away. */
export const endsFar = (c: CourseMake, now: Now): boolean => {
  const last = classDates(c).pop();
  return c.pattern !== 'picked' && !!last && c.first <= lastDay(now.today) && last > lastDay(now.today);
};
export const skipsUsed = (c: CourseMake): number => classRows(c).filter((r) => r.n === null).length;

/** "Every Tuesday", "Every 2 weeks on Tuesday", "2nd Tuesday of the month", or null for picked dates. */
export function patternWords(c: CourseMake): string | null {
  if (!isRealDateKey(c.first)) return null;
  if (c.pattern === 'week') return `Every ${weekdayWord(c.first)}`;
  if (c.pattern === 'fortnight') return `Every 2 weeks on ${weekdayWord(c.first)}`;
  if (c.pattern === 'month') return `${monthlyWords(c.first)}`;
  return null;
}

/** Skipped dates the course no longer lands on (the first class or the pattern changed). */
export function unusedSkips(c: CourseMake): string[] {
  if (c.pattern === 'picked') return [];
  const rows = classRows(c);
  return rows.length ? c.skipped.filter((d) => !rows.some((r) => r.n === null && r.date === d)).sort() : [];
}

/** What tapping a pattern changes: the dates already made come along, so nothing is typed twice. */
export function switchPattern(c: CourseMake, pattern: Pattern): Partial<CourseMake> {
  if (pattern === 'picked') return { pattern, picked: c.picked.length ? c.picked : classDates(c) };
  return { pattern, first: c.first || [...c.picked].sort()[0] || '' };
}

export function addingBad(c: CourseMake, now: Now): string | null {
  if (c.pattern !== 'picked' || !c.adding) return null;
  const bad = dateBad(c.adding, c.start, now);
  if (bad) return bad;
  if (c.picked.includes(c.adding)) return WORDS.twice;
  return c.picked.length >= COUNT_MAX ? WORDS.count : null;
}

/** A date chosen in the box counts even when "+ Add this date" was not tapped; one that cannot be added stays in the box. */
export const withAdding = (c: CourseMake, now: Now): CourseMake =>
  c.pattern === 'picked' && c.adding && !addingBad(c, now) ? { ...c, picked: [...c.picked, c.adding].sort(), adding: '' } : c;

export const timesBad = (c: CourseMake): boolean => !!c.start && !!c.end && c.end <= c.start;

export const isPrice = (t: string): boolean => /^\d{1,3}([.]\d{1,2})?$/.test(t.trim()) && Number(t) > 0 && Number(t) <= PRICE_MAX;
/** What is typed in any course price box, as the number: "\u00a360", "60 \u00a3" and "12,50" are 60, 60 and 12.50. Anything else, or over 999, stays as typed. */
export const readCoursePrice = (s: string): string => {
  const t = s.trim().replace(/^\u00a3\s*|\s*\u00a3$/g, '').replace(/^(\d+),(\d{1,2})$/, '$1.$2');
  return /^\d{1,3}([.]\d{1,2})?$/.test(t) && Number(t) <= PRICE_MAX ? t : s;
};
/** 0 is not a price: Free is its own choice. */
export const isZero = (t: string): boolean => /^0+([.]0*)?$/.test(t.trim());
export const priceBad = (t: string): boolean => t.trim() !== '' && !isPrice(readCoursePrice(t));
export const linkBad = (t: string): boolean => t.trim() !== '' && !/^https?:\/\/[^\s/]+[.][^\s]+$/i.test(t.trim());

/** Free stands on its own: typed prices are kept but not used. */
export const isFree = (c: CourseMake): boolean => c.pay.includes('free');
export const priceOf = (c: CourseMake): string => (isFree(c) ? '' : readCoursePrice(c.price).trim());
/** A course you just turn up to has nothing to join late. */
export const asksLate = (c: CourseMake): boolean => c.rule === 'sign_up_first';
export const ticketLinkMissing = (c: CourseMake): boolean => c.pay.includes('ticket_link') && !c.link.trim();

/** Dates I pick: the first date on the list that has passed or started. */
export const pickedPassed = (c: CourseMake, now: Now): string | undefined => (c.pattern === 'picked' ? classDates(c).find((d) => isOver(d, c.start, now)) : undefined);

/** The id of the row of one class on the Dates screen. */
export const classId = (date: string): string => `cm-class-${date}`;

/** The first field, from the top of the screen, that stops the tap. Null = nothing wrong.
 *  Next needs the screen filled ('next'); Finish later and Save as draft only refuse what cannot be saved as it is ('later'). */
export function firstWrong(step: Step, c: CourseMake, now: Now, tap: 'next' | 'later'): string | null {
  const next = tap === 'next';
  if (step === 'name') return next && !c.name.trim() ? 'cm-name' : null;
  if (step === 'dates') {
    const picks = c.pattern === 'picked';
    const n = classDates(c).length;
    if (!c.pattern) return next ? 'cm-pattern' : null;
    if (!picks && (c.first ? !!dateBad(c.first, c.start, now) || endsFar(c, now) : next)) return 'cm-first';
    if (next && !c.start) return 'cm-start';
    if (timesBad(c) || (next && !c.end)) return 'cm-end';
    if (addingBad(c, now)) return 'cm-add';
    const passed = pickedPassed(c, now);
    if (passed) return classId(passed);
    return next && (n < COUNT_MIN || n > COUNT_MAX) ? (picks ? 'cm-add' : 'cm-first') : null;
  }
  if (step === 'price') {
    if (!isFree(c) && priceBad(c.price)) return 'cm-price';
    if (priceOf(c) && priceBad(c.onePrice)) return 'cm-onePrice';
    return linkBad(c.link) ? 'cm-link' : null;
  }
  return null;
}

/** Name, first date and number of classes: from here the course can be a draft on the site. Before it, it is only on this phone. */
export const canBeDraft = (c: CourseMake): boolean => {
  const n = classDates(c).length;
  return !!c.name.trim() && n >= COUNT_MIN && n <= COUNT_MAX;
};
export const isBlank = (c: CourseMake): boolean =>
  !c.name.trim() && !c.venue && !c.cover && !c.description.trim() && !c.first && !c.picked.length && !c.adding && !c.teachers.length && !c.price;

export type Step = 'name' | 'dates' | 'teacher' | 'price' | 'look';
export interface Missing { words: string; step: Step; /** The id of the field that fixes it. */ field: string }

/** What still stops the course going live, each with the screen and the field that fix it. */
export function missingFor(c: CourseMake, now: Now): Missing[] {
  const dates = classDates(c);
  const out: Missing[] = [];
  const picks = c.pattern === 'picked';
  // The other fields on Dates only show once a pattern is picked.
  const onDates = (field: string) => (c.pattern ? field : 'cm-pattern');
  if (!c.name.trim()) out.push({ words: 'Add a name', step: 'name', field: 'cm-name' });
  if (!c.venue) out.push({ words: 'Add a venue', step: 'name', field: 'cm-venue' });
  if (!c.cover) out.push({ words: 'Add a photo', step: 'name', field: 'cm-photo' });
  if (dates.length === 0) out.push({ words: 'Add the dates', step: 'dates', field: onDates(picks ? 'cm-add' : 'cm-first') });
  else if (isOver(dates[0], c.start, now)) out.push({ words: dates[0] < now.today ? 'The first date has passed. Pick a new one' : 'The first class has already started. Pick a later one', step: 'dates', field: picks ? classId(dates[0]) : 'cm-first' });
  else if (dates[dates.length - 1] > lastDay(now.today)) out.push({ words: 'The last class is more than 2 years away', step: 'dates', field: picks ? classId(dates[dates.length - 1]) : 'cm-first' });
  else if (dates.length < COUNT_MIN || dates.length > COUNT_MAX) out.push({ words: WORDS.count.slice(0, -1), step: 'dates', field: picks ? 'cm-add' : 'cm-first' });
  if (!c.start || !c.end) out.push({ words: WORDS.noTimes.slice(0, -1), step: 'dates', field: onDates(c.start ? 'cm-end' : 'cm-start') });
  else if (timesBad(c)) out.push({ words: 'Fix the end time', step: 'dates', field: onDates('cm-end') });
  if (c.pay.length === 0) out.push({ words: 'Pick how dancers pay', step: 'price', field: 'cm-pay' });
  if (!c.rule) out.push({ words: 'Pick if dancers book first', step: 'price', field: 'cm-rule' });
  if (ticketLinkMissing(c)) out.push({ words: WORDS.ticketLink.slice(0, -1), step: 'price', field: 'cm-link' });
  return out;
}

/** Where "Finish it" opens: the first screen with something missing, else the look at the page. */
export const firstMissing = (c: CourseMake, now: Now): Step => missingFor(c, now)[0]?.step ?? 'look';
