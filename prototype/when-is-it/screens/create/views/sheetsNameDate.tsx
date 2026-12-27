// MOCKUP COPY of src/modules/organiser/p3/new/sheetsNameDate.tsx. The only change: the When answers are the three agreed
// ones (Every week / Every month / I pick the dates) instead of four (One event / Every week / Every month / Pick dates).
// Silent decision 10: a single night is "I pick the dates" with one date. Imports point at the real files.
import { useState } from 'react';
import { hasNotedFormat, heldFormat } from '@/modules/organiser/p3/new/useCreateSave';
import { COPY, changeKind, kindInfo, withFirstDate, type CreateDraft, type CreateKind } from '@/modules/organiser/p3/new/model';

/** The When answers (three, agreed 2026-12-26), and the draft kind each one writes. */
const REPEATS: { label: string; kind: CreateKind }[] = [
  { label: 'Every week', kind: 'weekly' },
  { label: 'Every month', kind: 'monthly' },
  { label: 'I pick the dates', kind: 'other_dates' },
];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const weekdayName = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]; };
/** Why a choice is off once a repeating event has been saved. */
const COPY_LOCKED = 'A saved repeating event cannot go back to one date. Start a new event for that.';
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export interface SheetProps { draft: CreateDraft; commit: (change: (d: CreateDraft) => CreateDraft) => void; close: () => void; today: string }

/** When: the chips pick the draft kind (and so its repeat rule); the date input is the first date. */
export function DateSheet({ draft, commit, close, today }: SheetProps) {
  const [kind, setKind] = useState<CreateKind>(draft.kind);
  const [date, setDate] = useState(draft.firstDate);
  const shape = (k: CreateKind) => kindInfo(k)?.when;
  // A kind with the same "when" shape as the chip keeps its own kind.
  const active = (c: { kind: CreateKind }) => shape(kind) === shape(c.kind) && (shape(kind) !== 'repeat' || kind === c.kind);
  const past = date !== '' && date < today;
  const dirty = kind !== draft.kind || date !== draft.firstDate;
  // Kept from the live sheet: a row the server already holds as repeating cannot be turned into one date.
  const locked = (c: { kind: CreateKind }) => (draft.created === true || hasNotedFormat(draft.seriesId)) && heldFormat(draft) === 'recurring' && shape(c.kind) === 'date';
  const pick = (c: { kind: CreateKind }) => { if (!locked(c) && !active(c)) setKind(c.kind); };
  const done = () => {
    if (!dirty) { close(); return; }
    if (past) return;
    if (kind !== draft.kind && locked({ kind })) { setKind(draft.kind); return; }
    commit((d) => withFirstDate(changeKind(d, kind), date));
    close();
  };
  return (
    <>
      <header className="nns-head"><b>When</b><button type="button" className="nns-link" onClick={close} data-testid="nns-close">Close</button></header>
      <div className="nns-chips">
        {REPEATS.map((c) => <button key={c.label} type="button" className="nns-chip" aria-pressed={active(c)} disabled={locked(c)} onClick={() => pick(c)}>{c.label}</button>)}
      </div>
      {REPEATS.some(locked) && <p className="nns-why" data-testid="nns-locked">{COPY_LOCKED}</p>}
      <label>{shape(kind) === 'repeat' || shape(kind) === 'dates' ? 'First date' : 'Date'}
        <input className="nns-input nns-date" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} data-testid="nns-date" />
      </label>
      {past && <p className="nns-bad" data-testid="nns-past">{COPY.pastFirst}</p>}
      <button type="button" className="nns-main" onClick={done} disabled={past} data-testid="nns-done">Done</button>
      {ISO.test(date) && kind === 'weekly' && <p className="nns-why">Carries on every {weekdayName(date)}.</p>}
    </>
  );
}
