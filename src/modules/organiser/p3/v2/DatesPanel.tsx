// The event's dates beside the editor: a column on a computer, a strip of chips on a phone. "Whole event" first, "All dates" last.
import type { WorkspaceDate } from '../../shared/seriesModel';
import { bookedOf, shortLabel } from './whenModel';
import './datesSheet.css';

const TAG_WORD = { cancelled: 'Off', changed: 'Changed', added: 'Extra' } as const;
const tagOf = (d: WorkspaceDate): keyof typeof TAG_WORD | null =>
  (d.lifecycle_status === 'cancelled' ? 'cancelled' : d.has_override ? 'changed' : d.added_by_hand === true ? 'added' : null);

export function DatesPanel({ dates, today, loading, selectedId, onPick, onAll }: {
  dates: readonly WorkspaceDate[]; today: string;
  /** Not every coming date is here yet. */
  loading?: boolean;
  /** null = the whole event. */
  selectedId: string | null;
  onPick: (id: string | null) => void; onAll: () => void;
}) {
  const rows = dates.filter((d) => d.occurrence_date >= today).sort((a, b) => a.occurrence_date.localeCompare(b.occurrence_date));
  const row = (on: boolean) => `dp-row${on ? ' dp-row-on' : ''}`;
  return (
    <aside className="dp-panel" aria-label="Dates" data-testid="dates-panel">
      <p className="dp-title">Dates</p>
      <button type="button" className={row(selectedId === null)} aria-pressed={selectedId === null} onClick={() => onPick(null)} data-testid="panel-whole">Whole event</button>
      {loading ? <p className="dp-wait" role="status" data-testid="panel-loading">Loading the dates&hellip;</p>
        : rows.length === 0 ? <p className="dp-wait" data-testid="panel-empty">No date announced yet</p> : (
          <ul className="dp-list">
            {rows.map((d) => {
              const tag = tagOf(d);
              const booked = bookedOf(d);
              return (
                <li key={d.id}>
                  <button type="button" className={row(selectedId === d.id)} aria-pressed={selectedId === d.id} onClick={() => onPick(d.id)} data-testid="panel-row">
                    <span className="dp-date">{shortLabel(d.occurrence_date)}</span>
                    {tag && <span className={`dp-tag dp-tag-${tag}`}>{TAG_WORD[tag]}</span>}
                    {booked > 0 && <span className="dp-booked">{booked} booked</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      <button type="button" className={row(false)} disabled={loading} onClick={onAll} data-testid="panel-all">All dates</button>
    </aside>
  );
}
