// The join and claim screens that are new: finished, dead ends, the organiser invite and the class levels.
// Same cream sign-up look and parts as the live join screens. Shows only what it is given.
import type { ReactNode } from 'react';
import { Box, Go, Note, Quiet, Shell } from '@/modules/teacher-way-in/views/Journey';

export interface JoinMessageProps {
  title: string;
  line?: ReactNode;
  /** The person's photo, or their first letter when there is none. */
  face?: { name: string; photo?: string; detail?: ReactNode };
  go: { label: string; onClick: () => void; disabled?: boolean };
  quiet?: { label: string; onClick: () => void } | null;
  note?: ReactNode;
  error?: string | null;
  onBack?: () => void;
}

export function JoinMessage(p: JoinMessageProps) {
  return (
    <Shell onBack={p.onBack} title={p.title} line={p.line}>
      {p.face ? (
        <div className="poster-signup-o" style={{ textAlign: 'center', cursor: 'default', padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: p.face.detail ? 12 : 0 }}>
            {p.face.photo
              ? <img src={p.face.photo} alt="" style={{ width: 140, height: 140, borderRadius: 12, objectFit: 'cover' }} />
              : <span aria-hidden="true" style={{ width: 140, height: 140, borderRadius: 12, background: '#e2dacb', display: 'grid', placeItems: 'center', fontSize: 48, fontWeight: 800 }}>{p.face.name[0]}</span>}
          </div>
          {p.face.detail}
        </div>
      ) : null}
      {p.error ? <Note>{p.error}</Note> : null}
      <Go onClick={p.go.onClick} disabled={p.go.disabled}>{p.go.label}</Go>
      {p.quiet ? <Quiet onClick={p.quiet.onClick}>{p.quiet.label}</Quiet> : null}
      {p.note ? <p className="poster-signup-why" style={{ textAlign: 'center', marginTop: 14 }}>{p.note}</p> : null}
    </Shell>
  );
}

const LEVELS = ['Beginner', 'Improver', 'Intermediate', 'Advanced'] as const;

export interface ClassDetailsProps {
  className: string;
  /** Null when the account already has a name. */
  names: { first: string; surname: string; onFirst: (v: string) => void; onSurname: (v: string) => void } | null;
  levels: readonly string[];
  onLevel: (v: string) => void;
  busy: boolean;
  error: string | null;
  onSave: () => void;
  onBack: () => void;
}

export function ClassDetails(p: ClassDetailsProps) {
  const noName = p.names !== null && !p.names.first.trim();
  return (
    <Shell onBack={p.onBack} title="What levels do you teach?" line={<>Last step. {p.className}</>}>
      {p.names ? (
        <>
          <Box label="First name" value={p.names.first} onChange={p.names.onFirst} autoComplete="given-name" />
          <Box label="Surname" value={p.names.surname} onChange={p.names.onSurname} autoComplete="family-name" />
        </>
      ) : null}
      <div role="group" aria-label="Levels you teach">
        {LEVELS.map((l) => (
          <button key={l} type="button" role="checkbox" aria-checked={p.levels.includes(l)} className="poster-signup-o" onClick={() => p.onLevel(l)} style={{ display: 'block', width: '100%', textAlign: 'left', minHeight: 52 }}>{l}</button>
        ))}
      </div>
      {p.error ? <Note>{p.error}</Note> : null}
      <Go onClick={p.onSave} disabled={p.busy || noName || p.levels.length === 0}>Save and show me on the class</Go>
      {noName ? <p className="poster-signup-why">Type your first name to continue.</p> : p.levels.length === 0 ? <p className="poster-signup-why">Tick a level to continue.</p> : null}
    </Shell>
  );
}
