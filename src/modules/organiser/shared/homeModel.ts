// Pure, client-free view model for the organiser home (Lever 2 W2, mockup
// 01-B with 01-C's attention notice). Input is organiser_home_v1's JSON.

import { isOnToday } from '@/lib/londonDate';
import { fullDate } from './dateWords';

export interface HomeDate {
  occurrence_id: string;
  /** Plain London calendar date, YYYY-MM-DD. */
  occurrence_date: string;
  /** Last day of a run of days (a festival); absent on an older read. */
  end_date?: string | null;
  lifecycle_status: string;
  /** London wall-clock time stored as if UTC (ADR-002 "local-as-Z"). */
  materialised_start_utc: string | null;
  has_own_changes: boolean;
}

interface HomeDecision {
  action: string;
  to_state: string | null;
  reason: string | null;
  created_at: string;
}

export interface HomeSeriesFull {
  id: string;
  name: string;
  slug: string | null;
  format: string | null;
  category: string | null;
  lifecycle_status: string;
  default_local_start_time: string | null;
  /** The event's cover; null drives the D6 `no_cover` row. */
  default_cover_image_url: string | null;
  /** When the series was created (timestamptz); a draft older than 7 days is a D6 row. */
  created_at: string;
  /** SCHEDULED dates from today (home_v1 v2, R3-3): a cancelled date is not counted. */
  upcoming_count: number;
  /** Cancelled dates from today (R3-3): what C45 "Put it back" can offer. */
  cancelled_upcoming_count: number;
  /** The first scheduled dates from today (home_v1 returns 3). */
  next_dates: HomeDate[];
  latest_decision: HomeDecision | null;
}

/**
 * THE archived predicate (R3-4): every consumer of the home payload filters
 * series through this one function, so an archived series is never a row,
 * a chip or a count anywhere. organiser_home_v1 v2 also drops them server-side.
 */
export const isListedSeries = (s: { lifecycle_status: string }): boolean => s.lifecycle_status !== 'archived';

/**
 * HH:MM of a local-as-Z timestamp. The digits ARE London wall-clock time, so
 * they are read straight off the string; converting through a time zone
 * would shift them by the UTC offset (an hour in summer).
 */
export function localAsZTime(iso: string | null | undefined): string | null {
  const match = iso?.match(/T(\d{2}):(\d{2})/);
  return match ? `${match[1]}:${match[2]}` : null;
}

/**
 * "Tuesday 6 October" for a London calendar date, with the year when it is not
 * today's year ("Wednesday 6 October 2027"), so a date a year away never reads
 * as this one. An unknown `today` ('') always shows the year. The words are
 * shared/dateWords.ts fullDate (one formatter, full names: INT-B S-1).
 */
export const calendarDate = (date: string, today: string): string => fullDate(date, today);

/** calendarDate, or "Tonight" for today's date. */
export function dateLabel(date: string, today: string): string {
  return date === today ? 'Tonight' : calendarDate(date, today);
}

const isCancelled = (date: HomeDate) => date.lifecycle_status === 'cancelled';

type AttentionKind = 'cancelled' | 'tonight';

export interface AttentionItem {
  kind: AttentionKind;
  seriesId: string;
  text: string;
}

/**
 * What needs the organiser now: a cancelled upcoming date (dancers see it),
 * then tonight's date. (Everything is live (D4): there is no review step.)
 */
export function attentionItems(series: HomeSeriesFull[], today: string): AttentionItem[] {
  const items: AttentionItem[] = [];
  for (const s of series.filter(isListedSeries)) {
    for (const d of s.next_dates) {
      if (isCancelled(d)) {
        items.push({
          kind: 'cancelled',
          seriesId: s.id,
          text: `"${s.name}" on ${dateLabel(d.occurrence_date, today)} is cancelled. Dancers see the cancellation.`,
        });
      }
    }
  }
  for (const s of series.filter(isListedSeries)) {
    const tonight = s.next_dates.find((d) => isOnToday(d, today) && !isCancelled(d));
    if (tonight && s.lifecycle_status === 'live') {
      // Day two of a festival has no start of its own here: the stored time is day one's.
      const time = tonight.occurrence_date === today ? localAsZTime(tonight.materialised_start_utc) : null;
      items.push({ kind: 'tonight', seriesId: s.id, text: `"${s.name}" is on tonight${time ? ` at ${time}` : ''}.` });
    }
  }
  return items;
}

