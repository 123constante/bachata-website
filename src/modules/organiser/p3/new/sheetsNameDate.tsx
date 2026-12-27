import { useEffect, useRef, useState } from 'react';
import { heldFormat, hasNotedFormat } from './useCreateSave';
import { COPY, DATES_MAX, NAME_MAX, addChosenDate, changeKind, chosenDates, kindInfo, repeatLine, withFirstDate, type CreateDraft, type CreateKind } from './model';
import { fullDate } from '../../shared/dateWords';
import { keepWhen, keptWhen } from './whenKept';

/** The When answers (three, agreed 2026-12-26), and the draft kind each one writes. */
const REPEATS: { label: string; kind: CreateKind }[] = [
  { label: 'Every week', kind: 'weekly' },
  { label: 'Every month', kind: 'monthly' },
  { label: 'I pick the dates', kind: 'other_dates' },
];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** By the week the rule stores: 1st to 4th, and -1 (a fifth week is saved as the last one). */
const ORDINALS: Record<number, string> = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', [-1]: 'last' };
const weekdayOf = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
const weekdayName = (iso: string) => DAYS[weekdayOf(iso)];
/** The save failed and the choices are still on screen. */
const COPY_NOT_SAVED = 'Not saved. Your choices are still here.';
const ISO = /^\d{4}-\d{2}-\d{2}$/;

const oneNight = (k: CreateKind) => kindInfo(k)?.when === 'date';
/** The chip a draft kind shows as. A single night is "I pick the dates" with one date. */
const chipOf = (k: CreateKind): CreateKind => (oneNight(k) ? 'other_dates' : k);

/** How the saved rule reads, under the date: the plain sentence, or the rule's own words when it was set another way. */
function repeatWords(d: CreateDraft, today: string): string {
  const { repeat: r, firstDate } = d;
  const plain = Number(r.interval) === 1 && r.end === 'none';
  if (plain && r.freq === 'weekly' && r.weekdays.length === 1 && r.weekdays[0] === weekdayOf(firstDate)) return `Carries on every ${weekdayName(firstDate)}.`;
  if (plain && r.freq === 'monthly' && r.monthBy === 'nth' && r.nths.length === 1 && r.weekday === weekdayOf(firstDate)) return `Repeats on the ${ORDINALS[r.nths[0]]} ${weekdayName(firstDate)} of every month.`;
  return `${repeatLine(d, today)}.`;
}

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

/**
 * When: the chips pick the draft kind (and so its repeat rule); the date inputs are the first date and any other dates.
 * `saveNow` sends the draft as it is after Done (false = it did not reach the server): the sheet then stays open with every choice.
 */
export function DateSheet({ draft, commit, close, today, saveNow }: SheetProps & { saveNow?: () => Promise<boolean> }) {
  const [kept] = useState(() => keptWhen(draft.seriesId));
  const [kind, setKind] = useState<CreateKind>(kept?.kind ?? draft.kind);
  const [date, setDate] = useState(kept?.date ?? draft.firstDate);
  const [extra, setExtra] = useState<string[]>(kept?.extra ?? draft.extraDates);
  const [addDate, setAddDate] = useState(kept?.addDate ?? '');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const shown = useRef(true);
  useEffect(() => { shown.current = true; return () => { shown.current = false; }; }, []);
  const cur = chipOf(kind);
  // A date typed into "Add a date" counts on Done even if Add was not tapped.
  const picks = [...new Set((cur === 'other_dates' ? [date, ...extra, addDate] : [date]).filter((x) => ISO.test(x)))].sort();
  const past = picks.some((x) => x < today);
  const tooMany = picks.length > DATES_MAX;
  const dirty = cur !== chipOf(draft.kind) || picks.join() !== (cur === 'other_dates' ? chosenDates(draft) : [draft.firstDate]).join();
  // Signing in again, or a reload, comes back to this sheet with these choices (the page forgets them when the sheet closes).
  useEffect(() => {
    if (dirty || saveError) keepWhen({ seriesId: draft.seriesId, kind, date, extra, addDate });
  }, [dirty, saveError, draft.seriesId, kind, date, extra, addDate]);
  const addOne = () => {
    if (!ISO.test(addDate) || addDate === date || extra.includes(addDate)) return;
    setExtra([...extra, addDate].sort());
    setAddDate('');
  };
  const changed = (d: CreateDraft): CreateDraft => {
    if (cur !== 'other_dates') return withFirstDate(changeKind(d, cur), date);
    // One picked night is a single night, as "One date" was. The server refuses a repeating row turned into one_off on an
    // upsert (format_needs_collapse), so a row it holds as repeating stays "other dates" with one date.
    const held = (d.created === true || hasNotedFormat(d.seriesId)) && heldFormat(d) === 'recurring';
    const target: CreateKind = picks.length !== 1 || held ? 'other_dates' : oneNight(d.kind) ? d.kind : 'one_date';
    // Every picked date, soonest first: the first is the draft's first date, the rest its other dates.
    let x: CreateDraft = { ...changeKind(d, target), firstDate: '', extraDates: [] };
    for (const p of picks) x = addChosenDate(x, p);
    return x;
  };
  const done = async () => {
    if (saving) return;
    if (!dirty && !saveError) { close(); return; }
    if (past || tooMany || picks.length === 0) return;
    if (dirty) commit(changed);
    if (!saveNow) { close(); return; }
    setSaving(true);
    const ok = await saveNow().catch(() => false);
    if (!shown.current) return; // closed while it was sending: another sheet may be open now
    setSaving(false);
    setSaveError(!ok);
    if (ok) close();
  };
  return (
    <>
      <header className="nns-head"><b>When</b><button type="button" className="nns-link" onClick={close} data-testid="nns-close">Close</button></header>
      <div className="nns-chips">
        {REPEATS.map((c) => <button key={c.label} type="button" className="nns-chip" aria-pressed={cur === c.kind} disabled={saving} onClick={() => { if (cur !== c.kind) setKind(c.kind); }}>{c.label}</button>)}
      </div>
      <label>First date
        <input className="nns-input nns-date" type="date" min={today} value={date} disabled={saving} onChange={(e) => setDate(e.target.value)} data-testid="nns-date" />
      </label>
      {cur === 'other_dates' && extra.map((x) => (
        <div key={x} data-testid="nns-extra-date" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{fullDate(x, today)}</span>
          <button type="button" className="nns-link" disabled={saving} onClick={() => setExtra(extra.filter((y) => y !== x))}>Remove</button>
        </div>
      ))}
      {cur === 'other_dates' && (
        <>
          <label>Add a date
            <input className="nns-input nns-date" type="date" min={today} value={addDate} disabled={saving} onChange={(e) => setAddDate(e.target.value)} data-testid="nns-add-date" />
          </label>
          <button type="button" className="nns-chip" disabled={saving || !ISO.test(addDate)} onClick={addOne} data-testid="nns-add-go">Add</button>
        </>
      )}
      {past && <p className="nns-bad" data-testid="nns-past">{COPY.pastFirst}</p>}
      {tooMany && <p className="nns-bad" data-testid="nns-too-many">{COPY.tooManyDates}</p>}
      {saveError && <p className="nns-bad" role="alert" data-testid="nns-save-error">{COPY_NOT_SAVED}</p>}
      <button type="button" className="nns-main" onClick={() => void done()} disabled={saving || past || tooMany || picks.length === 0} data-testid={saveError ? 'nns-retry' : 'nns-done'}>{saveError ? 'Try again' : 'Done'}</button>
      {picks.length === 0 && <p className="nns-why">Pick a date</p>}
      {ISO.test(date) && cur !== 'other_dates' && <p className="nns-why">{repeatWords(changed(draft), today)}</p>}
    </>
  );
}
