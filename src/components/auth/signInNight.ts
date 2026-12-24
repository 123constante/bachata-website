// The night card of the sign-in popup: stored wall-clock text in, the drawn card out. Pure, no reads.
import type { SignInBoxProps } from '@/components/auth/SignInBox';

/** What the page already knows about the night that was tapped. */
export type SignInNight = {
  name: string | null | undefined;
  /** Stored wall-clock text ("2027-01-08 20:00:00"): read as written, never through a time zone. */
  startsAt: string | null | undefined;
  endsAt?: string | null;
  /** Last day of a festival that runs over several days ("2027-01-10"). */
  lastDay?: string | null;
  /** null = not known. */
  going: number | null;
};

const STAMP = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const clock = (m: RegExpMatchArray | null | undefined): string | null => {
  if (!m || m[4] === undefined) return null;
  const h = Number(m[4]);
  return `${h % 12 || 12}${m[5] === '00' ? '' : `:${m[5]}`}${h < 12 ? 'am' : 'pm'}`;
};

const minutes = (m: RegExpMatchArray): number =>
  Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] ?? 0), Number(m[5] ?? 0)) / 60_000;
/** Longer than any one night: a weekend event, shown by its dates. */
const WEEKEND_MINUTES = 20 * 60;

export const nightCard = (n: SignInNight | null | undefined): SignInBoxProps['night'] => {
  const from = n?.startsAt?.match(STAMP);
  if (!n?.name || !from) return undefined;
  const until = n.endsAt?.match(STAMP);
  const last = n.lastDay?.match(STAMP) ?? (until && minutes(until) - minutes(from) > WEEKEND_MINUTES ? until : null);
  const start = clock(from);
  const end = clock(until);
  const [month, lastMonth] = [MONTHS[Number(from[2]) - 1], last && MONTHS[Number(last[2]) - 1]];
  // Several days: the dates say more than one night's times (the drawing's festival card).
  const when = last && last[0].slice(0, 10) > from[0].slice(0, 10)
    ? `${Number(from[3])}${month === lastMonth ? '' : ` ${month}`} to ${Number(last[3])} ${lastMonth}`
    : start && end ? `${start} till ${end}` : start;
  return {
    day: DAYS[new Date(Date.UTC(Number(from[1]), Number(from[2]) - 1, Number(from[3]))).getUTCDay()],
    date: Number(from[3]),
    name: n.name,
    line: [when, n.going ? `${n.going} going` : null].filter(Boolean).join(' \u00b7 '),
  };
};
