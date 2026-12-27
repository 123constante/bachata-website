import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { NightTimeline, type TimelineMark } from '../new/SheetSession';
import type { SessForm } from '../data/sessions';
import { FactRow } from './OneOffBody';
import './nightBody.css';

export type EveryChip = { id: string; label: string; onOpen: () => void };
export type EveryRow = { id: string; label: string; value: ReactNode; onOpen: () => void };

/**
 * The "Every <day>" tab drawn like the new night page (flag organiserMatchEventPage): the usual programme as a timeline,
 * an add button, the five chips, then the four rows. It only draws; EveryBody owns every save and sheet.
 */
export function EveryShell({ note, sessions, person, mark, onOpenSession, onAdd, problem, editing, chips, box, rows, children }: {
  sessions: readonly SessForm[]; mark?: (index: number) => TimelineMark; person: (p: { profileId: string; name: string; role: string }, s: SessForm) => ReactNode;
  onOpenSession: (index: number) => void; onAdd: () => void; problem: string | null; editing: boolean;
  chips: EveryChip[]; rows: EveryRow[]; children?: ReactNode;
  /** A course: its drawn Price box, above the rows. */ box?: ReactNode;
  /** Drawn first: the saved banner after a session save. */ note?: ReactNode;
}) {
  return (
    <div className="nb-root" data-testid="every-shell">
      {note}
      <NightTimeline sessions={sessions} onOpen={onOpenSession} person={person} mark={mark} />
      <button type="button" className="nb-add" data-testid="nb-add" onClick={onAdd}>+ Add a class or party</button>
      {problem && !editing && <p className="nb-why" role="alert" data-testid="nb-problem">{problem}</p>}
      {problem && editing && createPortal(<p className="nb-fail" role="alert" data-testid="nb-fail">{problem}</p>, document.body)}
      <div className="nb-chips" data-testid="nb-chips">
        {chips.map((c) => <button key={c.id} type="button" className="nb-chip" data-testid={`nb-chip-${c.id}`} onClick={c.onOpen}>{c.label}</button>)}
      </div>
      {box && <div style={{ marginTop: 12 }}>{box}</div>}
      <div className="nb-facts" data-testid="nb-facts">
        {rows.map((r) => <FactRow key={r.id} id={r.id} label={r.label} value={r.value} onOpen={r.onOpen} />)}
      </div>
      {children}
    </div>
  );
}
