import { resolveEventImage } from '@/lib/utils';
import type { CalendarEventRow } from '@/integrations/supabase/eventRpcs';
import { isTimeToBeConfirmed, wallClockTimeKey } from '@/lib/time/wallClock';
import { eventHref } from '@/lib/seo/eventHref';
import { isFestivalByFormat } from '@/lib/eventFormat';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type Category = 'all' | 'parties' | 'classes';
export type ViewType = 'calendar' | 'list';

export interface CalendarEventItem {
  id: string;
  date: number;
  month: number;
  year: number;
  startDate: Date;
  endDate: Date;
  instanceDateIso: string;
  type: 'parties' | 'classes' | 'both';
  // Format-primary festival flag (Phase 8): format === 'festival', falling back to
  // the legacy `type` proxy for null-format rows (see src/lib/eventFormat.ts).
  // Festivals are multi-day and link to the festival hub page; the calendar marks
  // them distinctly (badge + gold dot).
  isFestival: boolean;
  hasParty: boolean;
  hasClass: boolean;
  title: string;
  startTime: string;
  endTime: string;
  partyStart?: string;
  partyEnd?: string;
  classStart?: string;
  classEnd?: string;
  venueName: string;
  eventLink: string;
  coverImageUrl: string | null;
  goingCount?: number;
  venueLat?: number | null;
  venueLng?: number | null;
  // Cancellation surfacing -- mirrors CalendarEventRow.is_cancelled.
  // Cancelled occurrences still appear on the calendar but render
  // with the CANCELLED red strip + dimmed image (matches Tonight).
  isCancelled: boolean;
  cancellationReasonLabel: string | null;
  // The date has no timed session: show the date with TIME_TBC_LABEL, never startTime.
  timeTbc: boolean;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

export { DAYS, MONTHS };

/** "start – end", or just "start" when there is no end (null / undefined / ''). Never prints a made-up end. */
export const formatTimeRange = (start: string | null | undefined, end: string | null | undefined): string =>
  start && end ? `${start} \u2013 ${end}` : (start || '');

const fmtTime = (t: string | null | undefined): string | undefined => {
  if (!t) return undefined;
  // If the value looks like a full datetime (contains 'T' or starts with a date),
  // extract the time portion first.
  const sep = t.indexOf('T') !== -1 ? t.indexOf('T') : t.indexOf(' ');
  const timePart = sep !== -1 && sep > 4 ? t.substring(sep + 1) : t;
  return timePart.substring(0, 5);
};

const parseJson = (value: unknown): Record<string, unknown> => {
  if (!value) return {};
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return typeof parsed === 'object' && parsed !== null ? parsed : {};
    } catch {
      return {};
    }
  }
  if (typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
  return {};
};

// ---------------------------------------------------------------------------
// Transform RPC rows → CalendarEventItem[]
// ---------------------------------------------------------------------------

interface KeyTimesSlot { active?: boolean; start?: string; end?: string }
interface KeyTimesData {
  party?: KeyTimesSlot;
  classes?: KeyTimesSlot;
}

const asKeyTimes = (obj: Record<string, unknown>): KeyTimesData => obj as unknown as KeyTimesData;

/** Extract HH:MM time from a program item — checks both start/end and start_time/end_time keys. */
const extractProgramTime = (item: Record<string, unknown>, key: 'start' | 'end'): string | undefined =>
  fmtTime(item[key] as string | null | undefined) ??
  fmtTime(item[`${key}_time`] as string | null | undefined);

/**
 * Given a list of program items all sharing the same type, return the combined
 * time range: [earliest start, latest end].  Returns undefined for each field
 * if none of the items carry usable times.
 */
const programClassRange = (
  items: Array<Record<string, unknown>>,
): { start: string | undefined; end: string | undefined } => {
  const starts: string[] = [];
  const ends: string[] = [];
  for (const item of items) {
    const s = extractProgramTime(item, 'start');
    const e = extractProgramTime(item, 'end');
    if (s) starts.push(s);
    if (e) ends.push(e);
  }
  // Sort lexicographically — HH:MM strings sort correctly as strings
  const earliest = starts.sort()[0];
  const latest = ends.sort().at(-1);
  return { start: earliest, end: latest };
};

export type VenueCoordMap = Map<string, { lat: number | null; lng: number | null }>;

export const transformCalendarEvents = (
  raw: CalendarEventRow[],
  venueCoords?: VenueCoordMap,
): CalendarEventItem[] =>
  raw.map((event) => {
    // instance_date is a 'YYYY-MM-DD' calendar day. Build the Date from its
    // parts (local-calendar construction) — `new Date('YYYY-MM-DD')` parses
    // as UTC midnight, so local getters put the event on the previous day's
    // cell for any visitor west of UTC.
    const [iy, im, id] = (event.instance_date ?? '').slice(0, 10).split('-').map(Number);
    const instanceDate = new Date(iy, im - 1, id);
    const normalizedStart = new Date(iy, im - 1, id, 0, 0, 0, 0);
    const normalizedEnd = new Date(iy, im - 1, id, 23, 59, 59, 999);

    // Parse key_times (root-level then meta_data fallback)
    const meta = parseJson(event.meta_data);
    let keyTimesRaw = parseJson(event.key_times);
    if (Object.keys(keyTimesRaw).length === 0) {
      keyTimesRaw = parseJson(meta.key_times);
    }
    const keyTimes = asKeyTimes(keyTimesRaw);

    // Program-based flags and times (festival / multi-session meta)
    let programHasParty = false;
    let programHasClass = false;
    const program = meta.program;
    const classItems: Array<Record<string, unknown>> = [];
    const partyItems: Array<Record<string, unknown>> = [];

    if (Array.isArray(program)) {
      for (const item of program as Array<Record<string, unknown>>) {
        if (item?.type === 'party') { programHasParty = true; partyItems.push(item); }
        if (item?.type === 'class' || item?.type === 'workshop') { programHasClass = true; classItems.push(item); }
        if (Array.isArray(item?.music_styles) && (item.music_styles as string[]).includes('party')) {
          programHasParty = true;
          partyItems.push(item);
        }
      }
    }

    // Derive from program + key_times combined — the RPC has_class/has_party
    // are unreliable (live DB returns true for all events regardless of data).
    // Use OR: either source saying "active" is sufficient. The ternary
    // (program ? programHas : keyTimes) broke when program was [] (truthy
    // but empty) or when program had only one type while key_times had both.
    const hasParty = programHasParty || !!keyTimes.party?.active;
    const hasClass = programHasClass || !!keyTimes.classes?.active;

    // Class times: aggregate across ALL sources → earliest start, latest end.
    // RPC row times are branded WallClocks -> read via wallClockTimeKey (byte-equal
    // to fmtTime); program/key_times values are untyped JSON -> stay on fmtTime.
    const rpcClassStart = wallClockTimeKey(event.class_start);
    const rpcClassEnd   = wallClockTimeKey(event.class_end);
    const progClass     = classItems.length > 0 ? programClassRange(classItems) : { start: undefined, end: undefined };

    const allClassStarts = [rpcClassStart, progClass.start, fmtTime(keyTimes.classes?.start)].filter((v): v is string => !!v);
    const allClassEnds   = [rpcClassEnd,   progClass.end,   fmtTime(keyTimes.classes?.end)  ].filter((v): v is string => !!v);
    const classStart = allClassStarts.length ? allClassStarts.sort()[0]    : undefined;
    const classEnd   = allClassEnds.length   ? allClassEnds.sort().at(-1)  : undefined;

    // Party times: aggregate across ALL sources → earliest start, latest end
    const rpcPartyStart = wallClockTimeKey(event.party_start);
    const rpcPartyEnd   = wallClockTimeKey(event.party_end);
    const progParty     = partyItems.length > 0 ? programClassRange(partyItems) : { start: undefined, end: undefined };

    const allPartyStarts = [rpcPartyStart, progParty.start, fmtTime(keyTimes.party?.start)].filter((v): v is string => !!v);
    const allPartyEnds   = [rpcPartyEnd,   progParty.end,   fmtTime(keyTimes.party?.end)  ].filter((v): v is string => !!v);
    const partyStart = allPartyStarts.length ? allPartyStarts.sort()[0]   : undefined;
    const partyEnd   = allPartyEnds.length   ? allPartyEnds.sort().at(-1) : undefined;

    const globalStart = wallClockTimeKey(event.start_time);
    const globalEnd = wallClockTimeKey(event.end_time);

    let type: CalendarEventItem['type'];
    if (hasParty && hasClass) type = 'both';
    else if (hasParty) type = 'parties';
    else type = 'classes';

    return {
      id: event.event_id,
      date: instanceDate.getDate(),
      month: instanceDate.getMonth(),
      year: instanceDate.getFullYear(),
      startDate: normalizedStart,
      endDate: normalizedEnd,
      instanceDateIso: event.instance_date,
      type,
      // Phase 8: format-primary festival check (shared predicate) with a legacy
      // `type` fallback for null-format rows. See src/lib/eventFormat.ts.
      isFestival: isFestivalByFormat(event),
      hasParty,
      hasClass,
      title: event.name,
      startTime: partyStart ?? classStart ?? globalStart ?? 'TBA',
      // No end is legal (a session may have a start only): '' = show start only.
      endTime: partyEnd ?? classEnd ?? globalEnd ?? '',
      partyStart,
      partyEnd,
      classStart,
      classEnd,
      venueName: event.location || (meta.venues as any)?.[0]?.name || 'Venue TBA',
      eventLink: eventHref(event as { slug?: string | null; event_id: string }, String(event.occurrence_id ?? "")),
      coverImageUrl: resolveEventImage(event.photo_url, null),
      venueLat: venueCoords?.get(event.event_id)?.lat ?? null,
      venueLng: venueCoords?.get(event.event_id)?.lng ?? null,
      isCancelled: event.is_cancelled === true,
      cancellationReasonLabel: event.cancellation_reason_label ?? null,
      timeTbc: isTimeToBeConfirmed(event.has_timed_session),
    };
  });

// ---------------------------------------------------------------------------
// Filtering
// ---------------------------------------------------------------------------

const isSameDay = (isoStr: string, date: Date): boolean =>
  isoStr.split('T')[0] === date.toISOString().split('T')[0];

export const isEventVisibleOnDay = (event: CalendarEventItem, day: Date, category: Category): boolean => {
  const visible = event.instanceDateIso
    ? isSameDay(event.instanceDateIso, day)
    : day >= event.startDate && day <= event.endDate;

  if (!visible) return false;
  if (category === 'all') return true;
  if (category === 'parties') return event.hasParty;
  if (category === 'classes') return event.hasClass;
  return true;
};

export const matchesCategory = (event: CalendarEventItem, category: Category): boolean => {
  if (category === 'all') return true;
  if (category === 'parties') return event.hasParty;
  if (category === 'classes') return event.hasClass;
  return true;
};

export interface DayDotFlags {
  hasEvents: boolean;
  hasParty: boolean;
  hasClass: boolean;
  hasFestival: boolean;
  /** Every visible event on the day (in the active category) is cancelled. */
  allCancelled: boolean;
}

/**
 * Single source of truth for calendar cell dot rendering.
 *
 *   category === 'parties' → hasClass is always false
 *   category === 'classes' → hasParty is always false
 *   category === 'all'     → both reflect underlying events
 */
export const getDayDotFlags = (
  events: CalendarEventItem[],
  day: Date,
  category: Category,
): DayDotFlags => {
  let hasEvents = false;
  let hasParty = false;
  let hasClass = false;
  let hasFestival = false;
  let visibleCount = 0;
  let cancelledCount = 0;

  for (const e of events) {
    const visible = e.instanceDateIso
      ? isSameDay(e.instanceDateIso, day)
      : day >= e.startDate && day <= e.endDate;
    if (!visible) continue;

    // Skip events that don't belong to the active tab at all.
    if (category === 'parties' && !e.hasParty) continue;
    if (category === 'classes' && !e.hasClass) continue;

    hasEvents = true;
    visibleCount += 1;
    if (e.isCancelled) cancelledCount += 1;
    if (category !== 'classes' && e.hasParty) hasParty = true;
    if (category !== 'parties' && e.hasClass) hasClass = true;
    if (e.isFestival) hasFestival = true;
  }

  const allCancelled = hasEvents && cancelledCount === visibleCount;
  return { hasEvents, hasParty, hasClass, hasFestival, allCancelled };
};

/** Monday-adjusted day index (0 = Mon, 6 = Sun) */
export const mondayIndex = (jsDay: number): number => (jsDay === 0 ? 6 : jsDay - 1);
