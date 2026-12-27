// MOCKUP COPY of src/modules/organiser/p3/new/sheetsNameDate.tsx. The only changed part is DateSheet (the When sheet):
// the answers are the three agreed ones (Every week / Every month / I pick the dates) instead of four, a single night is
// "I pick the dates" with one date (silent decision 10), "I pick the dates" lists several dates with Add a date and Remove,
// and a failed save keeps every choice on screen with Try again. NameSheet is the real one, unchanged.
// Imports point at the real files.
import { useState } from 'react';
import { hasNotedFormat, heldFormat } from '@/modules/organiser/p3/new/useCreateSave';
import { COPY, NAME_MAX, addChosenDate, changeKind, kindInfo, withFirstDate, type CreateDraft, type CreateKind } from '@/modules/organiser/p3/new/model';
import { fullDate } from '@/modules/organiser/shared/dateWords';

/** The When answers (three, agreed 2026-12-26), and the draft kind each one writes. */
const REPEATS: { label: string; kind: CreateKind }[] = [
  { label: 'Every week', kind: 'weekly' },
  { label: 'Every month', kind: 'monthly' },
  { label: 'I pick the dates', kind: 'other_dates' },
];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth'];
const weekdayName = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]; };
/** Why a choice is off once a repeating event has been saved. */
const COPY_LOCKED = 'A saved repeating event cannot go back to one date. Start a new event for that.';
/** NEW COPY: the save failed and the choices are still on screen. */
const COPY_NOT_SAVED = 'Not saved. Your choices are still here.';
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** The chip a draft kind shows as. A single night is "I pick the dates" with one date (silent decision 10). */
const chipOf = (k: CreateKind): CreateKind => (k === 'one_date' ? 'other_dates' : k);

/**
 * Mock only: the next When sheet that opens fails its first Done once (the save-error case). The case sets it before the
 * page mounts; the sheet takes it on mount and clears it, so a reopen saves.
 */
export const whenSaveTest = { failNext: false };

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

/** When: the chips pick the draft kind (and so its repeat rule); the date inputs are the first date and any other dates. */
export function DateSheet({ draft, commit, close, today }: SheetProps) {
  const [kind, setKind] = useState<CreateKind>(draft.kind);
  const [date, setDate] = useState(draft.firstDate);
  const [extra, setExtra] = useState<string[]>(draft.extraDates);
  const [addDate, setAddDate] = useState('');
  const [saveError, setSaveError] = useState(false);
  const [failThis] = useState(() => { const f = whenSaveTest.failNext; whenSaveTest.failNext = false; return f; });
  const [failedOnce, setFailedOnce] = useState(false);
  const shape = (k: CreateKind) => kindInfo(k)?.when;
  const cur = chipOf(kind);
  const active = (c: { kind: CreateKind }) => cur === c.kind;
  // A date typed into "Add a date" counts on Done even if Add was not tapped.
  const picks = [...new Set((cur === 'other_dates' ? [date, ...extra, addDate] : [date]).filter((x) => ISO.test(x)))].sort();
  const past = picks.some((x) => x < today);
  const dirty = kind !== draft.kind || date !== draft.firstDate || extra.join() !== draft.extraDates.join() || (cur === 'other_dates' && ISO.test(addDate));
  // Kept from the live sheet: a row the server already holds as repeating cannot be turned into one date.
  const locked = (c: { kind: CreateKind }) => (draft.created === true || hasNotedFormat(draft.seriesId)) && heldFormat(draft) === 'recurring' && shape(c.kind) === 'date';
  const pick = (c: { kind: CreateKind }) => { if (!locked(c) && !active(c)) setKind(c.kind); };
  const addOne = () => {
    if (!ISO.test(addDate) || addDate === date || extra.includes(addDate)) return;
    setExtra([...extra, addDate].sort());
    setAddDate('');
  };
  const write = () => {
    const target = chipOf(kind);
    // One picked night is a single night (one_date), as "One date" is today (silent decision 10).
    const one = target === 'other_dates' && picks.length === 1;
    commit((d) => {
      const k = changeKind(d, one ? 'one_date' : target);
      if (target !== 'other_dates') return withFirstDate(k, date);
      // Every picked date, soonest first: the first is the draft's first date, the rest its other dates.
      let x: CreateDraft = { ...k, firstDate: '', extraDates: [] };
      for (const p of picks) x = addChosenDate(x, p);
      return x;
    });
    close();
  };
  const done = () => {
    if (!dirty) { close(); return; }
    if (past || picks.length === 0) return;
    if (kind !== draft.kind && locked({ kind })) { setKind(draft.kind); return; }
    if (failThis && !failedOnce) { setFailedOnce(true); setSaveError(true); return; }
    write();
  };
  const retry = () => { setSaveError(false); write(); };
  return (
    <>
      <header className="nns-head"><b>When</b><button type="button" className="nns-link" onClick={close} data-testid="nns-close">Close</button></header>
      <div className="nns-chips">
        {REPEATS.map((c) => <button key={c.label} type="button" className="nns-chip" aria-pressed={active(c)} disabled={locked(c)} onClick={() => pick(c)}>{c.label}</button>)}
      </div>
      {REPEATS.some(locked) && <p className="nns-why" data-testid="nns-locked">{COPY_LOCKED}</p>}
      {/* NEW COPY: "First date" is the app's own label for a repeating or picked-dates sheet; it is not on the approved page. */}
      <label>First date
        <input className="nns-input nns-date" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} data-testid="nns-date" />
      </label>
      {cur === 'other_dates' && extra.map((x) => (
        <div key={x} data-testid="nns-extra-date" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{fullDate(x, today)}</span>
          <button type="button" className="nns-link" onClick={() => setExtra(extra.filter((y) => y !== x))}>Remove</button>
        </div>
      ))}
      {cur === 'other_dates' && (
        <>
          <label>Add a date
            <input className="nns-input nns-date" type="date" min={today} value={addDate} onChange={(e) => setAddDate(e.target.value)} data-testid="nns-add-date" />
          </label>
          <button type="button" className="nns-chip" disabled={!ISO.test(addDate)} onClick={addOne} data-testid="nns-add-go">Add</button>
        </>
      )}
      {past && <p className="nns-bad" data-testid="nns-past">{COPY.pastFirst}</p>}
      {saveError ? (
        <>
          <p className="nns-bad" data-testid="nns-save-error">{COPY_NOT_SAVED}</p>
          <button type="button" className="nns-main" onClick={retry} data-testid="nns-retry">Try again</button>
        </>
      ) : (
        <button type="button" className="nns-main" onClick={done} disabled={past || picks.length === 0} data-testid="nns-done">Done</button>
      )}
      {picks.length === 0 && <p className="nns-why">Pick a date</p> /* NEW COPY: owner pick needed */}
      {ISO.test(date) && kind === 'weekly' && <p className="nns-why">Carries on every {weekdayName(date)}.</p>}
      {/* NEW COPY: say which week of the month repeats, e.g. "Repeats on the third Saturday of every month." */}
      {ISO.test(date) && kind === 'monthly' && <p className="nns-why">Repeats on the {ORDINALS[Math.ceil(Number(date.slice(8, 10)) / 7) - 1]} {weekdayName(date)} of every month.</p>}
    </>
  );
}
