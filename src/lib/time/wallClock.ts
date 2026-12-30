// The site's wall-clock / instant TYPE boundary.
//
// Two opaque brands make the site-wide "local-as-UTC" timezone bug class
// UNREPRESENTABLE at compile time. See CLAUDE.md (time convention) and
// src/lib/londonDate.ts (the runtime calendar authority) for background.
//
// WHY A BRAND (not just a shared formatter + lint guard): event/session times
// are stored "local-as-UTC" -- a naive London wall clock stamped with a +00
// offset. "2026-07-15T20:30:00+00" MEANS London 20:30, not a real UTC instant.
// Typed as bare `string`, any code can do `new Date(stamp).toLocaleTimeString()`
// and be +1h wrong all BST season, or `.getDate()` and show the wrong day near
// midnight. Branding the value so it is NOT assignable to `string` turns every
// `new Date(wc)` into a compile error: the misuse becomes unrepresentable, not
// merely discouraged. The lint guard drops to a backstop for the un-migrated
// tail.
//
// TWO BRANDS, deliberately distinct:
//   WallClock -- event/session times (local-as-UTC; render AS STORED, never
//                Intl-convert). occurrence starts_at/ends_at, program times.
//   Instant   -- true UTC instants (created_at, cutoff_at, drawn_at, updated_at).
//                These ARE real moments; `new Date(instant)` is correct for them.
// Do NOT mis-brand: a cutoff_at is an Instant, an event start is a WallClock.
//
// PRODUCERS: only asWallClock / asInstant, called inside the boundary codecs
// (parseEventPageSnapshot, parseFestivalDetail, CalendarEventRow, MapEvent).
// CONSUMERS: only the sanctioned helpers below. The single `unwrap` back to
// string is confined to this file -- nothing else may cast a brand to string.

import { format } from 'date-fns';
import { addDaysToKey, clampRangeEndKey, isRealDateKey, LONDON_TZ, parseUtcIso, zonedFormatterFactory } from '@/lib/londonDate';

declare const _wallClockBrand: unique symbol;
declare const _instantBrand: unique symbol;

/** A London wall-clock time stored "local-as-UTC" (naive HH:MM tagged +00).
 *  NOT a real instant: render as stored, never pass through `new Date`. */
export type WallClock = { readonly [_wallClockBrand]: 'LondonLocalAsUtc' };

/** A true UTC instant (created_at / cutoff_at / drawn_at). `new Date(...)` is
 *  correct for these -- they are real moments, not wall-clock strings. */
export type Instant = { readonly [_instantBrand]: 'TrueUtcInstant' };

// --- Constructors: the ONLY producers of a brand ----------------------------

/** Brand a raw stored wall-clock string. Call ONLY in a boundary codec. */
export const asWallClock = (raw: string): WallClock => raw as unknown as WallClock;

/** Brand a raw true-UTC timestamp string. Call ONLY in a boundary codec. */
export const asInstant = (raw: string): Instant => raw as unknown as Instant;

/**
 * Brand a nullable stored wall clock, mapping BOTH null/undefined AND the
 * COALESCE(...,'') empty-string sentinel that the calendar RPC emits for an
 * absent session time to `null`. Call ONLY in a boundary codec. (There are
 * older local copies of this helper in useEventPageQuery / useFestivalDetailQuery
 * with subtly different '' handling; new codecs should use this shared one.)
 */
export const asWallClockOrNull = (raw: unknown): WallClock | null =>
  typeof raw === 'string' && raw !== '' ? asWallClock(raw) : null;

// --- Internal unwrap: confined to this file ---------------------------------
// The sole sanctioned cast back to string. Every reader below goes through this
// so the raw string never escapes the boundary.
const unwrap = (v: WallClock | Instant): string => v as unknown as string;

// Parse the naive Y-M-D[ H:M[:S]] digits out of a wall-clock string. Tolerant of
// a 'T' or space separator and an optional time; ignores whatever offset the
// stamp carries (it is always +00 by convention). Shared by the readers below.
const NAIVE_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/;
const naiveParts = (
  wc: WallClock,
): { y: number; mo: number; d: number; h: number; mi: number; s: number } | null => {
  const m = unwrap(wc).match(NAIVE_RE);
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m;
  return {
    y: Number(y), mo: Number(mo), d: Number(d),
    h: Number(h ?? '0'), mi: Number(mi ?? '0'), s: Number(s ?? '0'),
  };
};

// --- Wall-clock readers (render AS STORED, no timezone shift) ----------------

// Parse the literal HH:MM from an ISO-like string without any timezone shift.
// The time slice logic is lifted from
// event-page/bento/blocks/occurrenceFormat.naiveHourMinute, so formatWallClockTime
// stays byte-identical to the old formatTime for full "YYYY-MM-DDThh:mm" stamps.
// The separator may be 'T' (jsonb-serialised RPCs, e.g. event_view_p5) OR a space
// (::text-cast RPCs -- get_calendar_events_v2 emits "2026-07-17 20:00:00+00"), so
// the same reader serves both boundaries. A bare "HH:MM[:SS]" (no date) is also
// accepted -- the legacy meta_data->program schedule passthrough can store one, and
// the old FestivalProgramSection.formatTime handled it; a date-only "YYYY-MM-DD"
// (no time) still returns null.
const naiveHourMinute = (iso: string): { hh: number; mm: number } | null => {
  // Match the H:MM either right after a "YYYY-MM-DD" date + [T ] separator, or
  // at the very start (a bare "H:MM[:SS]" program time). The hour is \d{1,2} so
  // an UNPADDED bare time ("9:05") parses too -- the old string-slicing fmtTime
  // returned "9:05" for it, whereas requiring \d{2} would drop it to null and
  // render the calendar/session time BLANK. A date-only "YYYY-MM-DD" (no time)
  // matches neither branch and still returns null.
  const m = iso.match(/(?:^\d{4}-\d{2}-\d{2}[T ]|^)(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isFinite(hh) || hh < 0 || hh > 23) return null;
  return { hh, mm: Number.isFinite(mm) ? mm : 0 };
};

/**
 * "7 PM" / "7:30 PM" from a stored wall clock, read as-stored. With
 * { hour12: false } emits 24h "HH:MM". Byte-identical to the old
 * occurrenceFormat.formatTime for the default (12h) case.
 */
export const formatWallClockTime = (
  wc: WallClock | null | undefined,
  opts?: { hour12?: boolean },
): string | null => {
  if (!wc) return null;
  const hm = naiveHourMinute(unwrap(wc));
  if (!hm) return null;
  if (opts?.hour12 === false) {
    return `${String(hm.hh).padStart(2, '0')}:${String(hm.mm).padStart(2, '0')}`;
  }
  const h12 = hm.hh % 12 === 0 ? 12 : hm.hh % 12;
  const ampm = hm.hh < 12 ? 'AM' : 'PM';
  return hm.mm === 0
    ? `${h12} ${ampm}`
    : `${h12}:${String(hm.mm).padStart(2, '0')} ${ampm}`;
};

/**
 * The stored wall-clock HOUR (0-23), read as-stored with no timezone shift.
 * For bucketing festival sessions into hour rows. Returns null if unparseable.
 * Reuses the same naive HH:MM slice as formatWallClockTime so the two agree.
 */
export const wallClockHour = (wc: WallClock | null | undefined): number | null => {
  if (!wc) return null;
  const hm = naiveHourMinute(unwrap(wc));
  return hm ? hm.hh : null;
};

/**
 * The naive "HH:MM" time key of a stored wall clock, zero-padded, read as-stored
 * with no timezone shift. Tolerates full space/T stamps AND a bare "HH:MM[:SS]"
 * (the meta_data->program passthrough); returns null for a date-only or
 * unparseable value. Matches the old string-slicing `fmtTime`/`formatHHmm` for the
 * zero-padded stamps the RPC actually emits; for a rare UNPADDED bare time it
 * emits the zero-padded form ("9:05" -> "09:05") rather than the old raw slice --
 * a value, not a blank, which is what matters for the calendar/session render.
 */
export const wallClockTimeKey = (wc: WallClock | null | undefined): string | null => {
  if (!wc) return null;
  const hm = naiveHourMinute(unwrap(wc));
  return hm ? `${String(hm.hh).padStart(2, '0')}:${String(hm.mm).padStart(2, '0')}` : null;
};

/**
 * "Wed 15 Jul" from a stored wall clock: the YYYY-MM-DD prefix anchored at UTC
 * noon and formatted in UTC, so weekday/day/month are read straight off the
 * stored date, machine-timezone-independent. Byte-identical to the old
 * occurrenceFormat.formatDateLabel (minus its occurrence '--' fallback, which
 * stays at the call site).
 */
export const formatWallClockDate = (wc: WallClock | null | undefined): string | null => {
  if (!wc) return null;
  const ymd = unwrap(wc).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const date = new Date(`${ymd}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  const fmt = (opt: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...opt }).format(date);
  return `${fmt({ weekday: 'short' })} ${fmt({ day: 'numeric' })} ${fmt({ month: 'short' })}`;
};

/** "Wed 15 Jul, 7:30 PM" -- date + time composed from the two readers above. */
export const formatWallClockDateTime = (
  wc: WallClock | null | undefined,
  opts?: { hour12?: boolean },
): string | null => {
  if (!wc) return null;
  const date = formatWallClockDate(wc);
  const time = formatWallClockTime(wc, opts);
  if (!date && !time) return null;
  if (!time) return date;
  if (!date) return time;
  return `${date}, ${time}`;
};

/** The YYYY-MM-DD London-calendar key of a stored wall clock, for londonDate
 *  comparisons (londonDaysFromTodayForKey, weekdayOfKey, etc.). Reads the date
 *  PREFIX, so a full "YYYY-MM-DDThh:mm" stamp yields its date. */
export const wallClockDateKey = (wc: WallClock | null | undefined): string | null => {
  if (!wc) return null;
  const ymd = unwrap(wc).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(ymd) ? ymd : null;
};

/** The date key ONLY when the whole stored value is a bare date with no time
 *  part (anchored full-string 'YYYY-MM-DD'); null for a stamp that carries a
 *  time. Use where a time-suffixed value must NOT be treated as a plain day --
 *  e.g. sniffIsFestival counting distinct schedule days for festival routing. */
export const wallClockExactDateKey = (wc: WallClock | null | undefined): string | null => {
  if (!wc) return null;
  const s = unwrap(wc);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
};

/**
 * The inclusive list of calendar days from `start` to `end`, as date-only
 * wall clocks.
 *
 * Exists because a festival's day COLUMNS must come from its span, not from
 * the sessions that happen to exist. Deriving them from sessions means a day
 * with no sessions -- or two programme days that collide on one date -- simply
 * vanishes from the page with the count quietly wrong, which is exactly how
 * "All Stars Festival" served a 3-day grid for a Thu-Sun festival on
 * 2026-08-19 and lost Friday entirely.
 *
 * All arithmetic is done at UTC midnight and read back with `toISOString`, so
 * the machine's timezone cannot shift a date. That is deliberate: the
 * neighbouring `formatWallClockLocalIntl` constructs a machine-LOCAL Date and
 * is the one reader in this file whose answer depends on where it runs.
 *
 * Returns [] for a missing, malformed or calendar-impossible bound, for an end
 * before its start, and for a span longer than `maxDays` -- a nonsense span
 * must not be able to allocate an unbounded array or render thousands of
 * columns.
 *
 * "Calendar-impossible" is a separate test from "malformed" and needs to be:
 * `Date.parse('2026-02-30T00:00:00Z')` is not NaN, it is 2026-03-02, so a
 * shape-valid nonsense bound would have rendered two phantom columns after the
 * festival ended. `isRealDateKey` is the repo's existing validator for exactly
 * this (src/lib/londonDate.ts) and is round-trip based, so it is leap-year
 * aware without a second CALENDAR VALIDATOR living here.
 *
 * The day ARITHMETIC below is a different matter and is honestly duplicated:
 * londonDate.ts already exports `addDaysToKey` and `londonDaysBetweenKeys`,
 * which together are this function's body -- but anchored at UTC NOON, chosen
 * there as +/-1h insurance, whereas this steps at UTC MIDNIGHT because it must
 * emit WallClock brands rather than raw keys. Two anchors now coexist. They
 * agree today and nothing forces them to keep agreeing; unifying them is
 * queued debt, not something this function silently resolved.
 *
 * NOTE the caller cannot tell WHICH of those rejections it got -- every one
 * returns []. festivalGridDays reads an empty result as "no span", so an
 * over-cap or impossible span degrades to the session-derived column list
 * rather than announcing itself. That is the pre-fix behaviour, not a new
 * defect, but it is silent; distinguishing the sentinels is queued debt.
 */
export const wallClockDateRange = (
  start: WallClock | null | undefined,
  end: WallClock | null | undefined,
  maxDays = 62,
): WallClock[] => {
  const first = wallClockDateKey(start);
  const last = wallClockDateKey(end);
  if (!first || !last || !isRealDateKey(first) || !isRealDateKey(last)) return [];

  const t0 = Date.parse(`${first}T00:00:00Z`);
  const t1 = Date.parse(`${last}T00:00:00Z`);
  if (!Number.isFinite(t0) || !Number.isFinite(t1) || t1 < t0) return [];

  const span = Math.round((t1 - t0) / 86_400_000) + 1;
  if (span > maxDays) return [];

  const out: WallClock[] = [];
  for (let i = 0; i < span; i += 1) {
    out.push(asWallClock(new Date(t0 + i * 86_400_000).toISOString().slice(0, 10)));
  }
  return out;
};

/**
 * Boundary reader for a stored EVENT TIMEZONE. Treats 'UTC' as UNSPECIFIED
 * (null) rather than as a real zone, so the caller's `?? 'Europe/London'`
 * default applies -- the same safe path a NULL timezone already takes.
 *
 * WHY 'UTC' IS NOT A ZONE HERE: no city and no venue in this DB carries 'UTC'
 * (audited 2026-07-14: cities are Europe/London x70, Europe/Madrid x45, ...,
 * zero UTC). It only ever appears on events/series as a save-or-import DEFAULT
 * artifact, and every row carrying it is really a London event.
 *
 * Taken LITERALLY it is actively harmful, because times are stored local-as-UTC:
 *   - wallClockToInstant(wc, 'UTC') is the IDENTITY (the offset probe measures a
 *     zero delta), which silently disables the BST correction -- shipping a
 *     JSON-LD startDate / ICS DTSTART an hour late for the whole summer.
 *   - dateKeyInTz(d, 'UTC') reads the wrong calendar day near London midnight.
 * Both fail SILENTLY and the brand cannot catch them: this is bad data, not a
 * bad type. Normalising once at the boundary fixes every consumer at once.
 */
export const asEventTimeZone = (raw: unknown): string | null => {
  const tz = typeof raw === 'string' && raw.trim() ? raw.trim() : null;
  return tz === 'UTC' ? null : tz;
};

/** An event's clock: a missing, blank or 'UTC' zone is London. An unknown one degrades to London in the formatters. */
export const eventZone = (raw: unknown): string => asEventTimeZone(raw) ?? LONDON_TZ;

// Build a zoned formatter, falling back to Europe/London if `tz` is not a valid
// IANA zone. new Intl.DateTimeFormat({ timeZone }) throws a RangeError on a
// malformed zone; wallClockToInstant runs in render/effect paths (JSON-LD,
// isPast), so a bad DB timezone must degrade to London rather than crash the
// page. (The pre-brand formatShortDateLabel wrapped this same call in try/catch.)
const ZONED_OPTS: Intl.DateTimeFormatOptions = {
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
};
// Shares londonDate's factory so this fallback and dateKeyInTz's cannot drift
// into two different calendars for the same bad zone -- and so this one caches,
// which the hand-rolled version did not.
const zonedFormatter = zonedFormatterFactory((tz) =>
  new Intl.DateTimeFormat('en-US', { timeZone: tz, ...ZONED_OPTS }),
);

/**
 * Convert a stored wall clock into the TRUE UTC instant it denotes, using the
 * event timezone (default Europe/London). This is the one path that MUST do a
 * real conversion: ICS `Z`-suffixed DTSTART/DTEND and JSON-LD `startDate` are
 * interpreted as real instants by calendar clients and Google.
 *
 * Offset-probe technique lifted from
 * event-page/bento/utils/ics.naiveLocalToCompactUtc (which returns a compact
 * string; this returns the Date). For tz = 'Europe/London' the result equals
 * londonDate.londonWallClockToInstant -- asserted in
 * tests/wallClockFormat.test.ts so the two never diverge.
 */
export const wallClockToInstant = (
  wc: WallClock | null | undefined,
  tz: string = 'Europe/London',
): Date | null => {
  if (!wc) return null;
  const iso = unwrap(wc);
  // Separator is 'T' (jsonb RPCs) or a space (::text-cast RPCs like
  // get_calendar_events_v2, "2026-07-17 20:00:00+00"). A time is required --
  // a date-only value has no instant, so it still returns null.
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m;
  const guess = new Date(`${y}-${mo}-${d}T${h}:${mi}:${s ?? '00'}Z`);
  if (Number.isNaN(guess.getTime())) return null;
  const parts = zonedFormatter(tz).formatToParts(guess);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  const hour = get('hour') === '24' ? '00' : get('hour');
  const observed = new Date(
    `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}:${get('second')}Z`,
  );
  if (Number.isNaN(observed.getTime())) return null;
  const delta = observed.getTime() - guess.getTime();
  return new Date(guess.getTime() - delta);
};

// INTERNAL: a Date whose LOCAL calendar fields equal the stored wall clock, for
// feeding local-timezone formatters (date-fns `format`, Intl). NOT exported --
// its epoch value is machine-timezone-dependent and MEANINGLESS, so it must
// never escape this module, be diffed, or be treated as an instant (use
// wallClockToInstant for that). Accepts a date-only "YYYY-MM-DD" (-> midnight)
// or a full ISO stamp. (Around the machine tz's own DST switch a nonexistent
// local hour may normalise; negligible in practice and CI runs in UTC.)
const toLocalDate = (wc: WallClock | null | undefined): Date | null => {
  if (!wc) return null;
  const p = naiveParts(wc);
  if (!p) return null;
  const date = new Date(p.y, p.mo - 1, p.d, p.h, p.mi, p.s, 0);
  return Number.isNaN(date.getTime()) ? null : date;
};

/**
 * Format a stored wall clock AS STORED with a date-fns pattern, machine-timezone
 * independent. Replaces the old exported wallClockToLocalDate: the raw
 * local-positioned Date never leaves this module, so it can't be mistaken for a
 * real instant or diffed.
 */
export const formatWallClockLocal = (
  wc: WallClock | null | undefined,
  pattern: string,
): string | null => {
  const d = toLocalDate(wc);
  return d ? format(d, pattern) : null;
};

/**
 * Format a stored wall clock AS STORED with Intl.DateTimeFormat (for the
 * weekday/day/month/year short-date chip). Same "raw Date stays internal" rule
 * as formatWallClockLocal.
 */
export const formatWallClockLocalIntl = (
  wc: WallClock | null | undefined,
  options: Intl.DateTimeFormatOptions,
  locale: string = 'en-GB',
): string | null => {
  const d = toLocalDate(wc);
  return d ? new Intl.DateTimeFormat(locale, options).format(d) : null;
};

/**
 * Whole minutes from `start` to `end`, both stored wall clocks. Since both carry
 * the same (+00) offset the naive difference IS the wall-clock difference -- no
 * timezone handling needed. Returns null if either is unparseable. Reads the
 * digits via regex (not Date.parse, which rejects a 2-digit '+00' offset on iOS
 * Safari), matching the pre-brand duration result for valid stamps.
 */
export const wallClockDurationMinutes = (
  start: WallClock | null | undefined,
  end: WallClock | null | undefined,
): number | null => {
  if (!start || !end) return null;
  const a = naiveParts(start);
  const b = naiveParts(end);
  if (!a || !b) return null;
  const aMs = Date.UTC(a.y, a.mo - 1, a.d, a.h, a.mi, a.s);
  const bMs = Date.UTC(b.y, b.mo - 1, b.d, b.h, b.mi, b.s);
  return (bMs - aMs) / 60000;
};

// --- Instant readers --------------------------------------------------------

/** Parse a true-UTC Instant into a Date. Correct BY DEFAULT for real instants
 *  (created_at / cutoff_at / drawn_at): unlike WallClock, these are moments. */
export const instantToDate = (i: Instant | null | undefined): Date | null => {
  if (!i) return null;
  return parseUtcIso(unwrap(i));
};

// ---- Time to be confirmed (owner decision 2026-10-09, option B; admin migration 20261109920000).
//
// A date with NO timed session carries the SERIES default as its start/end (the organiser-create
// 20:00 plus a default duration). That is not a real time, so every public surface shows the date
// only, with the words below, and never the clock time.
//
// The readers (get_calendar_events_v2, get_public_events_list_v2, event_view_p5) return a per-date
// `has_timed_session` boolean. It may be MISSING (a payload served before the migration, a cached
// page): a missing or null flag renders exactly as before. Only an explicit `false` is "to be
// confirmed". This section is the ONE mapping from that flag to copy; no surface spells the words.
//
// Lives HERE, not in its own module, on purpose: it is imported by several lazily-loaded surfaces
// (/event/:id, /parties, /classes), and as a separate file Rollup emitted it as one more shared
// first-load chunk on each of them, tripping the bundle-budget chunk ratchet. Every one of those
// surfaces already loads this file, so folding it in costs no request.

/** The words shown instead of a clock time. */
export const TIME_TBC_LABEL = 'Time to be confirmed';

/** What the person can do about it (for surfaces with room for a second line). */
export const TIME_TBC_HINT = 'The organiser has not set a time yet. Check back closer to the date.';

/** true only when the reader said, explicitly, that the date has no timed session. */
export const isTimeToBeConfirmed = (hasTimedSession: unknown): boolean => hasTimedSession === false;

/** The time text a surface prints: its own label when the date is timed, else the TBC words. */
export const timeLabelOrTbc = (hasTimedSession: unknown, timeLabel: string | null): string | null =>
  isTimeToBeConfirmed(hasTimedSession) ? TIME_TBC_LABEL : timeLabel;

/**
 * An all-day calendar entry for a date with no time: DATE values (RFC 5545 VALUE=DATE; Google
 * Calendar `dates=` takes the same form). The end is exclusive, so it is the next day.
 * null when the stored wall clock has no readable date.
 */
export const allDayDateRange = (
  wc: WallClock | null | undefined,
): { start: string; end: string } | null => {
  const key = wallClockDateKey(wc);
  if (!key) return null;
  const compact = (k: string) => k.replace(/-/g, '');
  return { start: compact(key), end: compact(addDaysToKey(key, 1)) };
};

/**
 * The ONE whole-day range of a FESTIVAL, first to last day: calendar links, .ics files and JSON-LD.
 * Takes 'YYYY-MM-DD' keys, never instants, so no clock time can reach any of them and a festival
 * with no start or end time still has its dates.
 *   start / end        compact, `end` EXCLUSIVE (the day after the last day): .ics VALUE=DATE, Google
 *   endKey             that same exclusive end as a key (Outlook)
 *   firstDay / lastDay the days themselves, both INCLUSIVE (schema.org Date)
 * A missing, unreal or reversed last day collapses to the first. null = no readable first day.
 */
export const festivalWholeDayRange = (
  firstKey: string | null | undefined,
  lastKey: string | null | undefined,
): { start: string; end: string; endKey: string; firstDay: string; lastDay: string } | null => {
  if (!firstKey || !isRealDateKey(firstKey)) return null;
  const lastDay = clampRangeEndKey(firstKey, lastKey);
  const first = allDayDateRange(asWallClock(firstKey));
  const last = allDayDateRange(asWallClock(lastDay));
  if (!first || !last) return null;
  return { start: first.start, end: last.end, endKey: addDaysToKey(lastDay, 1), firstDay: firstKey, lastDay };
};

/**
 * The DTSTART/DTEND lines of one VEVENT. A to-be-confirmed date is published as an ALL-DAY event
 * (VALUE=DATE), never at the series default time; a timed date keeps its instants exactly as before
 * (`toCompactUtc` is the caller's own wall-clock -> compact UTC conversion).
 */
export const icsDateLines = (
  allDay: boolean,
  start: WallClock | null,
  end: WallClock | null,
  toCompactUtc: (wc: WallClock | null) => string | null,
): string[] => {
  if (allDay) {
    const range = allDayDateRange(start);
    return range ? [`DTSTART;VALUE=DATE:${range.start}`, `DTEND;VALUE=DATE:${range.end}`] : [];
  }
  const s = toCompactUtc(start);
  const e = toCompactUtc(end ?? start);
  return [s ? `DTSTART:${s}` : null, e ? `DTEND:${e}` : null].filter((x): x is string => x !== null);
};
