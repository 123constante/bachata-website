// One festival day: sections, sessions in time order, and the REAL session sheet. This file only shows things.
import { SessionSheetV2 } from '@/modules/organiser/p3/v2/SessionSheetV2';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import { StateCard } from '@/modules/organiser/p3/screens/parts';
import { levelWord } from '../../events/programmeSeriesModel';
import { dayWord, startOrder, type Day, type FestSession } from './festivalModel';
import './festival.css';

const SECTIONS = ['Classes', 'Masterclasses', 'Showcase', 'Competition', 'Party'];

export function FestivalDay({ day, index, readOnly, stale, open, confirmDrop, onBack, onOpen, onDone, onRemove, onReload, onAskDrop, onDrop, typed, busy, failed, dropFailed, onRetry, onForget }: {
  day: Day; index: number; readOnly: boolean; stale: boolean; open: number | 'new' | null; confirmDrop: boolean;
  onBack: () => void; onOpen: (i: number | 'new' | null) => void; onDone: (s: FestSession) => void; onRemove: (s: FestSession) => void;
  onReload: () => void; onAskDrop: (yes: boolean) => void; onDrop: () => void;
  /** The session as typed when its save was refused: the sheet opens with it. */ typed: FestSession | null;
  busy: boolean; failed: string | null; dropFailed?: string; onRetry: () => void; onForget: () => void;
}) {
  const held = busy || stale || !!failed;
  const shown = day.sessions.filter((s) => !s.removed);
  const row = typeof open === 'number' ? day.sessions[open] ?? null : null;
  const shownRow = typed ?? row;
  return (
    <div className="p3-screen fe-stack">
      <button type="button" className="p3-link fe-back" onClick={onBack}>&larr; The festival</button>
      <h2 className="p3-name">Day {index + 1} &middot; {dayWord(day.date)}</h2>
      {stale && (
        <div className="p3-card fe-stack" role="alert">
          <p className="p3-row-t">Not saved. Someone else changed this programme.</p>
          <p className="p3-row-s">What you typed is kept. Load their changes, then save again.</p>
          <button type="button" className="as-go" disabled={busy} onClick={onReload}>Load their changes</button>
        </div>
      )}
      {busy && !confirmDrop && <p className="p3-note" role="status">Saving&hellip;</p>}
      {failed && !stale && (
        <div className="p3-card fe-stack" role="alert">
          <p className="p3-row-t">{failed}</p>
          <p className="p3-row-s">What you typed is kept.</p>
          <button type="button" className="as-go" disabled={busy} onClick={onRetry}>Try again</button>
          <button type="button" className="p3-link fe-back" disabled={busy} onClick={onForget}>Leave it out</button>
        </div>
      )}
      {!shown.length && <StateCard title="Nothing on this day yet" testId="fe-day-empty"><p>Add the first class, masterclass or party.</p></StateCard>}
      {SECTIONS.map((name) => {
        const rows = shown.filter((s) => s.section === name).sort((a, b) => startOrder(a.start).localeCompare(startOrder(b.start)));
        return rows.length ? (
          <section key={name} className="p3-card p3-tight">
            <strong className="p3-day">{name}</strong>
            <ul className="p3-list p3-flush">
              {rows.map((s) => (
                <li key={s.key} className="p3-row p3-row-btn">
                  <button type="button" className="p3-date-btn" disabled={readOnly || held} onClick={() => onOpen(day.sessions.indexOf(s))}>
                    <span className="p3-time">{s.start}</span>
                    <div className="p3-grow">
                      <div className="p3-row-t">{s.title}</div>
                      <div className="p3-row-s">{[...s.levels.map(levelWord), s.end && `until ${s.end}`].filter(Boolean).join(' \u00B7 ')}</div>
                      <div className="p3-row-s">{s.people?.map((p) => p.name).join(', ')}</div>
                    </div>
                    {!readOnly && <span aria-hidden="true">&rsaquo;</span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null;
      })}
      {!readOnly && (
        <>
          <button type="button" className="as-go" disabled={held} onClick={() => onOpen('new')}>Add a session</button>
          <button type="button" className="p3-link p3-danger-t" disabled={held || day.offset === 0} onClick={() => onAskDrop(true)}>Remove this day</button>
          {day.offset === 0 && <p className="p3-note">The first day cannot be removed. Every other date counts from it.</p>}
        </>
      )}
      {open !== null && (
        <div className="ev2">
          <SessionSheetV2 row={shownRow} count={shown.length} ctx="usual" dayLabel={dayWord(day.date)} endOptional
            onDone={(r) => onDone({ ...r, section: r.type === 'party' ? 'Party' : r.type === 'masterclass' ? 'Masterclasses' : 'Classes' })}
            onRemove={(r) => onRemove({ ...r, section: shownRow?.section ?? 'Classes' })} onClose={() => onOpen(null)} />
        </div>
      )}
      <V2Sheet open={confirmDrop} title="Remove this day" onClose={() => onAskDrop(false)}>
        <div className="p3-theme fe-stack">
          <p className="as-ask">{shown.length ? `${shown.length} ${shown.length === 1 ? 'session goes' : 'sessions go'} with it. The festival gets one day shorter.` : 'The festival gets one day shorter.'}</p>
          <button type="button" className="as-go" disabled={busy} onClick={onDrop}>Remove {dayWord(day.date)}</button>
          {dropFailed && <p className="p3-note p3-danger-t" role="alert">{dropFailed}</p>}
          <button type="button" className="p3-btn p3-btn-line" onClick={() => onAskDrop(false)}>Keep it</button>
        </div>
      </V2Sheet>
    </div>
  );
}
