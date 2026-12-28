import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useRef, useState } from 'react';
import type { EventWorkspace } from '../../events/eventModel';
import { dateDetailQueryKey, fetchDateDetail, fetchOccurrenceProgramme, occurrenceProgrammeQueryKey } from '../../shared/selfServeApi';
import { fullDate } from '../../shared/dateWords';
import type { DateDetail, WorkspaceDate } from '../../shared/seriesModel';
import { buildPayload, isEditableRole, type DraftPerson, type DraftSession, type Programme } from '../../shared/programmeModel';
import { itemOf, seriesTree, differsFromUsual, draftsOf } from '../data/sessions';
import { planCommands, resetNormalPlan } from '../data/dates';
import type { PItem, PTree } from '../../events/programmeSeriesModel';
import { backToUsualStep, ownedKeys } from './NightCard';
import { shortDay } from './eventStatusModel';
import type { WriteStep } from './editorModel';
import type { OnSave } from './WhenSheet';
import { V2 } from './copy';
import { saveWordsFor } from '../model/saveWords';
import { V2Sheet } from './V2Sheet';
import './nightChanged.css';

/** Every word of the changed-date frames (ev-d-changed, ev-d-undo-ask, ev-d-undone). Weekday and date words come from the data. */
const NC = {
  live: (day: string) => `Live now for ${day}.`,
  link: (day: string, weekday: string) => `Want ${day} to be like every other ${weekday}? Undo your changes here.`,
  askTitle: (day: string) => `Undo your changes to ${day}?`,
  askBody: (weekday: string) => `This event goes back to the same as every ${weekday}.`,
  undo: 'Undo my changes',
  keep: 'Keep my changes',
  close: 'Close',
  undone: (day: string, weekday: string) => `${day} is the same as every ${weekday} again.`,
  working: 'Undoing\u2026',
  unreadable: 'Could not read this date. Nothing was undone. Try again.',
  factsFailed: 'Nothing was undone. Try again.',
  progFailed: 'Your details are back to usual, but the classes and people are not yet. Tap Undo my changes to finish.',
  progFailedBoth: 'The classes and people are not back to usual yet. Tap Undo my changes to finish.',
} as const;

const FACTS = ['where', 'price', 'about', 'flyer'] as const;

/** Every key Undo puts back: resetNormalPlan's (venue, city, description, ticket link, flyer, name, photos, price). */
const RESET_KEYS: readonly string[] = ['venue_id', 'city_id', 'description', 'ticket_url', 'cover_image_url', 'title', 'gallery', 'passes'];
/** The server counts any own key except the cancellation reason as "Changed". */
const ownKeysOf = (d: Pick<WorkspaceDate, 'override_keys'>): string[] => d.override_keys.filter((k) => k !== 'cancellation_reason_label');

/** True when the date owns any key the list calls Changed (venue, price, description, flyer, name, photos, or another key). */
export const ownsAnyFact = (d: Pick<WorkspaceDate, 'override_keys'>): boolean => ownKeysOf(d).length > 0 || FACTS.some((f) => ownedKeys(d, f).length > 0);

/** True when the date owns a key Undo has no existing command for (e.g. music styles): the note shows, Undo does not claim it. */
export const ownsUnresettable = (d: Pick<WorkspaceDate, 'override_keys'>): boolean => ownKeysOf(d).some((k) => !RESET_KEYS.includes(k));

type Usual = { profileId: string; role: string | null };
const usualPeople = (it: PItem | null): Usual[] => (it?.people ?? []).filter((p) => isEditableRole(p.role)).map((p) => ({ profileId: p.profileId, role: p.role }));
const liveStored = (r: DraftSession): DraftPerson[] => (r.people ?? []).filter((p) => p.origin === 'stored' && !p.removed && isEditableRole(p.role));

/** The series item behind a series session of this date; null for a date-only session. */
const usualItem = (r: DraftSession, tree: PTree): PItem | null => {
  const id = r.original && typeof r.original.series_item_id === 'string' ? r.original.series_item_id : null;
  return id ? itemOf(tree, `i:${id}`) : null;
};

/** Teachers and DJs on this series session that differ from the series: someone added for this date, or someone taken off it. */
function peopleDiffer(r: DraftSession, tree: PTree): boolean {
  const it = usualItem(r, tree);
  if (!it || r.removed) return false;
  const now = new Set(liveStored(r).map((p) => `${p.id}|${p.role}`));
  const usual = new Set(usualPeople(it).map((p) => `${p.profileId}|${p.role}`));
  return now.size !== usual.size || [...now].some((k) => !usual.has(k));
}

/** A session that reads as changed for this date: its own words, times or levels, added, skipped, or its line-up. */
export const rowChanged = (r: DraftSession, tree: PTree): boolean => differsFromUsual(r, tree) || peopleDiffer(r, tree);

/** True when the date's programme differs from the series (session override, added session, removed session, people). */
export const programmeChanged = (rows: DraftSession[], tree: PTree): boolean => rows.some((r) => {
  // a date-only session that is already removed is gone: not a change
  if (r.original && typeof r.original.added_session_id === 'string' && r.original.removed === true) return false;
  return rowChanged(r, tree);
});

/** The programme with every series session back at the series' own words, times, levels and people; date-only sessions removed. */
export function usualRows(rows: DraftSession[], tree: PTree): DraftSession[] {
  return rows.map((r) => {
    if (!r.original) return r;
    if (typeof r.original.added_session_id === 'string') return { ...r, removed: true };
    const it = usualItem(r, tree);
    if (!it) return { ...r, removed: false };
    const stored = liveStored(r);
    const usual = usualPeople(it);
    const keep = (p: DraftPerson) => usual.some((u) => u.profileId === p.id && u.role === p.role);
    // someone added for this date goes; a series person taken off this date comes back
    const people: DraftPerson[] = [
      ...(r.people ?? []).map((p) => (p.origin === 'stored' && isEditableRole(p.role) ? { ...p, removed: !keep(p) } : p)),
      ...usual.filter((u) => !stored.some((p) => p.id === u.profileId && p.role === u.role) && !(r.people ?? []).some((p) => p.id === u.profileId && !p.removed))
        .map((u): DraftPerson => ({ id: u.profileId, name: '', role: u.role, origin: 'added', removed: false })),
    ];
    return { ...r, title: it.title, start: it.start.slice(0, 5), end: it.end.slice(0, 5), levels: [...it.levels], removed: false, people };
  });
}

/** The programme step that puts the sessions and people back to usual, or null when nothing would change. */
export function programmeUndoStep(dateId: string, prog: Programme, tree: PTree): { step: WriteStep; before: Record<string, unknown> } | null {
  const rows = draftsOf(prog);
  const payload = buildPayload(usualRows(rows, tree));
  const was = buildPayload(rows);
  if (JSON.stringify(payload) === JSON.stringify(was)) return null;
  return { step: { part: V2.nightSessions, target: 'programme', id: dateId, version: prog.version, command: null, payload, order: 2 }, before: { payload: was } };
}

/**
 * The step that puts every fact back to usual: resetNormalPlan's keys (name, photos, price included) plus any owned fact it does not
 * cover (backToUsualStep). One set_override; it never touches the cancelled state. null when nothing is owned.
 */
function factsUndoStep(date: Pick<WorkspaceDate, 'id' | 'version' | 'override_keys' | 'occurrence_date'>, detail: DateDetail): { step: WriteStep; before: Record<string, unknown> | null } | null {
  const plan = resetNormalPlan(date, detail);
  const payload: Record<string, unknown> = {};
  if (plan) for (const c of planCommands(plan)) Object.assign(payload, c.payload ?? {});
  let known = true;
  for (const f of FACTS) {
    const b = backToUsualStep(date, f, detail, V2.nightAbout);
    if (!b) continue;
    Object.assign(payload, b.step.command?.payload ?? {});
    if (!b.before) known = false;
  }
  const keys = Object.keys(payload);
  if (!keys.length) return null;
  const read: Record<string, (x: DateDetail) => unknown> = {
    venue_id: (x) => x.venueOverride, description: (x) => x.descriptionOverride, cover_image_url: (x) => x.coverImageOverride,
    ticket_url: (x) => x.ticketUrlOverride, passes: (x) => x.passesOverride, title: (x) => x.titleOverride, gallery: (x) => x.galleryOverride,
  };
  const before: Record<string, unknown> = {};
  for (const k of keys) { const f = read[k]; if (f) before[k] = f(detail); else known = false; }
  return { step: { part: V2.nightAbout, target: 'occurrence', id: date.id, version: date.version, command: { kind: 'occurrence.set_override', payload }, order: 1 }, before: known ? before : null };
}

/** The weekday word of a date, from the data ("Friday"). */
const weekdayOf = (key: string): string => fullDate(key).split(' ')[0];

/** The note under the date row (frame ev-d-changed): live and changed. */
export function ChangedNote({ date }: { date: Pick<WorkspaceDate, 'occurrence_date'> }) {
  return <div className="nc-note" role="status" data-testid="nc-note">{NC.live(shortDay(date.occurrence_date))}</div>;
}

/** The note after a one-off event's date is saved (live events only). Words: saveWords.ts, plain form. */
export function SavedNote({ words }: { words?: string } = {}) {
  return <div className="nc-note" role="status" data-testid="nc-saved">{words ?? saveWordsFor(true, 'quiet').detailsSaved}</div>;
}

/** The note after an undo (frame ev-d-undone). */
export function UndoneNote({ date }: { date: Pick<WorkspaceDate, 'occurrence_date'> }) {
  return <div className="nc-note" role="status" data-testid="nc-undone">{NC.undone(shortDay(date.occurrence_date), weekdayOf(date.occurrence_date))}</div>;
}

/**
 * The undo link, its ask sheet and the two writes. Facts first, then the programme; each reads its own version just before it
 * writes. If the programme fails after the facts landed, the sheet stays open and says so; tapping again sends only what is left.
 */
export function NightUndo({ ws, date, onSave, onUndone }: { ws: EventWorkspace; date: WorkspaceDate; onSave: OnSave; onUndone: () => void }) {
  const uid = useAuth().user?.id;
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const factsDone = useRef(false);
  const running = useRef(false);
  const day = shortDay(date.occurrence_date);
  const weekday = weekdayOf(date.occurrence_date);
  const close = () => { if (busy) return; setOpen(false); setError(null); factsDone.current = false; };

  const undo = async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      let detail: DateDetail;
      try { detail = await qc.fetchQuery({ queryKey: dateDetailQueryKey(date.id, uid), queryFn: () => fetchDateDetail(date.id), staleTime: 0 }); } catch { setError(NC.unreadable); return; }
      const facts = factsDone.current ? null : factsUndoStep(date, detail);
      if (facts) {
        const r = await onSave([facts.step], [facts.before], NC.undone(day, weekday), { noUndo: true, quiet: true });
        if (!r.ok) { if (!r.busy) setError(NC.factsFailed); return; } // busy: nothing was sent, by choice
        factsDone.current = true;
      }
      // the programme is read again now: the first write moved the date's version
      let prog: Programme;
      try { prog = await qc.fetchQuery({ queryKey: occurrenceProgrammeQueryKey(date.id), queryFn: () => fetchOccurrenceProgramme(date.id), staleTime: 0 }); } catch { setError(facts || factsDone.current ? NC.progFailed : NC.unreadable); return; }
      const sessions = programmeUndoStep(date.id, prog, seriesTree(ws));
      if (sessions) {
        const r = await onSave([sessions.step], [sessions.before], NC.undone(day, weekday), { noUndo: true, quiet: true });
        if (!r.ok) { setError(factsDone.current ? NC.progFailed : NC.progFailedBoth); return; }
      }
      factsDone.current = false;
      setOpen(false);
      onUndone();
      void qc.invalidateQueries({ queryKey: dateDetailQueryKey(date.id, uid) });
      void qc.invalidateQueries({ queryKey: occurrenceProgrammeQueryKey(date.id) });
    } finally { running.current = false; setBusy(false); }
  };

  return (
    <>
      <button type="button" className="nc-link" data-testid="nc-link" onClick={() => setOpen(true)}>{NC.link(day, weekday)}</button>
      <V2Sheet open={open} title={NC.askTitle(day)} onClose={close} closeWord={NC.close} className="nc">
        <p className="nc-why" data-testid="nc-why">{NC.askBody(weekday)}</p>
        {error && <p className="nc-err" role="alert" data-testid="nc-error">{error}</p>}
        <button type="button" className="nc-main" data-testid="nc-undo" disabled={busy} onClick={() => void undo()}>{busy ? NC.working : NC.undo}</button>
        <button type="button" className="nc-ghost" data-testid="nc-keep" disabled={busy} onClick={close}>{NC.keep}</button>
      </V2Sheet>
    </>
  );
}

/** Whether the date offers an undo at all: changed, still coming, not cancelled. */
export const canUndo = (date: Pick<WorkspaceDate, 'occurrence_date' | 'lifecycle_status'>, today: string, seriesStatus: string | null | undefined): boolean =>
  date.lifecycle_status !== 'cancelled' && seriesStatus !== 'cancelled' && date.occurrence_date >= today;
