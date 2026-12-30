/** The two plain lines a list row shows for a course. The facts come from the server's `course` object; an unknown fact is left out, never guessed. */
import { isRealDateKey } from '@/lib/londonDate';

export type CourseRowLabel = { one: string; two?: string; notStarted: boolean };

const DOT = ' \u00b7 ';
const PATTERN: Record<string, string> = { week: ', one a week', fortnight: ', every 2 weeks', month: ', one a month', picked: '' };

const count = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : null);
const dateKey = (v: unknown): string | null => (typeof v === 'string' && isRealDateKey(v) ? v : null);
/** 'Tue 5 Jan'. */
const shortDay = (key: string): string =>
  new Date(`${key}T12:00:00Z`)
    .toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
    .replace(',', '');

/** `meta_data.course`, on the reads that carry the facts there. */
export const metaCourse = (metaData: unknown): unknown =>
  metaData && typeof metaData === 'object' ? (metaData as { course?: unknown }).course : undefined;

/** null = not a course row (or nothing usable): the row stays as it is today. `today` is the London day key. */
export function courseRowLabel(course: unknown, today: string): CourseRowLabel | null {
  if (!course || typeof course !== 'object' || Array.isArray(course)) return null;
  const c = course as Record<string, unknown>;
  const first = dateKey(c.first_date);
  const total = count(c.class_count);

  if (first && first > today) {
    const pattern = typeof c.pattern === 'string' && Object.hasOwn(PATTERN, c.pattern) ? PATTERN[c.pattern] : null;
    return {
      one: `Course${DOT}starts ${shortDay(first)}`,
      two: total && pattern !== null ? `${total} ${total === 1 ? 'class' : 'classes'}${pattern}` : undefined,
      notStarted: true,
    };
  }

  const no = count(c.class_no);
  const one = no && total && no <= total && c.is_extra !== true ? `Course${DOT}class ${no} of ${total}` : 'Course';
  const joinBy = dateKey(c.join_by);
  let two: string | undefined;
  if (c.join_state === 'open') two = 'You can still join';
  else if (c.join_state === 'until') two = joinBy && joinBy >= today ? `Join by ${shortDay(joinBy)}` : undefined;
  else if (c.join_state === 'one_class') two = 'You can still book one class';
  else if (c.join_state === 'closed') two = 'Closed to new people';
  else if (c.join_state === 'drop_in') two = 'Drop in any time';
  return { one, two, notStarted: false };
}
