// What a course being made is, and the rules its screens read. No screen code, no made-up data: moves into the app as is.
import { addDaysToKey, isRealDateKey, weekdayOfKey } from '@/lib/londonDate';
import type { PaymentMethod } from '@/modules/organiser/events/paymentModel';
import type { CreateVenue } from '@/modules/organiser/p3/new/model';
import type { LevelKey } from '@/modules/organiser/shared/programmeModel';

export type Pattern = 'week' | 'fortnight' | 'month' | 'picked';
export type Late = 'any' | 'upto' | 'no';
export type Status = 'idle' | 'saving' | 'error' | 'offline' | 'signedout';
export interface Teacher { id: string; name: string }

export interface CourseMake {
  name: string; venue: CreateVenue | null; cover: string | null;
  pattern: Pattern | null; first: string; count: number; start: string; end: string;
  /** Dates the course does not run on. The number of classes stays, the end moves. */
  skipped: string[];
  /** Only for "Dates I pick". */
  picked: string[];
  level: LevelKey | null; teachers: Teacher[];
  price: string; onePrice: string; late: Late; upTo: number; pay: PaymentMethod[]; link: string;
}

export const COUNT_MIN = 2;
export const COUNT_MAX = 16;

export const blankCourse = (): CourseMake => ({
  name: '', venue: null, cover: null, pattern: null, first: '', count: 8, start: '', end: '', skipped: [], picked: [],
  level: null, teachers: [], price: '', onePrice: '', late: 'any', upTo: 2, pay: [], link: '',
});

export const WORDS = {
  count: 'Pick between 2 and 16 classes.',
  passed: 'That date has passed.',
  twice: 'You already have a class on that date.',
  price: 'Type a price like 80 or 80.50.',
  link: 'Type a full link, like https://example.com/book',
  notSaved: 'Could not save. Your course is still here.',
  notLive: 'Your course is not live. Nothing was lost.',
  onPhone: 'Saved on this phone',
  offline: 'Not saved yet',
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
    if (c.skipped.includes(date)) rows.push({ date, n: null });
    else { n += 1; rows.push({ date, n }); }
  }
  return rows;
}

export const classDates = (c: CourseMake): string[] => classRows(c).filter((r) => r.n !== null).map((r) => r.date);

/** "Every Tuesday", "Every 2 weeks on Tuesday", "2nd Tuesday of the month", or null for picked dates. */
export function patternWords(c: CourseMake): string | null {
  if (!isRealDateKey(c.first)) return null;
  if (c.pattern === 'week') return `Every ${weekdayWord(c.first)}`;
  if (c.pattern === 'fortnight') return `Every 2 weeks on ${weekdayWord(c.first)}`;
  if (c.pattern === 'month') return `${monthlyWords(c.first)}`;
  return null;
}

export const isPrice = (t: string): boolean => /^\d{1,5}([.]\d{1,2})?$/.test(t.trim());
export const priceBad = (t: string): boolean => t.trim() !== '' && !isPrice(t);
export const linkBad = (t: string): boolean => t.trim() !== '' && !/^https?:\/\/[^\s/]+[.][^\s]+$/i.test(t.trim());

export type Step = 'name' | 'dates' | 'teacher' | 'price';
export interface Missing { words: string; step: Step }

/** What still stops the course going live, each with the screen that fixes it. */
export function missingFor(c: CourseMake, today: string): Missing[] {
  const dates = classDates(c);
  const out: Missing[] = [];
  if (!c.name.trim()) out.push({ words: 'Add a name', step: 'name' });
  if (!c.venue) out.push({ words: 'Add a venue', step: 'name' });
  if (!c.cover) out.push({ words: 'Add a picture', step: 'name' });
  if (dates.length === 0) out.push({ words: 'Add the dates', step: 'dates' });
  else if (dates[0] < today) out.push({ words: 'The first date has passed. Pick a new one', step: 'dates' });
  else if (dates.length < COUNT_MIN || dates.length > COUNT_MAX) out.push({ words: WORDS.count.slice(0, -1), step: 'dates' });
  if (!c.start || !c.end) out.push({ words: 'Add the start and end time', step: 'dates' });
  if (c.pay.length === 0) out.push({ words: 'Pick how dancers pay', step: 'price' });
  return out;
}
