import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LEVEL_LABEL, buildPayload, notEditableCopy, validateProgramme, type DraftSession } from '../../shared/programmeModel';
import { moveDateCommand } from '../../shared/seriesCommands';
import { fullDate } from '../../shared/dateWords';
import type { WorkspaceDate } from '../../shared/seriesModel';
import { typeLabel } from '../../dates/dateModel';
import { draftsOf, useDateProgramme } from '../data/sessions';
import { SessionSheetV2 } from './SessionSheetV2';
import { V2Sheet } from './V2Sheet';
import { V2 } from './copy';
import { nightSessionsOff, type WriteStep } from './editorModel';
import { flags } from '@/lib/featureFlags';
import './nightBody.css';
import { MoveDateSheet, isPeopleRefusal, type MoveReply } from './MoveDateSheet';
import { FD } from './FirstDateSheet';
import './firstDate.css';
import { FWD, buildForward, forwardLabel, laterNights, teachersChanged } from './forwardTeachers';

const W = V2.whenSheet;

import type { SaveNowOpts } from './saveNow';

/** Saves through the shell's saveNow (which shows the toast and Undo). */
export type OnSave = (
  steps: WriteStep[], before: (Record<string, unknown> | null)[], label: string, opts?: SaveNowOpts,
) => Promise<{ ok: boolean; error: string | null; /** Not sent: another save was still running. Not a failure. */ busy?: boolean; landed?: number; total?: number; raw?: { text: string; network: boolean } | null; note?: string }>;

const hm = (t: string) => t.slice(0, 5);

/** "Class · Carlos & Ana · Beginner": type, names, levels; empty parts left out. */
export function rowLine(r: DraftSession): string {
  const names = (r.people ?? []).filter((p) => !p.removed).map((p) => p.name.trim()).filter(Boolean).join(' & ');
  const levels = r.levels.map((l) => LEVEL_LABEL[l as keyof typeof LEVEL_LABEL] ?? l).join(', ');
  return [typeLabel(r.type), names, levels].filter(Boolean).join(' · ');
}

const visible = (rows: DraftSession[]) => rows.filter((r) => !r.removed).sort((a, b) => a.start.localeCompare(b.start));

/** The shared list: one row per class or party, sorted by start, removed ones hidden. */
function SessionRows({ rows, onOpen }: { rows: DraftSession[]; onOpen: (r: DraftSession) => void }) {
  return (
    <div className="card" data-testid="when-rows">
      {visible(rows).map((r) => (
        <button key={r.key} type="button" className="row" data-testid="when-row" onClick={() => onOpen(r)}>
          <span>
            <b>{r.title.trim() || typeLabel(r.type)}</b>
            <span className="hint" style={{ display: 'block', margin: 0 }}>{rowLine(r)}</span>
          </span>
          <span className="v">{r.end ? V2.timeRange(hm(r.start), hm(r.end)) : hm(r.start)} &rsaquo;</span>
        </button>
      ))}
    </div>
  );
}

/** SH-WHEN: this night's date (one-off only) and its classes and party. Saves at once through onSave. */
export function WhenSheet({ date, oneOff, today, onSave: sendSave, onClose, laterDates, eventName }: {
  date: WorkspaceDate; laterDates?: WorkspaceDate[]; oneOff: boolean; today: string; onSave: OnSave; onClose: () => void;
  /** The series name the night editor shows; used in the class invite message. */
  eventName?: string;
}) {
  const why = nightSessionsOff(date, today, false);
  const prog = useDateProgramme(why ? null : date.id);
  const readOnly = prog.data && !prog.data.editable ? notEditableCopy(prog.data.notEditableReason) : null;
  const blocked = why ?? readOnly;
  const original = prog.data ? draftsOf(prog.data) : [];
  const shown = visible(original);
  const long = fullDate(date.occurrence_date);
  const [editing, setEditing] = useState<{ row: DraftSession | null } | null>(null);
  const [dateVal, setDateVal] = useState(date.occurrence_date);
  const [dateErr, setDateErr] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [ask, setAsk] = useState<{ next: DraftSession[]; edited: DraftSession; later: WorkspaceDate[] } | null>(null);
  const [askBusy, setAskBusy] = useState(false);
  /** One-off, flag on: the server refused the date change because people are on it; the confirm step is open. */
  const [confirmMove, setConfirmMove] = useState(false);

  // Save date is off and says Saving while any of this sheet's saves runs.
  const [sending, setSending] = useState(false);
  const onSave: OnSave = async (...args) => {
    setSending(true);
    try { return await sendSave(...args); } finally { setSending(false); }
  };

  const newLook = flags.organiserMatchEventPage && oneOff;
  const save = async (next: DraftSession[]): Promise<{ ok: boolean; busy?: boolean }> => {
    if (!prog.data) return { ok: false };
    const bad = validateProgramme(next).rows[0];
    if (bad) { setProblem(bad.message); return { ok: false }; }
    const step: WriteStep = { part: V2.nightSessions, target: 'programme', id: date.id, version: prog.data.version, command: null, payload: buildPayload(next), order: 2 };
    const r = await onSave([step], [{ payload: buildPayload(original) }], V2.session.savedNight(long));
    if (!r.busy) setProblem(r.ok ? null : r.error);
    return r;
  };
  const doneBusy = useRef(false);
  // The sheet stays open until the save returns ok, so typed input survives a failed save; an unchanged programme saves nothing.
  const onDone = async (row: DraftSession) => {
    if (doneBusy.current) return;
    doneBusy.current = true;
    try {
      const was = editing?.row;
      const next = was ? original.map((r) => (r.key === was.key ? row : r)) : [...original, row];
      if (JSON.stringify(buildPayload(next)) === JSON.stringify(buildPayload(original))) { setProblem(null); setEditing(null); return; }
      if (flags.organiserTeachersForward && !oneOff && was && laterDates && teachersChanged(was, row)) {
        const later = laterNights(laterDates, date, today);
        if (later.length > 0) { setEditing(null); setAsk({ next, edited: row, later }); return; }
      }
      if ((await save(next)).ok) setEditing(null);
    } finally { doneBusy.current = false; }
  };
  const saveForward = async () => {
    if (!ask || !prog.data) return;
    const bad = validateProgramme(ask.next).rows[0];
    if (bad) { setAsk(null); setProblem(bad.message); return; }
    setAskBusy(true);
    const fwd = await buildForward(ask.edited, ask.later);
    const step: WriteStep = { part: V2.nightSessions, target: 'programme', id: date.id, version: prog.data.version, command: null, payload: buildPayload(ask.next), order: 2 };
    const r = await onSave([step, ...fwd.steps], [{ payload: buildPayload(original) }, ...fwd.before], forwardLabel(1 + fwd.changed, fwd.skipped));
    setAskBusy(false);
    if (r.busy) return; // nothing was sent: the question stays, with the edit
    setProblem(r.ok ? null : r.error);
    setAsk(null);
  };
  const justThis = async () => {
    if (!ask) return;
    setAskBusy(true);
    const r = await save(ask.next);
    setAskBusy(false);
    if (!r.busy) setAsk(null);
  };
  const onRemove = (row: DraftSession) => {
    if (!row.original) { setEditing(null); return; }
    // row 48: Remove closes the session sheet AND this sheet back to the tab (toast + Undo come from onSave)
    void save(original.map((r) => (r.key === row.key ? { ...r, removed: true } : r))).then((r) => { if (r.busy) return; setEditing(null); if (r.ok) onClose(); });
  };
  const saveDate = async () => {
    if (!dateVal) { setDateErr(true); return; }
    setDateErr(false);
    if (dateVal === date.occurrence_date) { onClose(); return; }
    const step: WriteStep = { part: W.date, target: 'occurrence', id: date.id, version: date.version, command: moveDateCommand(dateVal), order: 1 };
    const r = await onSave([step], [{ to_date: date.occurrence_date }], W.saved);
    if (r.busy) return;
    if (r.ok) onClose();
    else if (flags.organiserMatchEventPage && isPeopleRefusal(r.error)) { setProblem(null); setConfirmMove(true); }
    else setProblem(r.error);
  };
  /** The confirm step's send: the same move, with acknowledge_people. No toast Undo: editorModel's inverse move carries no acknowledge flag, so the server would refuse it. */
  const sendConfirmed = async (to: string, acknowledge: boolean): Promise<MoveReply> => {
    const step: WriteStep = { part: W.date, target: 'occurrence', id: date.id, version: date.version, command: moveDateCommand(to, acknowledge), order: 1 };
    const r = await onSave([step], [{ to_date: date.occurrence_date }], W.saved, { noUndo: true });
    if (r.ok) { setConfirmMove(false); onClose(); return { ok: true, text: W.saved }; }
    if (isPeopleRefusal(r.error)) return { ok: false, error: null, people: { counts: null } };
    return { ok: false, error: r.error };
  };

  return (
    <V2Sheet open title={newLook ? FD.dateTitle : V2.when} onClose={onClose} {...(newLook ? { closeWord: FD.close, className: 'fd-sheet fd-ev' } : {})}>
      {oneOff && newLook ? (
        <div className="grp">
          <input id="w-date" type="date" aria-label={W.date} className="fd-input" value={dateVal} onChange={(e) => setDateVal(e.target.value)} />
          {dateErr && <p className="fd-err" role="alert">{W.addDate}</p>}
          <button type="button" className="fd-main" disabled={sending} onClick={() => void saveDate()}>{sending ? V2.saving : W.saveDate}</button>
        </div>
      ) : oneOff ? (
        <div className="grp">
          <label className="flab" htmlFor="w-date">{W.date}</label>
          <input id="w-date" type="date" className="fld" value={dateVal} onChange={(e) => setDateVal(e.target.value)} />
          {dateErr && <p className="err" role="alert">{W.addDate}</p>}
          <button type="button" className="btn sec" disabled={sending} onClick={() => void saveDate()}>{sending ? V2.saving : W.saveDate}</button>
        </div>
      ) : <p className="txt" data-testid="when-long"><b>{long}</b></p>}
      {newLook ? null : blocked ? <p className="hint" data-testid="when-why">{blocked}</p> : (
        <div className="grp">
          <div className="flab">{W.tapToChange}</div>
          {prog.isPending && <p className="hint">{W.loading}</p>}
          {prog.data && <SessionRows rows={original} onOpen={(r) => setEditing({ row: r })} />}
          <button type="button" className="btn sec" disabled={!prog.data} onClick={() => setEditing({ row: null })}>{W.add}</button>
          <p className="hint">{W.foot}</p>
        </div>
      )}
      {problem && !editing && <p className="err" role="alert" data-testid="when-problem">{problem}</p>}
      {problem && editing && createPortal(<p className="nb-fail" role="alert" data-testid="nb-fail">{problem}</p>, document.body)}
      {editing && (
        <SessionSheetV2 row={editing.row} count={shown.length} ctx="night" dayLabel={long}
          invite={{ occurrenceId: date.id, eventName: eventName ?? 'the event', dateLabel: long, canForwardItem: !oneOff && laterNights(laterDates ?? [], date, today).length > 0 }}
          onDone={onDone} onRemove={onRemove} onClose={() => { setEditing(null); setProblem(null); }} />
      )}
      {confirmMove && (
        <MoveDateSheet today={today} current={date.occurrence_date} taken={new Set()} initialDay={dateVal} initialPeople={{ counts: null }}
          onSend={sendConfirmed} onClose={() => setConfirmMove(false)} />
      )}
      {ask && (
        <V2Sheet open title={FWD.title} onClose={() => setAsk(null)}>
          <div className="grp">
            <button type="button" className="btn sec" style={{ minHeight: 48 }} disabled={askBusy} onClick={() => void justThis()}>{FWD.justThis}</button>
            <button type="button" className="btn pri" style={{ minHeight: 48 }} disabled={askBusy} onClick={() => void saveForward()}>{askBusy ? FWD.saving : FWD.allLater}</button>
            <p className="hint">{FWD.laterCount(ask.later.length)}</p>
          </div>
        </V2Sheet>
      )}
    </V2Sheet>
  );
}

/** SH-PROG: "Classes and party", the usual night. Controlled; saving is slice 10's. */
export function ProgSheet({ rows, oneOff, onOpenSession, onClose }: {
  rows: DraftSession[]; oneOff: boolean; onOpenSession: (row: DraftSession | null) => void; onClose: () => void;
}) {
  return (
    <V2Sheet open title={W.progTitle} onClose={onClose}>
      <p className="hint">{oneOff ? W.progHintOneOff : W.progHintWeekly}</p>
      <SessionRows rows={rows} onOpen={onOpenSession} />
      <button type="button" className="btn sec" onClick={() => onOpenSession(null)}>{W.add}</button>
      <button type="button" className="btn pri" onClick={onClose}>{W.done}</button>
    </V2Sheet>
  );
}
