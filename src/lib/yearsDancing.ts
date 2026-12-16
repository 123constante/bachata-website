/**
 * Years dancing -- the ONE place the public "how long" text and the ladder rows
 * are made (years-dancing W1, behind flags.yearsLadder at the call sites).
 * Pure, no React. The stored fact is a START YEAR; the number rolls over by
 * itself each January. `now` defaults to the browser year; callers may pass
 * the server year. `now` is never allowed to exceed the browser year.
 */

const MIN_START_YEAR = 1950;

export type LadderRow = { n: number; label: string; year: number };

const browserYear = (): number => new Date().getFullYear();

/** Clamp a caller-supplied "now" so it never exceeds the browser year. */
const clampNow = (now?: number): number => {
  const b = browserYear();
  return typeof now === 'number' && Number.isInteger(now) && now <= b ? now : b;
};

/** An integer 1950..now, else null (junk, future, pre-1950, fractional, string). */
export function validStartYear(y: unknown, now?: number): number | null {
  if (typeof y !== 'number' || !Number.isInteger(y)) return null;
  return y >= MIN_START_YEAR && y <= clampNow(now) ? y : null;
}

/** Whole years since the start year, or null when the year is not valid. */
export function yearsAgo(startYear: unknown, now?: number): number | null {
  const y = validStartYear(startYear, now);
  return y === null ? null : clampNow(now) - y;
}

/** 'Under 1 year' | '1 year' | 'N years' | null. Never "0", never "0 years". */
export function yearsDancingText(startYear: unknown, now?: number): string | null {
  const n = yearsAgo(startYear, now);
  if (n === null) return null;
  if (n === 0) return 'Under 1 year';
  return n === 1 ? '1 year' : `${n} years`;
}

/**
 * The public text from the legacy view-model string ("4" = now - stored start year),
 * for printers that are handed dancerView.yearsDancing. Maps back to the start year
 * and goes through yearsDancingText, so junk/blank/negative/pre-1950 -> null.
 */
export function yearsDancingTextFromYears(raw: unknown, now?: number): string | null {
  const n = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : typeof raw === 'number' ? raw : NaN;
  return Number.isInteger(n) ? yearsDancingText(clampNow(now) - n, now) : null;
}

/** Rows N = 0..now-1950 for the ladder. */
export function ladderRows(now?: number): LadderRow[] {
  const cur = clampNow(now);
  const rows: LadderRow[] = [];
  for (let n = 0; n <= cur - MIN_START_YEAR; n++) {
    rows.push({ n, label: n === 0 ? 'Less than a year' : n === 1 ? '1 year ago' : `${n} years ago`, year: cur - n });
  }
  return rows;
}

/** The start year a ladder row stands for. */
export const startYearForRow = (n: number, now?: number): number => clampNow(now) - n;

/** The ladder row for a stored year, or null when the year is not valid. */
export const rowForStartYear = (y: unknown, now?: number): number | null => yearsAgo(y, now);
