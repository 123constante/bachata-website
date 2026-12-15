import { Link } from 'react-router-dom';
import { groupPastByMonth } from './nightsCardModel';

const SERIF = "'Cormorant Garamond', Georgia, serif";
const GOLD = '#E7BE6E';

export interface PastFullListRow {
  key: string;
  href: string;
  name: string;
  /** Wall-clock YYYY-MM-DD (formatWallClockLocal of displayStart); drives the month group. */
  dateKey: string | null;
  weekday: string | null;
  /** Short date, e.g. "6 Dec". */
  dateLabel: string | null;
  venue: string | null;
}

export interface PastFullListProps {
  /** Newest first. */
  rows: PastFullListRow[];
}

/** The full past list: month groups newest first. Each group header carries id `past-YYYY-MM` for the year-chip jump. */
export default function PastFullList({ rows }: PastFullListProps) {
  if (rows.length === 0) return null;
  const groups = groupPastByMonth(rows);
  return (
    <div data-testid="past-full-list" style={{ marginTop: 6 }}>
      {groups.map((g) => (
        <section key={g.monthKey || 'undated'}>
          <div
            id={g.monthKey ? `past-${g.monthKey}` : undefined}
            data-testid="past-month-header"
            className="flex items-center scroll-mt-16"
            style={{ gap: 10, margin: '8px 0 7px', fontFamily: SERIF, fontStyle: 'italic', fontSize: 16, lineHeight: 1, fontWeight: 600, color: '#F4D89A' }}
          >
            <span aria-hidden="true" style={{ flex: 1, height: 1, background: 'linear-gradient(90deg,rgba(231,190,110,0),rgba(231,190,110,0.45))' }} />
            <span>{g.label}</span>
            <span aria-hidden="true" style={{ flex: 1, height: 1, background: 'linear-gradient(270deg,rgba(231,190,110,0),rgba(231,190,110,0.45))' }} />
          </div>
          {g.rows.map((r) => (
            <Link
              key={r.key}
              to={r.href}
              data-testid="past-full-row"
              className="flex items-center no-underline"
              style={{ gap: 10, minHeight: 50, padding: '6px 2px', borderBottom: '1px solid rgba(246,241,234,0.08)', color: '#F6F1EA' }}
            >
              <span className="block flex-shrink-0" style={{ width: 92, fontSize: 11, lineHeight: 1.3, fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', color: GOLD }}>
                {r.weekday}
                <b className="block" style={{ fontFamily: SERIF, fontSize: 17, lineHeight: 1.1, fontWeight: 700, letterSpacing: 0, textTransform: 'none', color: '#F6F1EA' }}>{r.dateLabel ?? 'TBA'}</b>
              </span>
              <span dir="auto" className="block" style={{ flex: 1, minWidth: 0, fontFamily: SERIF, fontSize: 15.5, lineHeight: 1.15, fontWeight: 700, overflowWrap: 'anywhere' }}>
                {r.name}
                {r.venue && <span dir="auto" className="block" style={{ fontFamily: 'system-ui, sans-serif', fontSize: 12, lineHeight: 1.3, fontWeight: 400, marginTop: 1, color: 'rgba(246,241,234,0.72)' }}>{r.venue}</span>}
              </span>
              <em aria-hidden="true" style={{ fontStyle: 'normal', color: GOLD, fontSize: 18 }}>&rsaquo;</em>
            </Link>
          ))}
        </section>
      ))}
    </div>
  );
}
