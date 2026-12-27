// MOCKUP ONLY. Made-up dates, all relative to one fixed "today" so every drawing reads the same.
// Dates are plain YYYY-MM-DD strings in London time; no timezone maths is needed for them.
export const TODAY = '2027-01-02'; // Saturday 2 January 2027 (London)

const DAY = 86_400_000;
const toUtc = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const fromUtc = (t: number) => new Date(t).toISOString().slice(0, 10);

export function addDays(iso: string, n: number): string {
  return fromUtc(toUtc(iso) + n * DAY);
}

// 0 = Sunday ... 6 = Saturday
export function weekdayOf(iso: string): number {
  return new Date(toUtc(iso)).getUTCDay();
}

// "Sat 26 Dec" as the app shows a date
const SHORT_DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function shortLabel(iso: string): string {
  const d = new Date(toUtc(iso));
  return `${SHORT_DAY[d.getUTCDay()]} ${d.getUTCDate()} ${SHORT_MONTH[d.getUTCMonth()]}`;
}

// Made-up nights: every Saturday from a given date, n of them.
export function saturdaysFrom(iso: string, n: number): string[] {
  const first = weekdayOf(iso) === 6 ? iso : addDays(iso, (6 - weekdayOf(iso) + 7) % 7);
  return Array.from({ length: n }, (_, i) => addDays(first, i * 7));
}
