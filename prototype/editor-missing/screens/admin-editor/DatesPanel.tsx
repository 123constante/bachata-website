// MOCKUP ONLY, and the NEW part that moves into src unchanged once built. Presentational: rows, selection and the
// tap handler come in as props. "Whole event" is always first, "All dates" last. Upcoming dates only (S3); a column
// on a computer, a strip of chips on a phone.
import type { PanelRow } from './adminModel';

const TAG_WORD: Record<NonNullable<PanelRow['tag']>, string> = { cancelled: 'Off', changed: 'Changed', added: 'Added' };

export function DatesPanel({ rows, selectedId, onPick, onAll }: { rows: PanelRow[]; selectedId: string | null; onPick: (id: string | null) => void; onAll: () => void }) {
  return (
    <aside className="ap-panel" aria-label="Dates" data-testid="ap-dates-panel">
      <p className="ap-panel-title">Dates</p>
      <button type="button" className={`ap-panel-row ap-panel-whole${selectedId === null ? ' ap-panel-row-on' : ''}`} aria-pressed={selectedId === null} onClick={() => onPick(null)} data-testid="ap-panel-whole">Whole event</button>
      {rows.length === 0 ? (
        <p className="ap-panel-empty" data-testid="ap-panel-empty">No date announced yet</p>
      ) : (
        <ul className="ap-panel-list">
          {rows.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                className={`ap-panel-row${selectedId === r.id ? ' ap-panel-row-on' : ''}`}
                aria-pressed={selectedId === r.id}
                onClick={() => onPick(r.id)}
                data-testid="ap-panel-row"
              >
                <span className="ap-panel-date">{r.label}</span>
                {r.tag && <span className={`ap-panel-tag ap-panel-tag-${r.tag}`}>{TAG_WORD[r.tag]}</span>}
                {r.booked > 0 && <span className="ap-panel-booked">{r.booked} booked</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="ap-panel-row ap-panel-all" onClick={onAll} data-testid="ap-panel-all">All dates</button>
    </aside>
  );
}
