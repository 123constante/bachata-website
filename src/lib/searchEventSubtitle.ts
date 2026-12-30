import { asWallClockOrNull, formatWallClockDate, formatWallClockDateTime } from '@/lib/time/wallClock';

// The second line of an event search result ("Fri 30 Oct, 8 PM, London" with a middle dot), one
// mapping for the /search page and the search overlay. Owner walk 2026-10-08: a
// row read only "london-gb". search_public_v4/v5/v6 return per event: start_time
// (the next scheduled date, a London wall clock stamped +00, shown as stored),
// is_ended (v6) and city_slug. They return NO venue, so none is shown here.

export interface EventSubtitleInput {
  start_time: string | null;
  event_type?: string | null;
  /** search_public_v8, untimed festivals only: the day, as start_time is null. */
  occurrence_date?: string | null;
  city_slug: string | null;
  is_ended?: boolean | null;
  course?: { state: 'coming' | 'running' | 'finished'; n?: number; of?: number; date?: string };
}

/** 'london-gb' -> 'London', 'san-sebastian-es' -> 'San Sebastian'. */
export function cityFromSlug(slug: string | null | undefined): string | null {
  const s = (slug ?? '').trim().toLowerCase().replace(/-[a-z]{2}$/, '');
  if (!s) return null;
  return s.split('-').filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

/** untimedSubtitleDay: an untimed festival's day, date only (the same rule as dayStampOf in
 *  components/search/explore/exploreFilters.ts). Null for every other row. */
const untimedSubtitleDay = (e: EventSubtitleInput): string | null =>
  !e.start_time && e.event_type === 'festival' ? formatWallClockDate(asWallClockOrNull(e.occurrence_date)) : null;

export function eventResultSubtitle(e: EventSubtitleInput): string | null {
  if (e.course) {
    const day = e.course.date
      ? new Date(`${e.course.date}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
      : null;
    const what = e.course.state === 'finished' ? 'Course finished'
      : e.course.state === 'running' && e.course.n && e.course.of ? `Course, class ${e.course.n} of ${e.course.of}`
      : e.course.state === 'coming' && day ? `Course starts ${day}`
      : 'Course';
    return [what, cityFromSlug(e.city_slug)].filter(Boolean).join(' \u00b7 ');
  }
  const when = e.is_ended ? 'No longer running'
    : untimedSubtitleDay(e) ?? formatWallClockDateTime(asWallClockOrNull(e.start_time));
  const parts = [when, cityFromSlug(e.city_slug)].filter((p): p is string => !!p);
  return parts.length ? parts.join(' \u00b7 ') : null;
}
