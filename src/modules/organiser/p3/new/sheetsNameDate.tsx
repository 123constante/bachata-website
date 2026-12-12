import { useState } from 'react';
import { COPY, NAME_MAX, blankCreate, kindInfo, withFirstDate, type CreateDraft, type CreateKind } from './model';

/** The When chips, in the mockup's order, and the draft kind each one writes. */
const REPEATS: { label: string; kind: CreateKind }[] = [
  { label: 'One event', kind: 'one_date' }, { label: 'Every week', kind: 'weekly' },
  { label: 'Every month', kind: 'monthly' }, { label: 'Pick dates', kind: 'other_dates' },
];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const weekdayName = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]; };
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export interface SheetProps { draft: CreateDraft; commit: (change: (d: CreateDraft) => CreateDraft) => void; close: () => void; today: string }

/** Name: edits a local copy. Done writes it to the draft; unchanged Done only closes. */
export function NameSheet({ draft, commit, close }: SheetProps) {
  const [v, setV] = useState(draft.name);
  const done = () => { if (v !== draft.name) commit((d) => ({ ...d, name: v })); close(); };
  return (
    <>
      <header className="nns-head"><b>Name</b><button type="button" className="nns-link" onClick={close} data-testid="nns-close">Close</button></header>
      <input className="nns-input" aria-label="What is your event called?" placeholder="Name your event" maxLength={NAME_MAX} value={v} onChange={(e) => setV(e.target.value)} autoFocus data-testid="nns-name" />
      {draft.kind === 'weekly' && ISO.test(draft.firstDate) && <p className="nns-why">The name is the same for every {weekdayName(draft.firstDate)}.</p>}
      <button type="button" className="nns-main" onClick={done} data-testid="nns-done">Done</button>
    </>
  );
}

/** When: the chips pick the draft kind (and so its repeat rule); the date input is the first date. */
export function DateSheet({ draft, commit, close, today }: SheetProps) {
  const [kind, setKind] = useState<CreateKind>(draft.kind);
  const [date, setDate] = useState(draft.firstDate);
  const shape = (k: CreateKind) => kindInfo(k)?.when;
  // A kind with the same "when" shape as the chip (one date, workshop, class and party) keeps its own kind.
  const active = (c: { kind: CreateKind }) => shape(kind) === shape(c.kind) && (shape(kind) !== 'repeat' || kind === c.kind);
  const past = date !== '' && date < today;
  const dirty = kind !== draft.kind || date !== draft.firstDate;
  const pick = (c: { kind: CreateKind }) => { if (!active(c)) setKind(c.kind); };
  const done = () => {
    if (!dirty) { close(); return; }
    if (past) return;
    commit((d) => {
      // Sessions still the old type's untouched blank ones become the new type's blank ones; sessions the person changed stay.
      const blank = blankCreate(kind, d.seriesId);
      const oldBlank = JSON.stringify(blankCreate(d.kind, d.seriesId).sessions);
      const sessions = JSON.stringify(d.sessions) === oldBlank ? blank.sessions : d.sessions;
      const base: CreateDraft = kind === d.kind ? d : { ...d, kind, repeat: blank.repeat, sessions, extraDates: shape(kind) === 'dates' ? d.extraDates : [] };
      return withFirstDate(base, date);
    });
    close();
  };
  return (
    <>
      <header className="nns-head"><b>When</b><button type="button" className="nns-link" onClick={close} data-testid="nns-close">Close</button></header>
      <div className="nns-chips">
        {REPEATS.map((c) => <button key={c.label} type="button" className="nns-chip" aria-pressed={active(c)} onClick={() => pick(c)}>{c.label}</button>)}
      </div>
      <label>{shape(kind) === 'repeat' || shape(kind) === 'dates' ? 'First date' : 'Date'}
        <input className="nns-input nns-date" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} data-testid="nns-date" />
      </label>
      {past && <p className="nns-bad" data-testid="nns-past">{COPY.pastFirst}</p>}
      <button type="button" className="nns-main" onClick={done} disabled={past} data-testid="nns-done">Done</button>
    </>
  );
}
