import { ALL_CITIES, type SearchFilterOpts, type SearchResultEvent } from '@/hooks/useSearchResults';
import { addDaysToKey, londonDaysFromTodayForKey, londonTodayKey, weekdayOfKey } from '@/lib/londonDate';
import { asWallClockOrNull, formatWallClockDate, wallClockDateKey } from '@/lib/time/wallClock';
import { hrefFor } from '@/lib/searchEntities';

// Pure helpers for the Explore page (flags.searchExplore): the picks, how they
// become search_public_v8 args, the removable pills, the count button and the
// day groups. No React here, so every rule is table-testable.

export type ExploreLevel = 'any' | 'mostly_beginners' | 'mixed' | 'strong';
export type ExploreWhen = 'upcoming' | 'weekend' | 'week' | 'month' | 'dates';

export interface ExploreState {
  level: ExploreLevel;
  categories: string[];
  formats: string[];
  styles: string[];
  when: ExploreWhen;
  dateFrom: string | null;
  dateTo: string | null;
  allCities: boolean;
}

export const EMPTY_EXPLORE: ExploreState = {
  level: 'any', categories: [], formats: [], styles: [], when: 'upcoming', dateFrom: null, dateTo: null, allCities: false,
};

/** Level segment: the v6 level tokens (LevelFilter.tsx); Any = no filter. */
export const LEVEL_SEGMENTS: { value: ExploreLevel; label: string }[] = [
  { value: 'any', label: 'Any' },
  { value: 'mostly_beginners', label: 'Beginner' },
  { value: 'mixed', label: 'Mixed' },
  { value: 'strong', label: 'Strong' },
];

/** Type tiles: genre -> p_category, shape -> p_format (stored lowercase tokens). */
export const TYPE_TILES: { token: string; axis: 'categories' | 'formats'; label: string; emoji: string }[] = [
  { token: 'party', axis: 'categories', label: 'Party', emoji: '\u{1F389}' },
  { token: 'class', axis: 'categories', label: 'Class', emoji: '\u{1F393}' },
  { token: 'workshop', axis: 'categories', label: 'Workshop', emoji: '\u{1F6E0}\u{FE0F}' },
  { token: 'masterclass', axis: 'categories', label: 'Masterclass', emoji: '\u{1F3C6}' },
  { token: 'festival', axis: 'formats', label: 'Festival', emoji: '\u{1F3AA}' },
  { token: 'course', axis: 'formats', label: 'Course', emoji: '\u{1F4DA}' },
];

export const WHEN_CHIPS: { value: Exclude<ExploreWhen, 'dates'>; label: string }[] = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'weekend', label: 'This weekend' },
  { value: 'week', label: 'Next 7 days' },
  { value: 'month', label: 'This month' },
];

/** Browse tiles: plain links to the existing list pages. */
export const BROWSE_TILES: { to: string; label: string; emoji: string }[] = [
  { to: '/teachers', label: 'Teachers', emoji: '\u{1F393}' },
  { to: '/djs', label: 'DJs', emoji: '\u{1F3A7}' },
  { to: '/organisers', label: 'Organisers', emoji: '\u{1F3E2}' },
];

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export function toggleType(s: ExploreState, token: string): ExploreState {
  const tile = TYPE_TILES.find((t) => t.token === token);
  if (!tile) return s;
  return { ...s, [tile.axis]: toggle(s[tile.axis], token) };
}

export const toggleStyle = (s: ExploreState, style: string): ExploreState => ({ ...s, styles: toggle(s.styles, style) });

/** London-calendar range for a When pick (date keys, inclusive). Upcoming = no bounds. */
export function whenRange(s: ExploreState, now: Date = new Date()): { from: string | null; to: string | null } {
  const today = londonTodayKey(now);
  switch (s.when) {
    case 'weekend': {
      // Fri, Sat or Sun today: this weekend runs from today to Sunday.
      const dow = weekdayOfKey(today); // 0 Sun .. 6 Sat
      if (dow === 0) return { from: today, to: today };
      if (dow === 5 || dow === 6) return { from: today, to: addDaysToKey(today, 7 - dow) };
      return { from: addDaysToKey(today, 5 - dow), to: addDaysToKey(today, 7 - dow) };
    }
    case 'week':
      return { from: today, to: addDaysToKey(today, 6) };
    case 'month': {
      const [y, m] = today.split('-').map(Number);
      const firstNext = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
      return { from: today, to: addDaysToKey(firstNext, -1) };
    }
    case 'dates': {
      // v8 stops filtering finished events once ANY date bound is sent, so a past
      // (or missing) From is clamped to today's London date. Accepted gap: an event
      // that ended earlier today can still show under "Tonight".
      if (!s.dateFrom && !s.dateTo) return { from: null, to: null };
      const from = !s.dateFrom || s.dateFrom < today ? today : s.dateFrom;
      return { from, to: s.dateTo };
    }
    default:
      return { from: null, to: null };
  }
}

/** The hook opts for the current picks (explore path, search_public_v8). */
export function toSearchOpts(s: ExploreState, now: Date = new Date(), sectionLimit = 8): SearchFilterOpts {
  const r = whenRange(s, now);
  return {
    explore: true,
    sectionLimit,
    categories: s.categories,
    formats: s.formats,
    styles: s.styles,
    levels: s.level === 'any' ? [] : [s.level],
    dateFrom: r.from,
    dateTo: r.to,
    ...(s.allCities ? { citySlugOverride: ALL_CITIES } : {}),
  };
}

export interface ExplorePill { id: string; label: string }

/** The picks as removable pills, in page order. Upcoming / current city are defaults, not pills. */
export function pillsFor(s: ExploreState): ExplorePill[] {
  const out: ExplorePill[] = [];
  const lv = LEVEL_SEGMENTS.find((l) => l.value === s.level);
  if (s.level !== 'any' && lv) out.push({ id: 'level', label: lv.label });
  TYPE_TILES.forEach((t) => { if (s[t.axis].includes(t.token)) out.push({ id: `type:${t.token}`, label: t.label }); });
  s.styles.forEach((st) => out.push({ id: `style:${st}`, label: st }));
  // "Pick dates" with nothing entered runs the same query as Upcoming: no pill.
  const emptyDates = s.when === 'dates' && !s.dateFrom && !s.dateTo;
  if (s.when !== 'upcoming' && !emptyDates) {
    const label = s.when === 'dates' ? datesLabel(s) : WHEN_CHIPS.find((w) => w.value === s.when)?.label ?? '';
    out.push({ id: 'when', label });
  }
  if (s.allCities) out.push({ id: 'city', label: 'All cities' });
  return out;
}

function datesLabel(s: ExploreState): string {
  const f = formatWallClockDate(asWallClockOrNull(s.dateFrom));
  const t = formatWallClockDate(asWallClockOrNull(s.dateTo));
  if (f && t) return `${f} \u2013 ${t}`;
  if (f) return `From ${f}`;
  if (t) return `Until ${t}`;
  return 'Dates';
}

export function removePill(s: ExploreState, id: string): ExploreState {
  if (id === 'level') return { ...s, level: 'any' };
  if (id === 'when') return { ...s, when: 'upcoming', dateFrom: null, dateTo: null };
  if (id === 'city') return { ...s, allCities: false };
  if (id.startsWith('type:')) return toggleType(s, id.slice(5));
  if (id.startsWith('style:')) return { ...s, styles: s.styles.filter((x) => x !== id.slice(6)) };
  return s;
}

export type CountStatus = 'loading' | 'error' | 'ready';

/** The pinned "Show N events" button. */
export function showButton(status: CountStatus, n: number): { label: string; disabled: boolean; reason: string | null } {
  if (status !== 'ready') return { label: 'Show events', disabled: false, reason: null };
  if (n <= 0) return { label: 'No events match', disabled: true, reason: 'Try removing a filter.' };
  return { label: n === 1 ? 'Show 1 event' : `Show ${n} events`, disabled: false, reason: null };
}

export const resultsHeading = (n: number) => (n === 1 ? '1 event' : `${n} events`);

/** Level row shows only when the probe has at least one rated event. */
export const hasAnyLevel = (events: Pick<SearchResultEvent, 'derived_level'>[] | undefined) =>
  (events ?? []).some((e) => e.derived_level != null);

export interface DayGroup { key: string; label: string; sub: string | null; events: SearchResultEvent[] }

/** An untimed festival has no start_time: read its date instead (`occurrence_date`, the name the public
 *  list RPC uses; search does not send it yet). Every other event keeps start_time only. */
const dayStampOf = (e: SearchResultEvent & { occurrence_date?: string | null }) =>
  asWallClockOrNull(e.start_time) ?? (e.event_type === 'festival' ? asWallClockOrNull(e.occurrence_date) : null);

/** Group events (already soonest first) by their London day. Tonight / Tomorrow for the first two days. */
export function groupByDay(events: SearchResultEvent[], now: Date = new Date()): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const e of events) {
    if (e.is_ended) continue;
    const wc = dayStampOf(e);
    const key = wallClockDateKey(wc) ?? 'tbc';
    let g = groups[groups.length - 1];
    if (!g || g.key !== key) {
      const date = key === 'tbc' ? 'Date to be confirmed' : formatWallClockDate(wc) ?? key;
      const days = key === 'tbc' ? null : londonDaysFromTodayForKey(key, now);
      const label = days === 0 ? 'Tonight' : days === 1 ? 'Tomorrow' : date;
      g = { key, label, sub: days === 0 || days === 1 ? date : null, events: [] };
      groups.push(g);
    }
    g.events.push(e);
  }
  return groups;
}

/** Event card link: festivals go to their festival page, as in the overlay. */
export const eventHref = (e: Pick<SearchResultEvent, 'id' | 'event_type'>) =>
  e.event_type === 'festival' ? `/festival/${e.id}` : hrefFor('event', e.id);

/** search_public_v8 caps p_section_limit at 50, so one fixed request; no paging. */
export const RESULTS_LIMIT = 50;
