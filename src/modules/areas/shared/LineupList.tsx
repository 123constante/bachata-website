import type { LineupAppearance } from './areaApi';

export interface LineupSeries {
  seriesId: string;
  eventName: string;
  slug: string | null;
  /** The series' first row in server order: its soonest date. */
  next: LineupAppearance;
  moreDates: number;
}

/** One entry per series, in the order the server first names it (D32); never re-sorted. */
export function groupLineup(rows: LineupAppearance[]): LineupSeries[] {
  const bySeries = new Map<string, { g: LineupSeries; dates: Set<string> }>();
  for (const r of rows) {
    const s = bySeries.get(r.seriesId);
    if (s) s.dates.add(r.date);
    else bySeries.set(r.seriesId, { g: { seriesId: r.seriesId, eventName: r.eventName, slug: r.slug, next: r, moreDates: 0 }, dates: new Set([r.date]) });
  }
  // Two sessions on one date are one date.
  return [...bySeries.values()].map(({ g, dates }) => ({ ...g, moreDates: dates.size - 1 }));
}
