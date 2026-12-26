/**
 * tonightRows -- which feed rows the Tonight page shows, and when each night
 * starts and ends. Pure (no React, no Supabase).
 *
 * The feed gives a festival the WHOLE run on every one of its days, so a
 * festival day is timed from that day's class and party times. Every other row
 * is timed from its own occurrence stamps. Both are wall clocks in the event's
 * city, converted with city_timezone (London when missing).
 */
import { isFestivalByFormat } from '@/lib/eventFormat';
import { addDaysToKey } from '@/lib/londonDate';
import { asWallClockOrNull, wallClockToInstant, type WallClock } from '@/lib/time/wallClock';

export type NightRow = {
  id: string;
  occurrenceId: string | null;
  instanceDate: string | null;
  cityTimezone: string | null;
  citySlug: string | null;
  format: string | null;
  type: string;
  occurrenceStartsAt: WallClock | null;
  occurrenceEndsAt: WallClock | null;
  classStart: string | null;
  classEnd: string | null;
  partyStart: string | null;
  partyEnd: string | null;
  isCancelled: boolean;
};

export type NightWindow = { start: Date | null; end: Date | null };

/** React key and distance key: after midnight one event can be listed twice. */
export const nightKey = (row: Pick<NightRow, 'id' | 'occurrenceId' | 'instanceDate'>): string =>
  `${row.occurrenceId ?? row.id}:${row.instanceDate ?? ''}`;

const HHMM = /^\d{2}:\d{2}/;

export function nightWindow(row: NightRow): NightWindow {
  const tz = row.cityTimezone ?? undefined;
  const at = (wc: WallClock | null) => wallClockToInstant(wc, tz);
  if (!isFestivalByFormat(row)) {
    return { start: at(row.occurrenceStartsAt), end: at(row.occurrenceEndsAt) };
  }
  const day = row.instanceDate;
  if (!day) return { start: null, end: null };
  const on = (key: string, hhmm: string) =>
    at(asWallClockOrNull(`${key}T${hhmm.slice(0, 5)}:00`));
  const starts: Date[] = [];
  const ends: Date[] = [];
  for (const [from, to] of [
    [row.classStart, row.classEnd],
    [row.partyStart, row.partyEnd],
  ]) {
    const hasStart = !!from && HHMM.test(from);
    const start = hasStart ? on(day, from) : null;
    if (start) starts.push(start);
    if (!to || !HHMM.test(to)) continue;
    // An end earlier than ITS OWN start is on the next day (as home-map endMinutes).
    const wraps = hasStart && to.slice(0, 5) < from.slice(0, 5);
    const end = on(wraps ? addDaysToKey(day, 1) : day, to);
    if (end) ends.push(end);
  }
  const pick = (all: Date[], f: (...n: number[]) => number) =>
    all.length ? new Date(f(...all.map((d) => d.getTime()))) : null;
  return { start: pick(starts, Math.min), end: pick(ends, Math.max) };
}

const isFinished = (row: NightRow, now: Date): boolean => {
  const { end } = nightWindow(row);
  return end != null && now.getTime() >= end.getTime();
};

/**
 * The page's list: no festivals from another city, and from an earlier day only
 * what is still running and not cancelled.
 */
export function tonightList<T extends NightRow>(
  rows: T[],
  { todayKey, citySlug, now }: { todayKey: string; citySlug: string; now: Date },
): T[] {
  return rows.filter((row) => {
    if (isFestivalByFormat(row) && row.citySlug != null && row.citySlug !== citySlug) return false;
    if (!row.instanceDate || row.instanceDate >= todayKey) return true;
    const { end } = nightWindow(row);
    return !row.isCancelled && end != null && now.getTime() < end.getTime();
  });
}

/** Rows a dancer can still go to: what "Nearest tonight" may name. */
export const stillOn = <T extends NightRow>(rows: T[], now: Date): T[] =>
  rows.filter((row) => !row.isCancelled && !isFinished(row, now));
