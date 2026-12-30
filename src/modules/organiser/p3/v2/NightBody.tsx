import { useAuth } from '@/hooks/useAuth';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { EventWorkspace } from '../../events/eventModel';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { dateDetailQueryKey, fetchDateDetail, fetchOccurrenceProgramme, occurrenceProgrammeQueryKey, setNightNoDoor } from '../../shared/selfServeApi';
import { invalidatePublicEventCaches } from '../../shared/publicCache';
import { shortDay } from './eventStatusModel';
import { fullDate } from '../../shared/dateWords';
import { moveDateCommand, ownerPassesFromStored, resetTimeCommand, upsertCommand } from '../../shared/seriesCommands';
import { fetchNightPrices, ticketKeys } from '../../tickets/ticketsApi';
import { setNightPrices } from '../../tickets/ticketsBatch';
import { copySources } from '../../flows/change/changeModel';
import { commandErrorMessage, isNetworkFailure } from '../../shared/selfServeErrors';
import { peopleCountsOf } from '../model';
import { DateCard, type CopyReply, type DateChange } from './DateCard';
import { factsToCopy, pricesToCopy, rowsLike } from './copyDate';
import { MoveDateSheet, isPeopleRefusal, type MoveReply } from './MoveDateSheet';
import type { WorkspaceDate } from '../../shared/seriesModel';
import { buildPayload, isEditableRole, notEditableCopy, sessionLevels, toDraft, validateProgramme, type DraftSession, type PeopleRole, type Programme } from '../../shared/programmeModel';
import { addSession, allItems, buildDays, profileTypeOf, programCommand, removeSession, updateItem, validateTree, type PItem, type PTree } from '../../events/programmeSeriesModel';
import { useVenueOptions } from '../../shared/publicVenues';
import { londonTodayKey } from '@/lib/londonDate';
import { parsePayment } from '@/lib/paymentMethods';
import { flags } from '@/lib/featureFlags';
import { supabase } from '@/integrations/supabase/client';
import { useGatedCopy } from '../onboarding/gate';
import { useSeriesTypes } from '../tickets/data';
import { venueOverridePatch } from '../../dates/venueOverride';
import { dateGalleryOf, dateGalleryPatch } from '../data/dateFields';
import { DATE_COPY } from '../data/dates';
import { draftsOf, itemOf, roomNameOf, roomsShown, seriesTree, storedRoomId, useDateProgramme, useVenueRooms, type SessForm } from '../data/sessions';
import { NightTimeline } from '../new/SheetSession';
import { Avatar } from './PeoplePickerScreen';
import { classInvitesKey, fetchUnclaimedTeachers, invitesForClass, listClassInvites, unclaimedKey } from './ClassInvites';
import { laterNights } from './forwardTeachers';
import { NightPriceSheet } from './PriceSheet';
import { SessionSheetV2 } from './SessionSheetV2';
import type { CancelResult } from './CancelNight';
import { NightCancelled } from './NightCancelled';
import { R4NightRefund } from '../r4/R4NightRefund';
import { BackOnNote } from './CancelNight';
import { NightPlace } from './NightPlace';
import { useHiddenFlyer, useVenueChange, type PickedVenue } from './VenueChange';
import { FlyerHiddenCard } from './VenueSheets';
import { useLeft, useLeftWords } from './leftMarks';
import { isDraftEvent } from './GoLiveBar';
import type { BadClass } from './whatsLeft';
import { NightVideo } from './NightVideo';
import { VID } from './copyVideo';
import { savedLabel, venueListFor } from './WhereSheet';
import { AboutSheet } from './AboutSheet';
import { FlyerSheet } from './FlyerSheet';
import { ownedKeys, backToUsualStep } from './NightCard';
import { ChangedNote, NightUndo, SavedNote, UndoneNote, canUndo, ownsAnyFact, ownsUnresettable, programmeChanged, rowChanged } from './NightChanged';
import { nightSessionsOff, type WriteStep } from './editorModel';
import type { OnSave } from './WhenSheet';
import { FAIL_TOP, NOT_SAVED_TEXT, throwIfFailed } from './saveNow';
import { V2 } from './copy';
import { SES } from './copySession';
import './nightBody.css';

const visible = (rows: DraftSession[]) => rows.filter((r) => !r.removed).sort((a, b) => a.start.localeCompare(b.start));
/** New look: the visible rows plus the skipped stored series sessions (an added one that is removed is gone). */
const shownRows = (rows: DraftSession[]) => rows.filter((r) => !r.removed || (!!r.original && typeof r.original.added_session_id !== 'string')).sort((a, b) => a.start.localeCompare(b.start));
/** The event's own programme as rows (the go-live check reads these, not one date's). */
export const seriesRows = (tree: PTree): DraftSession[] => allItems(tree).map((it) => ({
  key: it.key, original: it.raw as unknown as DraftSession['original'], type: it.type, title: it.title, start: it.start, end: it.end, levels: it.levels, removed: false,
  people: it.people.map((p) => ({ id: p.profileId, name: p.name, role: p.role, origin: 'stored' as const, removed: false })),
}));
const addedIdOf = (r: DraftSession): string | null => (typeof r.original?.added_session_id === 'string' ? r.original.added_session_id : null);
/** The event's item behind a row of either kind; null for a new row and for one that is on this date only. */
const itemOfRow = (tree: PTree, r: DraftSession): PItem | null => {
  const id = r.original?.series_item_id ?? r.original?.id;
  return allItems(tree).find((it) => it.key === r.key || (typeof id === 'string' && it.raw.id === id)) ?? null;
};
/** An event's class as its date stores it (the reader's session names no `id`), not as the event does. */
const isDateRow = (r: DraftSession): boolean => typeof r.original?.series_item_id === 'string' && typeof r.original.id !== 'string';
/** A one-off draft shows the event's classes (as its date stores them, when the date changed or skipped one), then any that were saved on its date only. */
const oneOffDraftRows = (tree: PTree, prog: Programme | undefined, dateChanged: boolean): DraftSession[] => {
  const dateRows = prog ? draftsOf(prog) : [];
  const changedRows = dateChanged ? dateRows.filter((r) => isDateRow(r) && rowChanged(r, tree)) : [];
  return shownRows([
    ...seriesRows(tree).map((r) => changedRows.find((c) => c.original?.series_item_id === r.original?.id) ?? { ...r, original: { ...r.original, series_item_id: r.original?.id } }),
    ...dateRows.filter((r) => addedIdOf(r) && !r.removed),
  ]);
};
/** The class cards a view of a draft draws, in its order: the every tab, a one-off, or one night. */
export const draftRows = (ws: EventWorkspace, view: 'every' | 'oneOff' | 'night', prog: Programme | undefined): DraftSession[] =>
  view === 'every' ? shownRows(seriesRows(seriesTree(ws))) : view === 'oneOff' ? oneOffDraftRows(seriesTree(ws), prog, ws.dates.some((d) => d.id === prog?.occurrenceId && d.session_overrides_count > 0)) : prog ? shownRows(draftsOf(prog)) : [];
const DATE_ONLY = 'Open and save this class';
const NOT_SENT = 'Not saved. Your choices are still here.';
/** A refusal in the server's plain words; no answer at all in the card's own. */
const wordsOf = (r: Awaited<ReturnType<OnSave>>): string => (r.raw?.network ? NOT_SENT : r.error || NOT_SAVED_TEXT);
/** The cards that stop go live, by index: no start time (on the date or on the event), an end equal to the start, or a class the event itself does not have. */
export function badClassesOf(rows: readonly DraftSession[], tree: PTree, classMissing: boolean): BadClass[] {
  return rows.flatMap((r, index): BadClass[] => {
    if (r.removed) return [];
    const it = itemOfRow(tree, r);
    if (!r.start || (it && !it.start)) return [{ index, noStart: true }];
    if (r.start === r.end || (it && it.start === it.end)) return [{ index, noStart: false }];
    return classMissing && addedIdOf(r) && !it ? [{ index, noStart: false, words: DATE_ONLY }] : [];
  });
}

const SECTION: Record<string, string> = { class: 'classes', masterclass: 'masterclass', party: 'party', performance: 'showcase' };
/** The event's programme with this row's edits in it: its own item changed, or a new one added. */
export function programmeWith(tree: PTree, row: DraftSession): PTree {
  const peopleFor = (it: PItem): PItem['people'] => {
    const all = row.people ?? [];
    const kept = it.people.filter((p) => !all.some((q) => q.id === p.profileId && q.origin === 'stored' && q.removed));
    // A class moving from one date to the event brings its stored teachers with it.
    const added = all.filter((p) => !p.removed && isEditableRole(p.role) && !kept.some((k) => k.profileId === p.id) && (p.origin === 'added' || !!addedIdOf(row)))
      .map((p) => ({ profileId: p.id, name: p.name, profileType: profileTypeOf(p.role as PeopleRole), role: p.role, level: null }));
    return [...kept, ...added] as PItem['people'];
  };
  const fields = (it: PItem) => ({ type: row.type, title: row.title, start: row.start, end: row.end, levels: sessionLevels({ type: row.type, levels: row.levels }), people: peopleFor(it) });
  const stored = itemOfRow(tree, row);
  if (stored) return updateItem(tree, stored.key, fields(stored));
  const type = row.type ?? 'class';
  const added = addSession(tree, SECTION[type] ?? 'party', type);
  // A class moving from one date to the event brings its stored room with it.
  const raw = addedIdOf(row) ? { room: row.original?.room ?? null, venue_room_id: row.original?.venue_room_id ?? null } : {};
  return updateItem(added.tree, added.key, { ...fields(allItems(added.tree).find((i) => i.key === added.key)!), raw });
}
/** A date-only class with its stored room: the programme reader leaves the room out, the date's own view has it. Throws when it cannot be read. */
async function withStoredRoom(dateId: string, row: DraftSession, role: 'organiser' | 'admin'): Promise<DraftSession> {
  const { data, error } = await supabase.rpc('event_view_p5', { p_target: { occurrence_id: dateId }, p_viewer: { role } });
  if (error) throw error;
  const added = (data as { added_sessions?: Record<string, unknown>[] } | null)?.added_sessions;
  const hit = Array.isArray(added) ? added.find((a) => a.added_session_id === addedIdOf(row)) : undefined;
  if (!hit) throw new Error('room_unreadable');
  return { ...row, original: { ...row.original, room: hit.room ?? null, venue_room_id: hit.venue_room_id ?? null } };
}
export const formOf = (r: DraftSession): SessForm => ({
  type: r.type, title: r.title, start: r.start.slice(0, 5), end: r.end.slice(0, 5), levels: r.levels, roomId: storedRoomId(r),
  people: (r.people ?? []).filter((p) => !p.removed).map((p) => ({ profileId: p.id, name: p.name, role: p.role ?? 'teaching' })),
});

/** The ids of every teacher on these rows (the "Not claimed" read asks about them). */
export const teachingIds = (rows: DraftSession[]): string[] => [...new Set(rows.flatMap((r) => (r.people ?? []).filter((p) => !p.removed && p.role === 'teaching').map((p) => p.id)))];

/**
 * Invite tags for one date's classes: open invite -> "Invited", expired -> "Expired", else a teacher nobody has claimed -> "Not claimed".
 * Shared by the night page and the Every tab (which asks about the next coming date).
 */
export function useInviteTags(dateId: string | null, ids: string[], enabled: boolean) {
  const on = enabled && !!dateId;
  const unclaimed = useQuery({ queryKey: unclaimedKey(dateId ?? '', ids), queryFn: () => fetchUnclaimedTeachers(dateId ?? '', ids), enabled: ids.length > 0 && on });
  const notClaimed = new Set((unclaimed.data ?? []).map((u) => u.profile_id));
  const invites = useQuery({ queryKey: classInvitesKey(dateId ?? ''), queryFn: () => listClassInvites(dateId ?? ''), enabled: on });
  const tag = (c: { itemId: string | null; addedId: string | null }, p: { profileId: string; name: string }): string | null => {
    const mineInv = invitesForClass(invites.data ?? [], c).filter((i) => i.display_name.trim().toLowerCase() === p.name.trim().toLowerCase());
    if (mineInv.some((i) => i.status === 'open')) return 'Invited';
    if (mineInv.length) return 'Expired';
    return notClaimed.has(p.profileId) ? 'Not claimed' : null;
  };
  /** Open or expired invites on this class whose person is not already in it (invited teachers join the programme only when they accept). One per name. */
  const invitedFor = (c: { itemId: string | null; addedId: string | null }, have: string[], forwardOnly = false) => {
    const seen = new Set(have.map((n) => n.trim().toLowerCase()));
    return invitesForClass(invites.data ?? [], c).filter((i) => (i.status === 'open' || i.status === 'expired') && (!forwardOnly || i.forward)).filter((i) => {
      const k = i.display_name.trim().toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).map((i) => ({ profileId: `invite-${i.invite_id}`, name: i.display_name, role: 'teaching' }));
  };
  return Object.assign(tag, { invitedFor });
}

/** The form of one session with its invited teachers added as people (new look): they show as a pill with "Invited" / "Expired". */
export const withInvited = (form: SessForm, c: { itemId: string | null; addedId: string | null }, invitedFor: (c: { itemId: string | null; addedId: string | null }, have: string[], forwardOnly?: boolean) => SessForm['people'], forwardOnly = false): SessForm =>
  ({ ...form, people: [...(form.people ?? []), ...invitedFor(c, (form.people ?? []).map((p) => p.name), forwardOnly)] });

/** One person under a block: face, name and tag. The ONE renderer for the night page and the Every tab. */
export const nightPerson = (p: { profileId: string; name: string }, tag: string | null): ReactNode => (
  <span className="nb-person" data-testid="nb-person">
    <span className="nb-pill"><Avatar id={p.profileId} name={p.name} url={null} size={30} />{p.name}{tag && <small className="nb-tag" data-testid="nb-tag">{tag}</small>}</span>
  </span>
);

/**
 * The night page body (flag organiserMatchEventPage): the night's classes and parties as a timeline, an add button,
 * the Venue / Tickets / Flyer / Video / Description chips, then the cancel night area. Reads and saves exactly as WhenSheet and NightCard do.
 */
export function NightBody({ ws, date, busy, onSave, onBack, onOpenTickets, onChangeLink, onCancelNight, onBringBack, soldCount = 0, children, after, undoneId: undoneProp, onUndone, savedId, onLateFail }: {
  /** Kept by the page so a refetch cannot lose the note; local state when the page does not pass it. */
  undoneId?: string | null; onUndone?: (id: string) => void;
  /** Date id whose one-off date was just saved (the page clears it when another date is opened). */
  savedId?: string | null;
  /** A save of this night was refused; the page says so, with the night's name, when another night is on screen by then. */
  onLateFail?: (night: WorkspaceDate, text: string) => void;
  ws: EventWorkspace; date: WorkspaceDate; busy?: boolean; soldCount?: number;
  /** The night hub (NightHub), drawn between the chips and the quiet lines. */
  children?: ReactNode;
  /** Drawn below the cancel area (a one-off's Pause or end it). */
  after?: ReactNode; onChangeLink?: () => void;
  onSave: OnSave; onBack: (step: WriteStep, before: Record<string, unknown> | null, label: string) => unknown;
  onOpenTickets?: () => void;
  onCancelNight: (reason: string) => Promise<CancelResult>; onBringBack: () => Promise<CancelResult>;
}) {
  const uid = useAuth().user?.id;
  const qc = useQueryClient();
  const s = ws.series;
  const oneOff = s.format === 'one_off';
  // A festival's public page reads description, poster and gallery from the event, never from one date's override.
  const festival = s.format === 'festival';
  const today = londonTodayKey();
  const [sheet, setSheet] = useState<'where' | 'about' | 'flyer' | 'video' | 'price' | null>(null);
  const gated = useGatedCopy();
  const doneBusy = useRef(false);
  const [noDoorOpt, setNoDoorOpt] = useState<boolean | null>(null);
  const [noDoorPending, setNoDoorPending] = useState(false);
  const [noDoorErr, setNoDoorErr] = useState(false);
  const [editing, setEditing] = useState<{ row: DraftSession | null } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const why = nightSessionsOff(date, today, false);
  const prog = useDateProgramme(why ? null : date.id);
  const readOnly = prog.data && !prog.data.editable ? notEditableCopy(prog.data.notEditableReason) : null;
  const blocked = why ?? readOnly;
  const original = prog.data ? draftsOf(prog.data) : [];
  // A one-off draft: the go-live check reads the event, so its venue and classes are the event's.
  const draft = isDraftEvent(ws) && flags.organiserMatchEventPage;
  const oneDraft = draft && oneOff;
  // New look: a skipped series session stays on the page (as "Not on this week") so it can be brought back.
  const rows = why ? [] : oneDraft ? draftRows(ws, 'oneOff', prog.data) : flags.organiserMatchEventPage ? shownRows(original) : visible(original);
  const long = fullDate(date.occurrence_date);
  const dateWords = fullDate(date.occurrence_date, today);
  // The server refuses 'organiser' from an admin who does not run the event, so the read waits for the admin answer.
  const { isAdmin, isPending: adminPending } = useIsAdmin();
  const viewerRole = isAdmin ? 'admin' : 'organiser';
  const detail = useQuery({ queryKey: dateDetailQueryKey(date.id, uid), queryFn: () => fetchDateDetail(date.id, viewerRole), enabled: !(uid && adminPending) });
  const dt = detail.data;
  // B78: until this date is read, the usual text, flyer, venue and price must not pass as this night's: no sheet opens.
  const known = !!dt;
  const venues = useVenueOptions();
  const venueId = oneDraft ? s.default_venue_id : dt?.venueId ?? s.default_venue_id;
  const flyer = festival ? s.default_cover_image_url : dt?.coverImageUrl ?? s.default_cover_image_url;
  const about = festival ? s.default_description : dt?.descriptionOverride ?? s.default_description;
  const gallery = festival ? ws.gallery ?? [] : dateGalleryOf(ws, dt ?? null) ?? [];
  const mine = !oneOff;
  // A festival has no "this date's own" flyer or description, so nothing to put back.
  const own = { flyer: mine && !festival && ownedKeys(date, 'flyer').length > 0, where: mine && ownedKeys(date, 'where').length > 0, about: mine && !festival && ownedKeys(date, 'about').length > 0 };

  const tagOf = useInviteTags(date.id, teachingIds(rows), !blocked);
  const idsOf = (r: DraftSession | undefined) => ({
    itemId: r?.original && typeof r.original.series_item_id === 'string' ? r.original.series_item_id : null,
    addedId: r?.original && typeof r.original.added_session_id === 'string' ? r.original.added_session_id : null,
  });
  const sessions = rows.map((r) => (flags.organiserMatchEventPage ? withInvited(formOf(r), idsOf(r), tagOf.invitedFor) : formOf(r)));
  const tagFor = (s: SessForm, p: { profileId: string; name: string }): string | null => {
    const r = rows[sessions.indexOf(s)];
    return tagOf(idsOf(r), p);
  };

  // Rooms (new look): the venue's rooms name a session's stored room. The date writer keeps a stored room as it is,
  // so the sheet shows every room but only the session's own room is enabled, with the reason beside the others.
  const venueRooms = useVenueRooms(flags.organiserMatchEventPage ? (venueId ?? null) : null);
  const roomList = roomsShown(venueRooms.data);
  const running = rows.filter((r) => !r.removed).length;
  const roomOf = (r: DraftSession | undefined): string | null => roomNameOf(roomList, r);
  const usualTree = seriesTree(ws);
  const left = useLeft();
  const noClass = useLeftWords('class');
  const leftFlyer = useLeftWords('flyer');
  const leftPay = useLeftWords('pay');
  const leftTickets = useLeftWords('tickets');
  const leftVenue = useLeftWords('where');
  /** What a missing venue or class on a draft must be saved to: the event, never this one date. */
  const venueToEvent = draft && (oneOff || !!leftVenue);
  /** A repeating draft that cannot go live without a flyer: the red chip saves the EVENT's flyer, and the sheet says every week. */
  const flyerToEvent = draft && !oneOff && !festival && !!leftFlyer;
  const flyerOnEvent = festival || flyerToEvent;
  // The check found no class on the event: either the red add button, or a card that is on this date only.
  const classMissing = !!noClass || left.places.some((p) => p.words === DATE_ONLY);
  const rowToEvent = (r: DraftSession | null): boolean => {
    if (!draft) return false;
    if (!r) return oneOff || classMissing;
    const it = itemOfRow(usualTree, r);
    // What a one-off's date changed or skipped is stored on the date, and is saved there.
    if (oneOff) return !isDateRow(r) || (!r.removed && !!it && (!it.start || it.start === it.end));
    return it ? !it.start || it.start === it.end : classMissing && !!addedIdOf(r);
  };
  const eventMode = oneOff ? 'oneOff' as const : 'usual' as const;
  const eventLabel = savedLabel(eventMode, long);
  const markOf = (i: number) => {
    const r = rows[i];
    return { room: roomOf(r), out: !!r?.removed, thisWeek: !!r && rowChanged(r, usualTree), problem: left.places.find((p) => p.key === `class:${i}`)?.words ?? null };
  };
  const toggleRunning = async (row: DraftSession) => {
    if (doneBusy.current || !row.original || blocked) return;
    doneBusy.current = true;
    try {
      const stored = original.find((r) => r.key === row.key);
      if (stored && (await save(original.map((r) => (r.key === row.key ? { ...r, removed: !stored.removed } : r))))) setEditing(null);
    } finally { doneBusy.current = false; }
  };

  const save = async (next: DraftSession[]): Promise<boolean> => {
    if (!prog.data) return false;
    const bad = validateProgramme(next).rows[0];
    if (bad) { setProblem(bad.message); return false; }
    const step: WriteStep = { part: V2.nightSessions, target: 'programme', id: date.id, version: prog.data.version, command: null, payload: buildPayload(next), order: 2 };
    const r = await onSave([step], [{ payload: buildPayload(original) }], V2.session.savedNight(long));
    setProblem(r.ok ? null : r.error);
    return r.ok;
  };
  /** A draft's class saved to the event. One that was on this date only is then taken off the date, so it is not there twice. */
  const saveToEvent = async (next: PTree, movedId: string | null = null): Promise<boolean> => {
    // The event takes a class with no end time; a start is still needed.
    const openEnd = new Set(allItems(next).filter((it) => it.start && !it.end).map((it) => it.key));
    const bad = validateTree(next, usualTree).find((p) => p.field !== 'times' || !openEnd.has(p.key));
    if (bad) { setProblem(bad.message); return false; }
    const command = programCommand(next, usualTree);
    if (!command) { setProblem(null); return true; }
    const step: WriteStep = { part: V2.nightSessions, target: 'series', id: s.id, version: s.version, command, order: 1 };
    const r = await onSave([step], [{ days: buildDays(usualTree) }], eventLabel, movedId ? { noUndo: true } : undefined);
    setProblem(r.ok ? null : r.error);
    if (!r.ok || !movedId) return r.ok;
    try {
      const now = await fetchOccurrenceProgramme(date.id);
      const left2 = toDraft(now.sessions, now.sessionPeople).map((x) => (addedIdOf(x) === movedId ? { ...x, removed: true } : x));
      const off = await onSave([{ part: V2.nightSessions, target: 'programme', id: date.id, version: now.version, command: null, payload: buildPayload(left2), order: 1 }], [], eventLabel, { noUndo: true });
      if (!off.ok) setProblem('Saved. This class may show twice: remove the old one.');
    } catch { setProblem('Saved. This class may show twice: remove the old one.'); }
    return true;
  };
  // The sheet stays open until the save returns ok, so typed input survives a failed save; an unchanged programme saves nothing.
  const onDone = async (row: DraftSession) => {
    if (doneBusy.current) return; // a second Done while the save is in flight sends nothing
    doneBusy.current = true;
    try { await onDoneNow(row); } finally { doneBusy.current = false; }
  };
  const onDoneNow = async (row: DraftSession) => {
    const was = editing?.row;
    if (rowToEvent(was ?? null)) {
      const movedId = was ? addedIdOf(was) : null;
      let full = row;
      if (movedId) { try { full = await withStoredRoom(date.id, row, viewerRole); } catch { setProblem('Not saved. Try again.'); return; } }
      if (await saveToEvent(programmeWith(usualTree, full), movedId)) setEditing(null);
      return;
    }
    const next = was ? original.map((r) => (r.key === was.key ? row : r)) : [...original, row];
    if (JSON.stringify(buildPayload(next)) === JSON.stringify(buildPayload(original))) { setProblem(null); setEditing(null); return; }
    if (await save(next)) setEditing(null);
  };
  const onRemove = async (row: DraftSession) => {
    if (!row.original) { setEditing(null); return; }
    // A class the check refuses is on the event: taking it off one date would leave it there.
    const item = (oneDraft && !isDateRow(row)) || rowToEvent(row) ? itemOfRow(usualTree, row) : null;
    if (item) { if (await saveToEvent(removeSession(usualTree, item.key))) setEditing(null); return; }
    if (await save(original.map((r) => (r.key === row.key ? { ...r, removed: true } : r)))) setEditing(null);
  };

  // S6 / S7: who holds a place is known before a venue change is sent, and an old flyer is asked about after it.
  const venueChange = useVenueChange();
  /** The flyer picker was opened to replace a hidden flyer: the first picture picked becomes the flyer. */
  const [newFlyer, setNewFlyer] = useState(false);
  const here = { occurrenceId: date.id };
  const askVenue = (to: string | null, picked?: PickedVenue, undo = true) => venueChange.ask({ target: here, venueId: to, fromId: venueId ?? null, picked, dateWords: shortDay(date.occurrence_date), undo });
  const flyerAsk = (fromId: string | null) => ({ target: here, fromId, onAdd: () => { setNewFlyer(true); setSheet('flyer'); }, onDone: (p: string | null) => { if (p) setProblem(p); } });
  const offerFlyer = () => { void venueChange.offerFlyer(flyerAsk(venueId ?? null)); };
  // Asked even when no flyer shows here: a hidden flyer can be missing from the date's own read.
  const hiddenFlyer = useHiddenFlyer(here, `${date.version}:${s.version}`, date.lifecycle_status !== 'cancelled' && date.occurrence_date >= today);

  const detailNow = () => dt ?? qc.fetchQuery({ queryKey: dateDetailQueryKey(date.id, uid), queryFn: () => fetchDateDetail(date.id, viewerRole) });
  const back = (fact: 'where' | 'about' | 'flyer', part: string) => async () => {
    setProblem(null);
    // The sheet has closed: a date that cannot be read says so on the page.
    let d: Awaited<ReturnType<typeof detailNow>>;
    try { d = await detailNow(); } catch { setProblem(NOT_SAVED_TEXT); return undefined; }
    const b = backToUsualStep(date, fact, d, part);
    if (!b) return undefined;
    if (fact === 'where') {
      const a = await askVenue(s.default_venue_id, undefined, !!b.before); // Undo is only promised when the toast has one
      if (a.go === false) return undefined;
    }
    const r = await onBack(b.step, b.before, V2.backToUsualFor(dateWords));
    if (fact === 'where' && (r as { ok?: unknown } | undefined)?.ok === true) offerFlyer();
    return r;
  };
  const back2 = (fact: 'price', part: string) => async () => {
    const b = backToUsualStep(date, fact, await detailNow(), part);
    return b ? onBack(b.step, b.before, V2.backToUsualFor(dateWords)) : undefined;
  };
  const saveVenue = async (id: string, picked?: PickedVenue) => {
    const a = await askVenue(id, picked);
    if (a.go === false) { setSheet(null); return { ok: true, error: null }; } // kept: the sheets close, nothing is sent
    try {
      const r = await saveVenueNow(id, picked);
      if (r.ok) offerFlyer();
      return r;
    } catch { return { ok: false, error: NOT_SAVED_TEXT }; } // a read failed: nothing was sent
  };
  /** "Undo the changes to this date" can take its venue off too: asked the same way. */
  const saveUndo: OnSave = async (steps, before, label, opts) => {
    if (steps.some((x) => 'venue_id' in (x.command?.payload ?? {}))) {
      const a = await askVenue(s.default_venue_id, undefined, false); // no Undo after this one
      if (a.go === false) return { ok: false, error: '', busy: true };
    }
    return onSave(steps, before, label, opts);
  };
  const saveVenueNow = async (id: string, picked?: PickedVenue) => {
    const d = await detailNow();
    if (venueToEvent) {
      const { city_id: city } = await venueOverridePatch(id, venueListFor(id, picked, venues.data));
      const oldCity = (s as unknown as { default_city_id?: string | null }).default_city_id ?? null;
      const steps: WriteStep[] = [{ part: V2.venue, target: 'series', id: s.id, version: s.version, command: upsertCommand({ name: s.name ?? '', default_venue_id: id, ...(city ? { default_city_id: city } : {}) }), order: 2, ...(d.venueOverride ? { together: true as const } : {}) }];
      const before: Record<string, unknown>[] = [{ name: s.name ?? '', default_venue_id: s.default_venue_id, ...(city ? { default_city_id: oldCity } : {}) }];
      // A venue an earlier save put on the date alone would hide the event's.
      if (d.venueOverride) {
        steps.unshift({ part: V2.venue, target: 'occurrence', id: date.id, version: date.version, command: { kind: 'occurrence.set_override', payload: await venueOverridePatch(null, venues.data) }, order: 1, together: true });
        before.unshift(await venueOverridePatch(d.venueOverride, venues.data));
      }
      const saved = await onSave(steps, before, eventLabel);
      if (saved.ok) setSheet(null);
      return saved;
    }
    const patch = await venueOverridePatch(id === s.default_venue_id ? null : id, venueListFor(id, picked, venues.data));
    const prev = await venueOverridePatch(d.venueOverride, venues.data);
    const step: WriteStep = { part: V2.venue, target: 'occurrence', id: date.id, version: date.version, command: { kind: 'occurrence.set_override', payload: patch }, order: 1 };
    const r = await onSave([step], [prev], savedLabel('night', dateWords));
    if (r.ok) setSheet(null);
    return r;
  };
  const saveAbout = async (value: string | null) => {
    setProblem(null);
    if (festival) {
      if (doneBusy.current) return; // a second tap while the save runs sends nothing
      doneBusy.current = true;
      try {
        const step: WriteStep = { part: V2.nightAbout, target: 'series', id: s.id, version: s.version, command: upsertCommand({ name: s.name ?? '', default_description: value }), order: 1 };
        const r = await onSave([step], [{ name: s.name ?? '', default_description: s.default_description }], savedLabel('oneOff', ''), { showFail: true });
        if (r.ok) setSheet(null);
      } finally { doneBusy.current = false; }
      return;
    }
    let d: Awaited<ReturnType<typeof detailNow>>;
    try { d = await detailNow(); } catch { setProblem(NOT_SAVED_TEXT); return; }
    const step: WriteStep = { part: V2.nightAbout, target: 'occurrence', id: date.id, version: date.version, command: { kind: 'occurrence.set_override', payload: { description: value } }, order: 1 };
    const r = await onSave([step], [{ description: d.descriptionOverride }], savedLabel('night', dateWords), { showFail: true });
    if (r.ok) setSheet(null);
  };
  const mustSave = async (steps: WriteStep[], before: Parameters<OnSave>[1], label: string) => {
    throwIfFailed(await onSave(steps, before, label));
  };
  const saveFlyer = (url: string | null, label: string) => saveBoth(url, null, label);
  // ONE save run for a flyer change, and for a flyer + gallery change (`next`): a second run would send the first run's old version and be refused.
  const saveBoth = async (url: string | null, next: string[] | null, label: string) => {
    setNewFlyer(false);
    if (flyerOnEvent) {
      const step: WriteStep = { part: V2.flyer, target: 'series', id: s.id, version: s.version, command: upsertCommand({ name: s.name ?? '', default_cover_image_url: url, ...(next ? { default_gallery: next } : {}) }), order: 1 };
      await mustSave([step], [{ name: s.name ?? '', default_cover_image_url: s.default_cover_image_url, ...(next ? { default_gallery: ws.gallery ?? [] } : {}) }], label);
      return;
    }
    const d = await detailNow();
    const patch = next ? dateGalleryPatch(ws, d, next) : null;
    const step: WriteStep = { part: V2.flyer, target: 'occurrence', id: date.id, version: date.version, command: { kind: 'occurrence.set_override', payload: { cover_image_url: url ?? '', ...(patch ?? {}) } }, order: 1 };
    const before = [{ cover_image_url: d.coverImageOverride, ...(patch ? { gallery: d.galleryOverride } : {}) }];
    // A one-off has no separate series flyer. A repeating event does: one night's flyer stays on that night, also when there is no usual flyer.
    if (oneOff) {
      const seriesStep: WriteStep = { part: V2.flyer, target: 'series', id: s.id, version: s.version, command: upsertCommand({ name: s.name ?? '', default_cover_image_url: url }), order: 2, together: true };
      await mustSave([{ ...step, together: true }, seriesStep], [...before, { name: s.name ?? '', default_cover_image_url: s.default_cover_image_url ?? null }], label);
      return;
    }
    await mustSave([step], before, label);
  };
  const saveUsualGallery = async (next: string[], label: string) => {
    const step: WriteStep = { part: V2.gallery, target: 'series', id: s.id, version: s.version, command: upsertCommand({ name: s.name ?? '', default_gallery: next }), order: 1 };
    await mustSave([step], [{ name: s.name ?? '', default_gallery: ws.gallery ?? [] }], label);
  };
  const saveGallery = async (next: string[], label: string) => {
    if (flyerOnEvent) { await saveUsualGallery(next, label); return; }
    const d = await detailNow();
    const patch = dateGalleryPatch(ws, d, next);
    if (!patch) return;
    const step: WriteStep = { part: V2.gallery, target: 'occurrence', id: date.id, version: date.version, command: { kind: 'occurrence.set_override', payload: patch }, order: 1 };
    await mustSave([step], [{ gallery: d.galleryOverride }], label);
  };

  const nightTypes = useSeriesTypes(ws.organiserIds?.[0], s.id, false, flags.waysInV2);
  const nightOnSale = (nightTypes.data ?? []).filter((t) => t.status === 'on_sale' && (t.occurrenceId == null || t.occurrenceId === date.id));
  const priceViaTickets = flags.waysInV2 && nightOnSale.length === 0;
  // "This night's price" with nothing on sale online: the small door price box. A course sold as a whole has no one-night price.
  const wholeCourse = Array.isArray(s.passes) && s.passes.some((p) => (p as { kind?: unknown } | null)?.kind === 'course');
  const doorOnly = priceViaTickets && !!nightTypes.data && !wholeCourse;
  const doorTicked = parsePayment(s.payment_methods).includes('door');
  const showNoDoor = flags.waysInV2 && !oneOff && doorTicked;
  const noDoor = noDoorOpt ?? dt?.noDoor === true;
  const flipNoDoor = async () => {
    const next = !noDoor;
    setNoDoorErr(false); setNoDoorOpt(next); setNoDoorPending(true);
    try {
      await setNightNoDoor(date.id, next);
      invalidatePublicEventCaches(qc);
      await qc.invalidateQueries({ queryKey: dateDetailQueryKey(date.id, uid) });
      // The read is the truth again. One that failed still holds the old answer, so the saved one stays shown.
      if (qc.getQueryData<{ noDoor?: boolean }>(dateDetailQueryKey(date.id, uid))?.noDoor === next) setNoDoorOpt(null);
    } catch (e) {
      const g = gated(e, () => 'x');
      setNoDoorOpt(!next); if (g !== null) { setNoDoorErr(true); onLateFail?.(date, V2.noDoor.failed); }
    } finally { setNoDoorPending(false); }
  };
  const [videoNote, setVideoNote] = useState(false);
  const [backOnId, setBackOnId] = useState<string | null>(null);
  const [undoneLocal, setUndoneId] = useState<string | null>(null);
  const undoneId = onUndone ? (undoneProp ?? null) : undoneLocal;
  // New look: a date is changed when it owns a fact or its programme differs from the series.
  const evp = flags.organiserMatchEventPage;
  const changed = evp && mine && date.lifecycle_status !== 'cancelled' && date.occurrence_date >= today && (ownsAnyFact(date) || (!!prog.data && programmeChanged(original, usualTree)));
  const showUndone = evp && undoneId === date.id && !changed;
  const slot = { ws, date, soldCount, onOpenTickets };

  // `wait`: its sheet needs this date's detail, still loading. After a failed read a tap stays allowed: Try again then opens it.
  const loading = !known && !detail.isError;
  const Chip = ({ id, label, onOpen, bad, place, wait }: { id: string; label: string; onOpen: () => void; bad?: string | null; place?: string; wait?: boolean }) => (
    <button type="button" className="nb-chip disabled:opacity-50" disabled={wait} data-testid={`nb-chip-${id}`} data-left={bad ? place : undefined} onClick={onOpen}>{bad ?? label}</button>
  );

  // The card at the top of one date of a repeating event or a course.
  const [moving, setMoving] = useState(false);
  const [working, setWorking] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const canChange = date.lifecycle_status === 'scheduled' && date.occurrence_date >= today && !['ended', 'cancelled', 'archived'].includes(s.lifecycle_status ?? '');
  const reread = () => {
    void qc.invalidateQueries({ queryKey: dateDetailQueryKey(date.id, uid) });
    void qc.invalidateQueries({ queryKey: occurrenceProgrammeQueryKey(date.id) });
  };
  /** One card save at a time; every one reads the date again after it. */
  const cardSave = async <T,>(run: () => Promise<T>, busyReply: T): Promise<T> => {
    if (doneBusy.current) return busyReply;
    doneBusy.current = true; setWorking(true); setProblem(null); setCopied(null);
    try { return await run(); } finally { doneBusy.current = false; setWorking(false); reread(); }
  };
  const booked = { guest_list: date.guest_list ?? 0, going: date.going ?? 0, tickets: date.tickets_sold ?? 0 };
  const total = booked.guest_list + booked.going + booked.tickets;
  const numbers = [date.tickets_sold, date.going, date.guest_list].every((n) => n === undefined) ? null : [
    booked.tickets ? `${booked.tickets} ${booked.tickets === 1 ? 'ticket' : 'tickets'} sold` : '', booked.going ? `${booked.going} going` : '', booked.guest_list ? `${booked.guest_list} on the guest list` : '',
  ].filter(Boolean);
  /** People on the date are shown, with who gets an email, before anything is sent; the server's own refusal is the net under it. */
  const sendMove = (to: string, acknowledge: boolean): Promise<MoveReply> => cardSave(async (): Promise<MoveReply> => {
    if (!acknowledge && total > 0) return { ok: false, error: null, people: { counts: { ...booked, total } } };
    const step: WriteStep = { part: V2.whenSheet.date, target: 'occurrence', id: date.id, version: date.version, command: moveDateCommand(to, acknowledge), order: 1 };
    const r = await onSave([step], [{ to_date: date.occurrence_date }], V2.whenSheet.saved, acknowledge ? { noUndo: true } : undefined);
    if (r.ok) { setMoving(false); return { ok: true, text: V2.whenSheet.saved }; }
    if (!acknowledge && isPeopleRefusal(r.raw?.text ?? r.error)) return { ok: false, error: null, people: { counts: peopleCountsOf({ message: r.raw?.text }) } };
    return { ok: false, error: r.busy ? null : wordsOf(r) };
  }, { ok: false, error: null });

  const venueName = (id: string | null | undefined) => (id ? venues.data?.find((v) => v.id === id)?.name ?? 'another venue' : 'not set');
  const priceWords = (raw: unknown) => { const p = ownerPassesFromStored(raw)?.[0]?.price; return p == null ? 'its own prices' : `\u00a3${p}`; };
  const span = (x: { start: string; end: string }) => [x.start, x.end].filter(Boolean).map((t) => t.slice(0, 5)).join('-') || 'no time';
  const timed = date.session_overrides_count > 0 ? original.flatMap((r) => {
    const it = r.removed || typeof r.original?.series_item_id !== 'string' ? null : itemOf(usualTree, `i:${r.original.series_item_id}`);
    return it && span(it) !== span(r) ? [{ now: span(r), was: span(it) }] : [];
  }) : [];
  const priceKeys = ownedKeys(date, 'price');
  const lines: (DateChange & { fact: 'where' | 'price' | 'flyer' | 'about' | 'time'; key?: string })[] = !dt ? [] : [
    ...(own.where ? [{ fact: 'where' as const, label: 'Venue', now: venueName(dt.venueId), was: venueName(s.default_venue_id) }] : []),
    ...(timed.length ? [{ fact: 'time' as const, label: 'Times', now: timed.map((t) => t.now).join(', '), was: timed.map((t) => t.was).join(', ') }] : []),
    ...(priceKeys.includes('passes') ? [{ fact: 'price' as const, key: 'passes', label: 'Price', now: priceWords(dt.passesOverride), was: s.passes ? priceWords(s.passes) : 'not set' }] : []),
    ...(priceKeys.includes('ticket_url') ? [{ fact: 'price' as const, key: 'ticket_url', label: 'Ticket link', now: 'its own', was: 'the usual one' }] : []),
    ...(own.flyer ? [{ fact: 'flyer' as const, label: 'Flyer', now: 'its own', was: 'the usual one' }] : []),
    ...(own.about ? [{ fact: 'about' as const, label: 'Description', now: 'its own', was: 'the usual one' }] : []),
  ];
  /** Sends only what the tapped line shows. The line is drawn from the saved date, so it goes only once the save is in. */
  const lineBack = (label: string) => cardSave(async () => {
    const line = lines.find((l) => l.label === label);
    if (!line) return;
    const { fact, key } = line;
    const b = fact === 'time' ? { step: { part: V2.nightSessions, target: 'occurrence' as const, id: date.id, version: date.version, command: resetTimeCommand(), order: 1 as const }, before: null }
      : backToUsualStep(key ? { ...date, override_keys: [key] } : date, fact, dt, V2.nightAbout);
    if (!b) return;
    if (fact === 'where') {
      const a = await askVenue(s.default_venue_id, undefined, !!b.before);
      if (a.go === false) { if (a.error) setProblem(a.error); return; }
    }
    const r = await onSave([b.step], [b.before], V2.backToUsualFor(dateWords), b.before ? undefined : { noUndo: true });
    if (!r.ok) { if (!r.busy) setProblem(wordsOf(r)); return; }
    if (fact === 'where') offerFlyer();
  }, undefined);

  /** Makes this date the same as another one. `shown` null: only reads, and says what would change. Both are read fresh each time, and
   *  a list other than the one shown asks again; so a second try after a part-done copy asks for, and sends, only what is left. */
  const copyFrom = (fromId: string, shown: string[] | null): Promise<CopyReply> => cardSave(async (): Promise<CopyReply> => {
    const stop = (text: string): CopyReply => ({ is: 'problem', text });
    const done: string[] = [];
    const failed = (left2: string[], why: string): CopyReply => ({ is: 'problem', text: done.length ? `Copied: ${done.join(', ')}. Not copied: ${left2.join(', ')}. ${why}` : why, again: true });
    let left2: string[] = [];
    try {
      const read = (id: string) => Promise.all([fetchDateDetail(id, viewerRole), fetchOccurrenceProgramme(id), fetchNightPrices(id)]);
      const [[src, srcProg, srcPrices], [to, toProg, toPrices]] = await Promise.all([read(fromId), read(date.id)]);
      if (!toProg.editable) return stop(notEditableCopy(toProg.notEditableReason));
      // "not_allowed" is also the answer for an event with no ticket types: nothing to copy there.
      if ([srcPrices, toPrices].some((p) => !p.ok && p.reason !== 'not_allowed')) return failed([], NOT_SENT);
      const facts = factsToCopy(src, to);
      const prices = pricesToCopy(srcPrices, toPrices);
      const was = buildPayload(draftsOf(toProg));
      const rowsNow = rowsLike(draftsOf(srcProg), draftsOf(toProg));
      const classes = JSON.stringify(buildPayload(rowsNow)) !== JSON.stringify(was);
      left2 = [...(prices.changes.length ? ['ticket prices'] : []), ...facts.words, ...(classes ? ['classes and times'] : [])];
      if (!left2.length) return stop('This date is already the same as that one.');
      if (prices.locked) return stop('Only the owner can change ticket prices, so nothing was copied.');
      const check = classes ? validateProgramme(rowsNow) : null;
      const bad = check?.rows[0]?.message ?? check?.programme[0];
      if (bad) return stop(bad);
      const venueMoves = 'venue_id' in facts.payload;
      // Without the venue's own row its city is not known, and the date would lose it.
      if (venueMoves && src.venueOverride && !venues.data?.some((v) => v.id === src.venueOverride)) return stop('Could not read the venue of that date. Nothing was copied. Try again.');
      if (!shown || shown.join() !== left2.join()) return { is: 'ask', words: left2 };
      if (venueMoves) {
        const a = await askVenue(src.venueOverride ?? s.default_venue_id, undefined, false);
        if (a.go === false) return a.error ? failed(left2, a.error) : { is: 'done' };
        Object.assign(facts.payload, await venueOverridePatch(src.venueOverride, venues.data));
      }
      if (prices.changes.length) {
        const sent = await setNightPrices(date.id, prices.changes);
        const bad2 = sent.find((p) => !p.ok);
        void qc.invalidateQueries({ queryKey: ticketKeys.all });
        if (bad2) { if (sent.some((p) => p.saved)) done.push('some ticket prices'); return failed(left2, bad2.lost ? NOT_SENT : NOT_SAVED_TEXT); }
        done.push(left2.shift()!);
      }
      const steps: WriteStep[] = [
        ...(facts.words.length ? [{ part: V2.nightAbout, target: 'occurrence' as const, id: date.id, version: to.version, command: { kind: 'occurrence.set_override' as const, payload: facts.payload }, order: 1 as const }] : []),
        ...(classes ? [{ part: V2.nightSessions, target: 'programme' as const, id: date.id, version: toProg.version, command: null, payload: buildPayload(rowsNow), order: 2 as const }] : []),
      ];
      const r = steps.length ? await onSave(steps, [], undefined, { noUndo: true, quiet: true }) : { ok: true, error: null };
      if (!r.ok) {
        if (facts.words.length && (r.landed ?? 0) > 0) done.push(...left2.splice(0, facts.words.length));
        return failed(left2, r.busy ? NOT_SAVED_TEXT : wordsOf(r));
      }
      setCopied(`Copied from ${shortDay(src.date)}: ${[...done, ...left2].join(', ')}.`);
      if (venueMoves) offerFlyer();
      return { is: 'done' };
    } catch (e) { return failed(left2, isNetworkFailure(e) ? NOT_SENT : commandErrorMessage(e)); }
  }, { is: 'problem', text: NOT_SAVED_TEXT, again: true });

  const ready = known && (!!prog.data || !!why);
  const cancelArea = <NightCancelled {...slot} onPutBack={() => setBackOnId(date.id)} busy={busy} reason={dt?.cancellationReason} onCancelNight={onCancelNight} onBringBack={onBringBack} />;
  const onCard = evp && mine && !festival;
  const card = onCard && (
    <DateCard label={dateWords} numbers={numbers} canChange={canChange} disabled={!ready || !!busy || working} note={copied} changes={lines}
      line={ready ? null : detail.isError || prog.isError ? 'This date did not load. Reload the page.' : 'Loading this date\u2026'}
      others={copySources(ws.dates.filter((d) => d.lifecycle_status !== 'cancelled'), date.id).map((d) => ({ id: d.id, label: fullDate(d.occurrence_date, today) }))}
      onMove={() => setMoving(true)} onBack={(l) => void lineBack(l)} onCopy={copyFrom}>
      {cancelArea}
    </DateCard>
  );
  // New look: a cancelled date shows only the cancelled block (and the buyers when tickets were sold).
  if (evp && date.lifecycle_status === 'cancelled') {
    const refundOn = flags.organiserRefundOnNight && flags.organiserTicketing && flags.organiserCancelRefund;
    return (
      <div className="nb-root" data-testid="night-body">
        {card || cancelArea}
        {refundOn && (oneOff
          // one-off: children also hold the one-off rows (name, date, music, organisers, end card), so they always stay
          ? <><R4NightRefund key={date.id} look="night" seriesId={s.id} occurrenceId={date.id} date={date.occurrence_date} />{soldCount > 0 && children}</>
          // weekly: the block replaces the Sold tiles when it draws; a manager, no paid order or loading keeps them as before,
          // and free orders on the date (server count) keep them under the block (the server lists only orders with money)
          : <R4NightRefund key={date.id} look="night" seriesId={s.id} occurrenceId={date.id} date={date.occurrence_date} fallback={soldCount > 0 ? children : null} />)}
        {!refundOn && soldCount > 0 && children}
      </div>
    );
  }
  return (
    <div className="nb-root" data-testid="night-body">
      {card}
      {hiddenFlyer && (
        <FlyerHiddenCard flyerUrl={hiddenFlyer} onAdd={() => venueChange.replaceFlyer(flyerAsk(null), hiddenFlyer)}
          onRight={() => { setProblem(null); void venueChange.flyerIsRight(here).then((p) => { if (p) setProblem(p); }); }} />
      )}
      {blocked && <p className="nb-why" data-testid="nb-why">{blocked}</p>}
      {flags.organiserMatchEventPage && backOnId === date.id && date.lifecycle_status !== 'cancelled' && <BackOnNote />}
      {changed && s.lifecycle_status === 'live' && <ChangedNote date={date} />}
      {showUndone && <UndoneNote date={date} />}
      {evp && savedId === date.id && s.lifecycle_status === 'live' && <SavedNote />}
      {videoNote && <div className="nb-note" data-testid="nb-video-note">{VID.onEvery}</div>}
      <NightTimeline sessions={sessions} disabled={!!blocked} onOpen={(i) => setEditing({ row: rows[i] })} mark={flags.organiserMatchEventPage ? markOf : undefined}
        person={(p, sf) => nightPerson(p, tagFor(sf, p))} />
      {!blocked && <button type="button" className="nb-add" data-testid="nb-add" data-left={noClass ? 'class' : undefined} disabled={!prog.data} onClick={() => setEditing({ row: null })}>{noClass ? `+ ${noClass}` : '+ Add a class or party'}</button>}
      {problem && <p className="nb-why" role="alert" data-testid="nb-problem">{problem}</p>}
      {!known && detail.isError && (
        <div data-testid="nb-load-fail">
          <p className="nb-why" role="alert">{DATE_COPY.loadError}</p>
          <button type="button" className="nb-link" onClick={() => void detail.refetch()}>Try again</button>
        </div>
      )}
      <div className="nb-chips" data-testid="nb-chips">
        <NightPlace {...slot} venueId={(venueToEvent ? (leftVenue ? null : s.default_venue_id) : venueId) ?? null} dateWords={dateWords} changed={own.where && !venueToEvent} mode={venueToEvent ? eventMode : 'night'} open={sheet === 'where' && (venueToEvent || known)} wait={loading && !venueToEvent}
          onOpen={() => setSheet('where')} onClose={() => setSheet(null)} onSave={saveVenue} onBack={back('where', V2.venue)} />
        <Chip id="tickets" label="Tickets" bad={leftPay ?? leftTickets} place={leftPay ? 'pay' : 'tickets'} wait={loading && !leftPay && !leftTickets && flags.organiserMatchSelling && !priceViaTickets} onOpen={() => ((leftPay || leftTickets) && left.fix?.(leftPay ? 'pay' : 'tickets') ? undefined : flags.organiserMatchSelling && !priceViaTickets ? setSheet('price') : onOpenTickets?.())} />
        <Chip id="flyer" label="Flyer" bad={leftFlyer} place="flyer" wait={!festival && loading} onOpen={() => setSheet('flyer')} />
        <NightVideo {...slot} flyer={flyer ?? null} gallery={gallery} dateWords={dateWords} changed={own.flyer} open={sheet === 'video' && (festival || known)} wait={loading && (evp || !festival)} ownGallery={dt ? dt.galleryOverride != null : null}
          onOpen={() => setSheet('video')} onClose={() => setSheet(null)} onFlyer={saveFlyer} onGallery={saveGallery} onBoth={saveBoth} onBackToUsual={back('flyer', V2.flyer)}
          onUsualGallery={saveUsualGallery} onVideoSaved={(w) => setVideoNote(w === 'added')} />
        <Chip id="about" label="Description" wait={!festival && loading} onOpen={() => { setProblem(null); setSheet('about'); }} />
      </div>
      {children}
      <div className="nb-quiet" data-testid="nb-quiet">
        <button type="button" className="nb-link" data-testid="nb-price" onClick={() => (priceViaTickets && wholeCourse ? onOpenTickets?.() : setSheet('price'))}>This night&rsquo;s price</button>
        {showNoDoor && (
          <>
            <button type="button" className="nb-link disabled:opacity-50" role="switch" aria-checked={noDoor} disabled={!known || busy || noDoorPending} data-testid="night-no-door" onClick={() => { void flipNoDoor(); }}>{V2.noDoor.label}</button>
            {noDoor && <p className="nb-why" data-testid="night-no-door-on">{V2.noDoor.on(dateWords)}</p>}
            {noDoorErr && <p className="nb-why" role="alert" data-testid="night-no-door-err">{V2.noDoor.failed}</p>}
          </>
        )}
      </div>
      {changed && !blocked && !ownsUnresettable(date) && canUndo(date, today, s.lifecycle_status) && <NightUndo ws={ws} date={date} onSave={saveUndo} onUndone={() => (onUndone ? onUndone(date.id) : setUndoneId(date.id))} />}
      {!onCard && cancelArea}
      {moving && (
        <MoveDateSheet today={today} current={date.occurrence_date} weekday={long.split(' ')[0]} taken={new Set(ws.dates.filter((d) => d.id !== date.id).map((d) => d.occurrence_date))}
          onSend={sendMove} onClose={() => setMoving(false)} />
      )}
      {after}
      {editing && (
        <SessionSheetV2 row={editing.row} count={flags.organiserMatchEventPage ? running : rows.length} ctx={rowToEvent(editing.row) ? 'usual' : 'night'} dayLabel={flags.organiserMatchEventPage ? shortDay(date.occurrence_date) : long}
          invite={{ occurrenceId: date.id, eventName: s.name ?? 'the event', dateLabel: long, canForwardItem: flags.organiserTeachersForward && !oneOff && laterNights(ws.dates, date, today).length > 0 }}
          notRunning={flags.organiserMatchEventPage && editing.row?.original && (!oneDraft || isDateRow(editing.row)) && !rowToEvent(editing.row) && !blocked ? { running: !editing.row.removed, dateLabel: shortDay(date.occurrence_date), onToggle: (r) => void toggleRunning(r) } : undefined}
          rooms={flags.organiserMatchEventPage && editing.row?.original && roomList.length ? { options: roomList.map((x) => x.name), value: roomOf(editing.row), onChange: () => undefined, fixedWhy: SES.roomKept } : undefined}
          endOptional={rowToEvent(editing.row)}
          onDone={(r) => void onDone(r)} onRemove={(r) => void onRemove(r)} onClose={() => { setProblem(null); setEditing(null); }} />
      )}
      {(editing || sheet === 'about') && problem && createPortal(<p className="nb-fail" style={sheet === 'about' ? { top: FAIL_TOP } : undefined} role="alert" data-testid="nb-fail">{problem}</p>, document.body)}
      {sheet === 'price' && known && (
        <NightPriceSheet doorOnly={doorOnly} ws={ws} date={date} detail={dt} weekly={!oneOff} long={fullDate(date.occurrence_date, today).replace(/ \d{4}$/, '')}
          day={fullDate(date.occurrence_date).split(' ')[0]} dateWords={dateWords} oneOff={oneOff} changed={mine && ownedKeys(date, 'price').length > 0} onSave={onSave}
          onBack={back2('price', V2.price)} onGoTickets={() => { setSheet(null); onOpenTickets?.(); }}
          onLink={() => { setSheet(null); onChangeLink?.(); }} onClose={() => setSheet(null)} />
      )}
      {sheet === 'about' && (festival || known) && (
        <AboutSheet current={about ?? ''} usual={festival ? null : s.default_description} mode={festival ? 'oneOff' : 'night'} dateWords={dateWords} changed={own.about} onSave={saveAbout} onBack={back('about', V2.nightAbout)} onClose={() => { setProblem(null); setSheet(null); }}
          facts={{ name: s.name ?? '', day: dateWords, start: dt?.start ?? undefined, end: dt?.end ?? undefined, venue: venues.data?.find((v) => v.id === venueId)?.name, music: ws.musicStyles ?? [], sessions: rows.filter((r) => !r.removed).map((r) => `${r.title || r.type} ${r.start.slice(0, 5)}${r.end ? `-${r.end.slice(0, 5)}` : ''}`) }} />
      )}
      {sheet === 'flyer' && (festival || known) && (
        <FlyerSheet seriesId={s.id} flyer={newFlyer ? null : (flyerToEvent ? s.default_cover_image_url : flyer) ?? null} gallery={flyerToEvent ? ws.gallery ?? [] : gallery} mode={festival ? 'oneOff' : flyerToEvent ? 'usual' : 'night'}
          dateWords={flyerToEvent ? fullDate(date.occurrence_date).split(' ')[0] : dateWords} onFailed={newFlyer ? () => { setNewFlyer(false); setSheet(null); venueChange.flyerFailed(); } : undefined}
          dayName={fullDate(date.occurrence_date).split(' ')[0]} changed={own.flyer && !flyerToEvent} onFlyer={saveFlyer} onGallery={saveGallery} onBoth={saveBoth} onBackToUsual={back('flyer', V2.flyer)} onClose={() => { setNewFlyer(false); setSheet(null); }} />
      )}
      {venueChange.node}
    </div>
  );
}
