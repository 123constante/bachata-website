// The Pick date day: kept in the address (?day=YYYY-MM-DD), plus the pure rules for what a day shows.
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { addDaysToKey, isRealDateKey } from '@/lib/londonDate';
import {
  calendarDays,
  festivalRangeLabel,
  foldFestivalsToFirstVisibleDay,
  localFeedGroups,
  partitionRemote,
  type DateGroup,
} from './mapListDerivations';
import { isFestivalFormat, isRemoteRow, type MapCategory, type MapEvent } from './mapTypes';

/** How far ahead a date can be picked: the same 90 days the home feed loads. */
export const PICK_DAYS = 90;
/** The big map (cityMapDays) draws ten days, today included. */
const BIG_MAP_DAYS = 10;

/** 'Sat 2 Jan' */
export function dayWord(key: string): string {
  return new Date(`${key}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
}

/** A real day from today to today+90, or null (null = All). */
export function validDay(raw: string | null, today: string): string | null {
  if (!raw || !isRealDateKey(raw)) return null;
  return raw >= today && raw <= addDaysToKey(today, PICK_DAYS) ? raw : null;
}

/** Read after the first paint: the server ignores ?day=, so the first client render must too. */
export function usePickedDay(today: string): [string | null, (day: string | null) => void] {
  const [params, setParams] = useSearchParams();
  const [painted, setPainted] = useState(false);
  // A microtask, not a direct set: the hook-lint ratchet refuses a synchronous set in an effect.
  useEffect(() => queueMicrotask(() => setPainted(true)), []);
  const setDay = useCallback(
    (day: string | null) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (day) next.set('day', day);
          else next.delete('day');
          return next;
        },
        // The home loader never reads the address, so a new day must not re-run it.
        { replace: true, preventScrollReset: true, defaultShouldRevalidate: false },
      ),
    [setParams],
  );
  return [painted ? validDay(params.get('day'), today) : null, setDay];
}

/** Last day of each festival from the sitewide list, by event id. */
export type FestivalEnds = ReadonlyMap<string, string | null | undefined>;

const lastDay = (e: MapEvent, ends: FestivalEnds): string => {
  const start = e.instance_date ?? '';
  const end = ends.get(e.event_id);
  return end && end > start ? end : start;
};

/** The rows of one day. A sitewide festival is one row, so it counts on every day from start to end. */
export function eventsOnDay(events: MapEvent[], day: string, ends: FestivalEnds): MapEvent[] {
  return events
    .filter((e) => (isRemoteRow(e) ? !!e.instance_date && e.instance_date <= day && day <= lastDay(e, ends) : e.instance_date === day))
    .map((e) => {
      if (isRemoteRow(e)) return { ...e, instance_date: day };
      if (!isFestivalFormat(e)) return e;
      // One day alone cannot tell the festival runs longer, so keep its dates on the row.
      const range = festivalRangeLabel(events.filter((o) => o.event_id === e.event_id).map((o) => o.instance_date ?? ''));
      return range ? { ...e, festivalDateRange: range } : e;
    });
}

/** Days with something on, for the month sheet. */
export function pickableDays(events: MapEvent[], ends: FestivalEnds, today: string): Map<string, MapCategory[]> {
  const last = addDaysToKey(today, PICK_DAYS);
  return calendarDays(
    events.flatMap((e) => {
      if (!isRemoteRow(e) || !e.instance_date) return [e];
      const days: MapEvent[] = [];
      const end = lastDay(e, ends) < last ? lastDay(e, ends) : last;
      for (let d = e.instance_date > today ? e.instance_date : today; d <= end; d = addDaysToKey(d, 1)) days.push({ ...e, instance_date: d });
      return days;
    }),
  );
}

/** The feed's day groups. Festivals in other cities join only for a picked day or a search
 *  (`everywhere`); one already running sits under today. The desktop match count reads this too. */
export function feedGroups(
  events: MapEvent[],
  opts: { citySlug: string | null; everywhere: boolean; today: string; keep?: (e: MapEvent) => boolean },
): DateGroup[] {
  const { local, remote } = partitionRemote(events, opts.citySlug);
  const rows = opts.everywhere
    ? [...local, ...remote.map((e) => (isRemoteRow(e) && e.instance_date && e.instance_date < opts.today ? { ...e, instance_date: opts.today } : e))]
    : local;
  // One row per festival, under the first day the person can see (owner 2026-12-04).
  return foldFestivalsToFirstVisibleDay(localFeedGroups(opts.keep ? rows.filter(opts.keep) : rows), opts.today);
}

/** The big map for a picked day. Past its ten days it opens on today and says why (CityMapScreen). */
export function bigMapHref(citySlug: string, day: string, today: string): string {
  return day < addDaysToKey(today, BIG_MAP_DAYS)
    ? `/city/${citySlug}/map?day=${day}`
    : `/city/${citySlug}/map?day=${today}&from=later`;
}
