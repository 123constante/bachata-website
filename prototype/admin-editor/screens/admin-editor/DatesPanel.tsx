// MOCKUP ONLY, and the NEW part that moves into src unchanged once built. Presentational: rows, selection and the
// tap handler come in as props. Upcoming dates only (S3); scrolls inside its own column (the 53-date case).
import type { PanelRow } from './adminModel';

const TAG_WORD: Record<NonNullable<PanelRow['tag']>, string> = { cancelled: 'Off', changed: 'Changed', added: 'Added' };

export function DatesPanel({ rows, selectedId, onPick }: { rows: PanelRow[]; selectedId: string | null; onPick: (id: string) => void }) {
  return (
    <aside className="ap-panel" aria-label="Dates" data-testid="ap-dates-panel">
      <p className="ap-panel-title">Dates</p>
      {rows.length === 0 ? (
        <p className="ap-panel-empty" data-testid="ap-panel-empty">No upcoming dates</p>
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
    </aside>
  );
}
