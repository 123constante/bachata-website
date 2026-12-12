// Pure model for the organiser page nights cards (Next nights card, Past nights
// highlights). No React, no WallClock: callers pass plain YYYY-MM-DD keys and strings.

const PAST_STRIP_MAX = 6;
/** The chip sits on a 50%-wide flyer, so its text is capped at this many characters. */
export const CHIP_MAX_CHARS = 11;
/** A night this many days away or fewer gets the solid gold chip. */
const CHIP_SOON_DAYS = 7;

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Whole days from todayKey to dateKey (both YYYY-MM-DD), via Date.UTC so DST cannot shift it. */
export const daysBetweenKeys = (todayKey: string, dateKey: string): number => {
  const [ty, tm, td] = todayKey.split('-').map(Number);
  const [ey, em, ed] = dateKey.split('-').map(Number);
  return Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(ty, tm - 1, td)) / 86400000);
};

export type CountdownChip = { text: string; soon: boolean };

/**
 * The page's own countdown wording (Tonight / Tomorrow / in N days / next week / in N weeks),
 * kept to 11 characters: 26+ weeks becomes "in N months" (N up to 9), beyond that "Feb 2027".
 * Returns null for a night with no date or one already past.
 */
export const countdownChip = (dateKey: string | null | undefined, todayKey: string): CountdownChip | null => {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
  const diff = daysBetweenKeys(todayKey, dateKey);
  if (diff < 0) return null;
  const soon = diff <= CHIP_SOON_DAYS;
  if (diff === 0) return { text: 'Tonight', soon };
  if (diff === 1) return { text: 'Tomorrow', soon };
  if (diff < 7) return { text: `in ${diff} days`, soon };
  if (diff < 14) return { text: 'next week', soon };
  const weeks = Math.round(diff / 7);
  if (weeks < 26) return { text: `in ${weeks} weeks`, soon };
  const months = Math.max(6, Math.round(diff / 30.44));
  if (months <= 9) return { text: `in ${months} months`, soon };
  const month = MONTHS_SHORT[Number(dateKey.slice(5, 7)) - 1] ?? '';
  return { text: `${month} ${dateKey.slice(0, 4)}`, soon };
};

/** Venue name, else city, else no line at all (null) -- never "undefined", never an empty gap. */
export const venueLine = (location: string | null | undefined, city: string | null | undefined): string | null => {
  const v = location?.trim() || city?.trim() || '';
  return v || null;
};

/** "Venue, City" -- the city is named on every night (never a hard-coded one). Either part may be missing. */
export const venueCityLine = (location: string | null | undefined, cityName: string | null | undefined): string | null => {
  const parts = [location?.trim(), cityName?.trim()].filter(Boolean) as string[];
  return parts.length ? parts.join(', ') : null;
};

/** A repeating row spanning cities: first city plus "+1 city" / "+2 cities". Order of first appearance. */
export const seriesCityLabel = (cityNames: (string | null | undefined)[]): string | null => {
  const seen: string[] = [];
  for (const c of cityNames) { const t = c?.trim(); if (t && !seen.includes(t)) seen.push(t); }
  if (!seen.length) return null;
  const extra = seen.length - 1;
  return extra > 0 ? `${seen[0]} +${extra} ${extra === 1 ? 'city' : 'cities'}` : seen[0];
};

/** The server cap on the upcoming feed (mirrors ORGANISER_UPCOMING_NIGHTS_CAP). */
const UPCOMING_CAP = 20;

/** One shared mapping for every piece of upcoming-count wording. */
export const upcomingWording = (totalDates: number, rowCount: number) => {
  const capped = totalDates >= UPCOMING_CAP;
  const oneRowHoldsAll = rowCount === 1;
  return {
    capped,
    // Heading count: dropped when capped (it would claim "20 dates" is the whole truth).
    headingCount: capped ? null : `${totalDates} ${totalDates === 1 ? 'date' : 'dates'}`,
    // Tag on a single repeating row that holds every returned date.
    seriesTag: capped && oneRowHoldsAll ? `next ${UPCOMING_CAP} dates` : null,
    showMoreLabel: 'Show more events',
    capLine: capped ? `Showing the next ${UPCOMING_CAP} events` : null,
  };
};

/** Venue line plus the time. The time is for a single night only (callers pass null for a series). */
export const cardMetaLine = (venue: string | null, time: string | null): string | null => {
  const parts = [venue, time].filter(Boolean);
  return parts.length ? parts.join(' \u00b7 ') : null;
};

export const actionLabel = (kind: 'single' | 'series', dateCount: number): string =>
  kind === 'series' ? `See all ${dateCount} dates` : 'View event';

export type PastNight = { dateKey: string | null; cancelled?: boolean };

export type PastCounts = {
  /** Nights hosted (cancelled excluded). */
  total: number;
  /** Nights in the current London calendar year. */
  thisYear: number;
  /** How many tiles the strip shows: min(6, total). */
  stripCount: number;
  /** "See all N nights" only when some night is not already in the strip. */
  showSeeAll: boolean;
};

export const pastCounts = (nights: PastNight[], todayKey: string): PastCounts => {
  const live = nights.filter((n) => !n.cancelled);
  const year = todayKey.slice(0, 4);
  return {
    total: live.length,
    thisYear: live.filter((n) => n.dateKey?.slice(0, 4) === year).length,
    stripCount: Math.min(PAST_STRIP_MAX, live.length),
    showSeeAll: live.length > PAST_STRIP_MAX,
  };
};

/** One chip per year, in the order given (newest first). The label is the year alone: the count lives in "N events hosted". */
export const yearChips = (years: { year: string; count: number }[]): { year: string; label: string }[] =>
  years.map((y) => ({ year: y.year, label: y.year }));

/** Initials for the no-flyer fallback; falls back to the organiser's, then "?". */
export const fallbackInitials = (name: string | null | undefined, organiserName?: string | null): string => {
  for (const src of [name, organiserName]) {
    const parts = (src ?? '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    if (parts.length > 1) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return '?';
};

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export type TicketDateParts = { day: string; month: string; weekday: string };

/**
 * Ticket stub parts from the page's wall-clock key (YYYY-MM-DD, i.e. formatWallClockLocal of
 * displayStart). Pure calendar arithmetic via Date.UTC -- never new Date(string) -- so a
 * midnight-London event keeps its own day. Day has no leading zero. Null for a missing/bad key.
 */
export const ticketDateParts = (dateKey: string | null | undefined): TicketDateParts | null => {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
  const [y, m, d] = dateKey.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return {
    day: String(d),
    month: MONTHS_SHORT[m - 1],
    weekday: WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()],
  };
};

/** Ticket venue line: the venue name only, no city. Null (no line, no gap) when there is none. */
export const ticketVenue = (location: string | null | undefined): string | null => location?.trim() || null;

/** A series shows its first date's venue (decision 3). */
export const seriesTicketVenue = (dates: { location: string | null | undefined }[]): string | null =>
  dates.length ? ticketVenue(dates[0].location) : null;

/** Weekday text for a ticket: the time follows the weekday on singles only. */
export const ticketWeekdayLine = (weekday: string, time: string | null | undefined): string =>
  time ? `${weekday} \u00b7 ${time}` : weekday;

const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export type PastMonthGroup<T> = { monthKey: string; year: string; label: string; rows: T[] };

/**
 * Past rows (already newest first) grouped by the wall-clock month of their own key
 * (YYYY-MM-DD, i.e. formatWallClockLocal of displayStart) -- string slicing only, never
 * new Date(), so a midnight-London event stays in its own month. Order of first appearance;
 * a row with no usable date goes in one last "Date to be announced" group (monthKey "").
 */
export const groupPastByMonth = <T extends { dateKey: string | null }>(rows: T[]): PastMonthGroup<T>[] => {
  const groups: PastMonthGroup<T>[] = [];
  const undated: T[] = [];
  for (const r of rows) {
    const k = r.dateKey;
    if (!k || !/^\d{4}-\d{2}-\d{2}$/.test(k) || Number(k.slice(5, 7)) < 1 || Number(k.slice(5, 7)) > 12) { undated.push(r); continue; }
    const monthKey = k.slice(0, 7);
    let g = groups.find((x) => x.monthKey === monthKey);
    if (!g) {
      g = { monthKey, year: k.slice(0, 4), label: `${MONTHS_LONG[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`, rows: [] };
      groups.push(g);
    }
    g.rows.push(r);
  }
  if (undated.length) groups.push({ monthKey: '', year: '', label: 'Date to be announced', rows: undated });
  return groups;
};

/** Stub / full-list date text "6 Dec" from the wall-clock key; null for a missing/bad key. */
export const shortDateLabel = (dateKey: string | null | undefined): string | null => {
  const p = ticketDateParts(dateKey);
  return p ? `${p.day} ${p.month}` : null;
};

/** Month divider text ("December 2026") from the wall-clock key; null for a missing/bad key. String slicing only. */
export const monthDividerLabel = (dateKey: string | null | undefined): string | null => {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
  const m = Number(dateKey.slice(5, 7));
  return m >= 1 && m <= 12 ? `${MONTHS_LONG[m - 1]} ${dateKey.slice(0, 4)}` : null;
};
