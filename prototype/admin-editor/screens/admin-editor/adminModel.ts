// MOCKUP ONLY. Turns the workspace read into the plain values the new parts show (no React here).
import { shortLabel } from '../../shared/dates';

export type PanelTag = 'cancelled' | 'changed' | 'added' | null;
export type PanelRow = { id: string; date: string; label: string; tag: PanelTag; booked: number };

/** S7: "Editing <organiser>'s event"; several: "<first> +N"; none: "Editing an event with no organiser". */
export function adminBarWords(organisers: string[]): string {
  if (organisers.length === 0) return 'Editing an event with no organiser';
  if (organisers.length === 1) return `Editing ${organisers[0]}'s event`;
  return `Editing ${organisers[0]} +${organisers.length - 1}`;
}

/** S3: upcoming dates only, as the organiser sees them; added-by-hand and changed tags kept. */
export function upcomingRows(
  dates: { id: string; occurrence_date: string; lifecycle_status: string; has_override: boolean; added_by_hand?: boolean | null; tickets_sold?: number | null }[],
  today: string,
): PanelRow[] {
  return dates
    .filter((d) => d.occurrence_date >= today)
    .sort((a, b) => (a.occurrence_date < b.occurrence_date ? -1 : 1))
    .map((d) => ({
      id: d.id,
      date: d.occurrence_date,
      label: shortLabel(d.occurrence_date),
      tag: d.lifecycle_status === 'cancelled' ? 'cancelled' : d.has_override ? 'changed' : d.added_by_hand ? 'added' : null,
      booked: d.tickets_sold ?? 0,
    }));
}
