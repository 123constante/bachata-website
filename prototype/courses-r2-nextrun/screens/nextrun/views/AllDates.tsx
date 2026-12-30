// Copy of the live All dates screen. Changed: a course's foot button is "Teach this course again" (or says why not). Only shows.
import { WeekShell } from '@/modules/organiser/p3/v2/WeekShell';
import { L } from '@/modules/organiser/p3/model';
import { tagClass, type AllDatesView, type DateFilter } from '@/modules/organiser/p3/data/dates';

/** A button, a line saying why it is off, or nothing (somebody who helps with the page). */
export interface Foot { button?: boolean; off?: boolean; why?: string }

export function AllDates({ name, view, filter, empty, foot, onFilter, onNext, onBack }: { name: string; view: AllDatesView; filter: DateFilter; empty: string; foot: Foot; onFilter: (f: DateFilter) => void; onNext: () => void; onBack: () => void }) {
  return (
    <main className="p3-main">
      <WeekShell back={name} onBack={onBack} title={L.allDates} small={name} data-testid="p3-all-dates-screen">
        <div className="nb-chips" role="group" aria-label={L.allDates}>
          {L.dateFilters.map(([k, label]) => (
            <button key={k} type="button" className="nb-chip" aria-pressed={filter === k} onClick={() => onFilter(k)}>
              {label} <span className="p3-num">{view.counts[k]}{view.atLeast.includes(k) ? '+' : ''}</span>
            </button>
          ))}
        </div>
        {view.rows.length ? (
          <div className="nb-chips" data-testid="p3-date-list">
            {view.rows.map((e) => (
              <button key={e.id ?? `break-${e.date}`} type="button" className="nb-chip" data-state={e.facts.state}>
                <span className={e.facts.state !== 'scheduled' ? 'p3-struck' : ''}>{e.label}</span>
                {e.tags.map((t) => <span key={t} className={tagClass(t)}>{t}</span>)}
              </button>
            ))}
          </div>
        ) : <p className="nb-why">{empty}</p>}
        <div className="p3-tray">
          {foot.button && <button type="button" className="p3-btn" disabled={foot.off} onClick={onNext} data-testid="next-entry">Teach this course again</button>}
          {foot.button && !foot.off && <p className="p3-note">New dates and price. Same page, same link.</p>}
          {foot.why && <p className="p3-note">{foot.why}</p>}
        </div>
      </WeekShell>
    </main>
  );
}
