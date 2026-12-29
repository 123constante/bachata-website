import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { LiveAgainSheet, type LiveAgainRow } from '@/modules/organiser/p3/v2/LiveAgainSheet';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useInRouterContext, useNavigate, useSearchParams } from 'react-router-dom';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { fetchOrganiserPages } from '@/modules/organiser/events/programmeSeriesApi';
import { fullDate } from '@/modules/organiser/shared/dateWords';
import { useVenueOptions } from '@/modules/organiser/shared/publicVenues';
import { venueOverridePatch } from '@/modules/organiser/dates/venueOverride';

import { upsertCommand } from '@/modules/organiser/shared/seriesCommands';
import { V2 } from '@/modules/organiser/p3/v2/copy';
import { useSeriesTypes, useSummary } from '@/modules/organiser/p3/tickets/data';
import type { WriteStep } from '@/modules/organiser/p3/v2/editorModel';
import { NOT_SAVED_TEXT, throwIfFailed } from '@/modules/organiser/p3/v2/saveNow';
import { Fact, aboutShort, priceLabel, waysInLabel } from '@/modules/organiser/p3/v2/Facts';
import { flags } from '@/lib/featureFlags';
import { ProgSheet, type OnSave } from '@/modules/organiser/p3/v2/WhenSheet';
import { SessionSheetV2 } from '@/modules/organiser/p3/v2/SessionSheetV2';
import { allItems, buildDays, programCommand, removeSession, validateTree, type PTree } from '@/modules/organiser/events/programmeSeriesModel';
import { roomNameOf, roomsShown, seriesTree, useVenueRooms } from '@/modules/organiser/p3/data/sessions';
import { type DraftSession } from '@/modules/organiser/shared/programmeModel';
import { VenueFind } from '@/modules/organiser/p3/v2/VenueFind';
import { ownVenueSteps, useVenueChange, type PickedVenue } from '@/modules/organiser/p3/v2/VenueChange';
import { WhereSheet, savedLabel, venueListFor } from '@/modules/organiser/p3/v2/WhereSheet';
import { AboutSheet } from '@/modules/organiser/p3/v2/AboutSheet';
import { FlyerSheet } from '@/modules/organiser/p3/v2/FlyerSheet';
import { VideoSheet } from '@/modules/organiser/p3/v2/VideoSheet';
import { NameSheet } from '@/modules/organiser/p3/v2/NameSheet';
import { renameSteps } from '@/modules/organiser/p3/v2/renameSteps';
import { MusicSheet } from '@/modules/organiser/p3/v2/MusicSheet';
import { OrgSheet } from '@/modules/organiser/p3/v2/OrgSheet';
import { RepeatSheetV2, type RepeatPattern } from '@/modules/organiser/p3/v2/RepeatSheetV2';
import { repeatCommand } from '@/modules/organiser/p3/v2/useRepeatDryRun';
import { WEEKDAY_NAMES } from '@/modules/organiser/shared/dateWords';
import type { OwnerCommand } from '@/modules/organiser/shared/seriesCommands';
import { londonTodayKey, weekdayOfKey } from '@/lib/londonDate';
import { ownerWeeklyRule } from '@/modules/organiser/shared/eventState';
import { doorPriceOf } from '@/modules/organiser/p3/v2/payMode';
import { ownerPassesFromStored, lifecycleCommand } from '@/modules/organiser/shared/seriesCommands';
import { isResumeFallback, resumeRunCommand } from '@/modules/organiser/shared/resumeRun';
import { endRunCommand, tonightDate } from '@/modules/organiser/events/eventModel';
import { EventStatus, type StatusResult } from '@/modules/organiser/p3/v2/useEventStatus';
import { allNightsCancelled as allCancelled, PAUSED_CARD, partialNightsWords, seriesRuleDay } from '@/modules/organiser/p3/v2/eventStatusModel';
import { PausedCard, pausedCardShows } from '@/modules/organiser/p3/v2/PausedCard';
import { EndCard, offStatusWord, type LifeState } from '@/modules/organiser/p3/v2/EndCard';
import { REPEAT_SHAPE_COPY, repeatShape } from '@/modules/organiser/p3/model/repeat';
import { DRAFT_PILL, DraftNote, GoLiveBar, goLiveFixParam, isDraftEvent } from '@/modules/organiser/p3/v2/GoLiveBar';
import { goLiveFixOn, type V2FixTarget } from '@/modules/organiser/p3/v2/goLiveFixV2';
import { StatusSheet, CancelEventSheetV2, type TodayAnswer } from '@/modules/organiser/p3/v2/StatusSheets';
import { cancelCommand, uncancelCommand } from '@/modules/organiser/shared/seriesCommands';
import { upcomingOf, organisersPayload } from '@/modules/organiser/p3/v2/editorModel';
import { dateDetailQueryKey, fetchDateDetail, fetchDateDetailBatched } from '@/modules/organiser/shared/selfServeApi';
import { formOf, nightPerson, programmeWith, seriesRows, teachingIds, useInviteTags, withInvited } from '@/modules/organiser/p3/v2/NightBody';
import { SavedNote } from '@/modules/organiser/p3/v2/NightChanged';
import { SES } from '@/modules/organiser/p3/v2/copySession';
import { EveryShell } from '@/modules/organiser/p3/v2/EveryShell';
import { dateWords } from '@/modules/organiser/p3/v2/whenModel';
import type { OwnVenueDate } from '@/modules/organiser/p3/data/venueChange';
import { useLeft, useMarkedParts } from '@/modules/organiser/p3/v2/leftMarks';
import type { PlaceKey } from '@/modules/organiser/p3/v2/whatsLeft';

const E = V2.every;
/** The parts of the every view a missing thing is fixed in. The rows mark themselves (FactRow). */
const PARTS: Readonly<Record<string, PlaceKey>> = { 'nb-add': 'class', 'nb-chip-venue': 'where', 'nb-chip-flyer': 'flyer' };

/** One raised one-line row (prototype factLn): label left, bold value (one line, ellipsis), a chevron. Tap does nothing when `onOpen` is absent (pending slice). */
function Line({ id, label, value, onOpen }: { id: string; label: string; value: ReactNode; onOpen?: () => void }) {
  return (
    <div className="fwrap" data-testid={`row-${id}`}>
      <button type="button" className="fbtn ln" onClick={() => onOpen?.()}>
        <span className="lt">{label}</span>
        <span className="lv"><b>{value}</b></span>
        <span className="fgo">&rsaquo;</span>
      </button>
    </div>
  );
}

type SeriesBits = { default_city_id?: string | null; default_cover_image_url: string | null };

/**
 * The "Every <day>" tab (flag organiserEditorV2): what dancers see every <day>, then the About group. Every write is
 * a series.upsert carrying `name`. Music / Organisers / Repeats / When / Price taps are PENDING later slices.
 */
/** Reads `?fix=<target>` once (Router only): opens that sheet, then drops the param and keeps the rest. */
function FixParamOpener({ open }: { open: (t: string) => void }) {
  const [params, setParams] = useSearchParams();
  const fix = params.get(goLiveFixParam);
  useEffect(() => {
    if (!fix) return;
    open(fix);
    setParams((p) => { const n = new URLSearchParams(p); n.delete(goLiveFixParam); return n; }, { replace: true, preventScrollReset: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fix]);
  return null;
}

/** Opens one date's own tab, where "Cancel this date" is (Router only). */
export function OpenNight({ id, onOpened }: { id: string; onOpened: () => void }) {
  const [, setParams] = useSearchParams();
  useEffect(() => {
    setParams((p) => { const n = new URLSearchParams(p); n.set('night', id); n.delete('tab'); return n; });
    onOpened();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  return null;
}

/** The old settings screen's ways out: add a date, details and prices (not for a weekly event), all dates, history. */
export function EventLinks({ seriesId, onAddDate, settings }: { seriesId: string; onAddDate?: () => void; settings?: boolean }) {
  const navigate = useNavigate();
  return (
    <div className="nb-chips" data-testid="every-links">
      {onAddDate && <button type="button" className="nb-chip" data-testid="every-link-add-date" onClick={onAddDate}>Add a date</button>}
      {settings && <button type="button" className="nb-chip" data-testid="every-details" onClick={() => navigate(P3_PATHS.eventDetails(seriesId))}>Details</button>}
      {settings && <button type="button" className="nb-chip" data-testid="every-prices" onClick={() => navigate(P3_PATHS.eventPrices(seriesId))}>Prices</button>}
      <button type="button" className="nb-chip" data-testid="every-all-dates" onClick={() => navigate(P3_PATHS.eventDates(seriesId))}>All dates</button>
      <button type="button" className="nb-chip" data-testid="every-history" onClick={() => navigate(P3_PATHS.eventHistory(seriesId))}>History</button>
    </div>
  );
}

export function EveryBody({ ws, day, oneOff = false, saveNow, busy, onOpenTickets, onOpenDates, pauseParam, onPauseParamUsed, coursePrice, onOpenPrice }: { /** A course: the Price box shows the course's own two lines (priceBoxWords in CoursePricePage). */ coursePrice?: { m: string; s: string }; /** A course: what the Price box opens; everything else about tickets still opens Tickets. */ onOpenPrice?: () => void; ws: EventWorkspace; day: string; /** A one-off draft with no date to show: the same boxes, in one-event words, with a Date row in place of Repeats. */ oneOff?: boolean; saveNow: OnSave; busy?: boolean; onOpenTickets?: () => void; onOpenDates?: () => void; pauseParam?: 'keep' | 'pushback' | null; onPauseParamUsed?: () => void }) {
  const uid = useAuth().user?.id;
  const s = ws.series;
  const inRouter = useInRouterContext();
  const [sheet, setSheet] = useState<'where' | 'about' | 'flyer' | 'name' | 'music' | 'orgs' | 'repeats' | 'pause' | 'end' | 'cancel' | 'prog' | 'video' | null>(null);
  const [editing, setEditing] = useState<{ row: DraftSession | null } | null>(null);
  const progBusy = useRef(false);
  const [progProblem, setProgProblem] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [toNight, setToNight] = useState<string | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);
  const venues = useVenueOptions();
  const orgIds = ws.organiserIds ?? [];
  // Cancelling the event cancels every coming night, so the buyer warning counts every type of the event (same reads as EditorV2).
  const soldTypes = useSeriesTypes(orgIds[0], s.id, true);
  const soldSummary = useSummary(orgIds[0], true);
  const waysPrice = flags.waysInV2 ? waysInLabel({ onSaleTypes: (soldTypes.data ?? []).filter((t) => t.status === 'on_sale'), paymentMethods: s.payment_methods ?? null, link: s.default_ticket_url ?? null }) : null;
  const soldRefused = soldSummary.isSuccess && !soldSummary.data.ok;
  const soldState: 'loading' | 'error' | 'ready' = !orgIds[0] || soldTypes.isError || soldSummary.isError || soldRefused ? 'error'
    : soldTypes.isSuccess && soldSummary.isSuccess ? 'ready' : 'loading';
  const soldCount = soldState === 'ready' && soldSummary.data?.ok
    ? (soldTypes.data ?? []).reduce((n, t) => n + (soldSummary.data.types.find((x) => x.id === t.id)?.ticketsSold ?? 0), 0) : 0;
  const retrySold = () => { void soldTypes.refetch(); void soldSummary.refetch(); };
  const pages = useQuery({ queryKey: ['org-organiser-pages', ...orgIds], queryFn: () => fetchOrganiserPages(orgIds), enabled: orgIds.length > 0 });
  const venue = venues.data?.find((v) => v.id === s.default_venue_id);
  const mode = oneOff ? 'oneOff' as const : 'usual' as const;
  const label = savedLabel(mode, day);
  const comingNights = upcomingOf(ws.dates ?? [], londonTodayKey());
  /** The nights Cancel every <day> cancels; the status link reads the same rows. */
  const cancellableNights = comingNights.filter((x) => x.lifecycle_status !== 'cancelled');
  const allNightsCancelled = allCancelled(comingNights);
  const cancelled = s.lifecycle_status === 'cancelled' || allNightsCancelled;
  const firstCancelled = allNightsCancelled ? comingNights[0] : null;
  const reasonQ = useQuery({ queryKey: dateDetailQueryKey(firstCancelled?.id ?? '', uid), queryFn: () => fetchDateDetail(firstCancelled!.id), enabled: !!firstCancelled });
  /** "Which events?" is open: the coming dates still cancelled (today counts), each with its own cancel reason. */
  const [pick, setPick] = useState<{ busy: boolean; error: string | null; partial: boolean } | null>(null);
  const pickNights = pick ? comingNights.filter((x) => x.lifecycle_status === 'cancelled') : [];
  const pickReasons = useQueries({ queries: pickNights.map((x) => ({ queryKey: dateDetailQueryKey(x.id, uid), queryFn: () => fetchDateDetailBatched(x.id) })) });
  const pickRows: LiveAgainRow[] = pickNights.map((x, i) => {
    const q = pickReasons[i];
    // a re-read counts as reading (the stored reason may be old); a paused one (no signal) as unread, so the button is never stuck
    return { id: x.id, date: x.occurrence_date, reason: q.isFetching ? { state: 'pending', text: null } : q.isError || q.isPending || q.fetchStatus === 'paused' ? { state: 'error', text: null } : { state: 'ok', text: q.data?.cancellationReason ?? null } };
  });
  // nothing left to bring back (it came back elsewhere, or the reply was lost): forget the sheet, or a later cancel reopens it
  const pickGone = !!pick && !pick.busy && !pickNights.length;
  useEffect(() => { if (pickGone) setPick(null); }, [pickGone]);
  const status = s.lifecycle_status === 'paused' ? 'paused' : s.lifecycle_status === 'ended' ? 'ended' : 'live';
  const draft = isDraftEvent(ws);
  const newStatus = flags.organiserMatchEventPage;
  const left = useLeft();
  const leftWords = (key: PlaceKey) => left.places.find((p) => p.key === key)?.words;
  const parts = useMarkedParts({ ...PARTS, 'nb-chip-tickets': leftWords('pay') ? 'pay' : 'tickets' });
  /** The bar stays for one more step after the event goes live, to say so. */
  const [wasDraft] = useState(draft);
  /** The six sheets this tab owns, by go-live target. Returns false for any other target. */
  const openLocalFix = (t: string): boolean => {
    if (t === 'where' || t === 'about' || t === 'flyer' || t === 'name' || t === 'orgs') { setSheet(t); return true; }
    // New page: straight to the class that needs something, or a new one.
    if (t === 'prog' && newStatus) { setProgProblem(null); setEditing({ row: sortedRows.find((_, i) => left.places.some((p) => p.key === `class:${i}`)) ?? null }); return true; }
    if (t === 'prog') { setProgProblem(null); setSheet('prog'); return true; }
    return false;
  };
  const openFix = (t: V2FixTarget): boolean => {
    if ((t === 'tickets' || t === 'pay' || t === 'dates') && left.fix?.(t)) return true;
    if (t === 'tickets') { onOpenTickets?.(); return true; }
    if (t === 'dates') { if (!onOpenDates) return false; onOpenDates(); return true; }
    return openLocalFix(t);
  };
  const offWord = offStatusWord(s.lifecycle_status);
  const pill = draft ? <span className="pill off" data-testid="draft-pill">{DRAFT_PILL}</span> : offWord ? <span className="pill off" data-testid="status-pill">{offWord}</span> : cancelled ? <span className="pill x">{V2.tagCancelled}</span>
    : <span className={status === 'live' ? 'pill' : 'pill off'}>{status === 'live' ? V2.statusLive : status === 'paused' ? V2.statusPaused : V2.statusEnded}</span>;
  const flyer = s.default_cover_image_url;
  const hm = (t: string | null | undefined) => (t ? t.slice(0, 5) : '');
  // An event has no start time of its own: the time shown is the first session's start and end.
  const firstSession = allItems(seriesTree(ws)).filter((it) => it.start).sort((a, b) => a.start.localeCompare(b.start))[0];
  const start = hm(firstSession?.start);
  const endAt = hm(firstSession?.end);
  const passes = ownerPassesFromStored(s.passes) ?? [];
  const link = s.default_ticket_url;
  const prices = passes.map((p) => p.price).filter((p): p is number => typeof p === 'number' && p > 0);
  const price = priceLabel({ link, doorPrice: !link && doorPriceOf(s.passes) != null ? String(doorPriceOf(s.passes)) : null, ticketCount: 0, minPrice: prices.length ? Math.min(...prices) : null });
  const name = s.name ?? '';
  const music = (ws.musicStyles ?? []).length ? ws.musicStyles.join(', ') : E.noneYet;
  const noRule = s.recurrence_rule == null;
  const onceShape = noRule && repeatShape({ format: s.format, rule: null, dates: [] }).from === 'once';
  // An ended weekly series keeps no stored rule: new page reads the weekly wording it had, not "custom dates".
  const endedWeekly = newStatus && noRule && !onceShape && s.lifecycle_status === 'ended';
  const repeatsWord = noRule && !endedWeekly ? (onceShape ? REPEAT_SHAPE_COPY.once : E.repeatsCustom) : null;
  const words = dateWords(ws, londonTodayKey());
  const repeats = words ? words.value : repeatsWord ? repeatsWord : ws.endedOn ? E.repeatsEnds(day, fullDate(ws.endedOn, londonTodayKey())) : E.repeatsNoEnd(day);
  const orgs = orgIds.length === 0 ? E.noneYet : pages.data?.length ? pages.data.map((p) => p.name).join(', ') : E.organisersN(orgIds.length);

  /** `ownLine`: the sheet shows a failed save itself; otherwise the editor's error bar does. */
  const send = async (part: string, payload: Record<string, unknown>, before: Record<string, unknown>, ownLine = false) => {
    const step: WriteStep = { part, target: 'series', id: s.id, version: s.version, command: upsertCommand({ name: s.name ?? '', ...payload }), order: 1 };
    const r = await saveNow([step], [{ name: s.name ?? '', ...before }], label, ownLine ? undefined : { showFail: true });
    if (r.ok) setSheet(null);
    return r;
  };
  const venueChange = useVenueChange();
  /** The flyer picker was opened to replace a hidden flyer: the first picture picked becomes the flyer. */
  const [newFlyer, setNewFlyer] = useState(false);
  const saveVenue = async (id: string, picked?: PickedVenue) => {
    const a = await venueChange.ask({ target: { seriesId: s.id }, venueId: id, fromId: s.default_venue_id ?? null, picked, dateWords: oneOff ? 'this event' : `every ${day}`, every: oneOff ? undefined : ws, undo: true });
    if (a.go === false) {
      if (a.error) return { ok: false, error: a.error };
      setSheet(null); // kept: the sheets close, nothing is sent
      return { ok: true, error: null };
    }
    const r = await sendVenue(id, picked, a.move);
    if (r.ok) {
      void venueChange.offerFlyer({ target: { seriesId: s.id }, fromId: s.default_venue_id ?? null, onAdd: () => { setNewFlyer(true); setSheet('flyer'); }, onDone: (p) => { if (p) setFlyerProblem(p); } });
    }
    return r;
  };
  const [flyerProblem, setFlyerProblem] = useState<string | null>(null);
  const sendVenue = async (id: string, picked: PickedVenue | undefined, move: readonly OwnVenueDate[]) => {
    // A just-added or nearby venue is not in the cached list yet: its city comes with the pick, never a silent null.
    const patch = await venueOverridePatch(id, venueListFor(id, picked, venues.data));
    const city = patch.city_id;
    const oldCity = (s as unknown as SeriesBits).default_city_id ?? null;
    if (move.length) {
      // the event and its dates in ONE all-or-nothing call; Undo gives each date its own venue back
      const own = await ownVenueSteps(move, V2.venue, venues.data);
      const step: WriteStep = { part: V2.venue, target: 'series', id: s.id, version: s.version, command: upsertCommand({ name: s.name ?? '', default_venue_id: id, ...(city ? { default_city_id: city } : {}) }), order: 0, together: true };
      const r = await saveNow([step, ...own.steps], [{ name: s.name ?? '', default_venue_id: s.default_venue_id, ...(city ? { default_city_id: oldCity } : {}) }, ...own.before], label);
      if (r.ok) setSheet(null);
      return r;
    }
    // The result goes back to the sheet, which shows it. The old WhereSheet does so only for a new or nearby venue.
    return send(V2.venue, { default_venue_id: id, ...(city ? { default_city_id: city } : {}) }, { default_venue_id: s.default_venue_id, ...(city ? { default_city_id: oldCity } : {}) }, flags.organiserMatchEventPage || !!picked);
  };
  const saveAbout = async (value: string | null) => { await send(V2.nightAbout, { default_description: value }, { default_description: s.default_description ?? null }); };
  const saveName = async (v: string) => {
    const plan = renameSteps(ws, v, E.name);
    const r = await saveNow(plan.steps, plan.before, label); // the name sheet shows a failed save itself
    if (r.ok) setSheet(null);
    return r;
  };
  const saveMusic = async (styles: string[]) => { await send(E.music, { default_music_styles: styles }, { default_music_styles: ws.musicStyles ?? [] }); };
  // Organisers is not closed mid-save (its answer has to be seen), and a second tap sends nothing.
  const savingOrgs = useRef(false);
  const saveOrgs = async (command: OwnerCommand, _ids: string[], ownLine = false) => {
    if (savingOrgs.current) return;
    savingOrgs.current = true;
    try {
      const step: WriteStep = { part: E.organisers, target: 'series', id: s.id, version: s.version, command, order: 1 };
      const r = await saveNow([step], [organisersPayload(ws.organiserIds)], label, ownLine ? { ranNothing: (raw) => !raw.network } : { showFail: true });
      if (r.ok) setSheet(null);
      return r;
    } finally { savingOrgs.current = false; }
  };
  const ruleDay = seriesRuleDay(s, day);
  const saveRepeat = async (wd: number, end: string | null, pattern?: RepeatPattern) => {
    const command = repeatCommand(s.recurrence_rule, { ...pattern, day: wd, end });
    const step: WriteStep = { part: E.repeats, target: 'series', id: s.id, version: s.version, command, order: 1 };
    const old = s.recurrence_rule && typeof s.recurrence_rule === 'object' ? { ...(s.recurrence_rule as Record<string, unknown>) } : {};
    // with a pattern the sheet shows a failed save itself
    const r = await saveNow([step], [old], 'Saved', pattern ? { ranNothing: (raw) => !raw.network } : { showFail: true });
    if (r.ok) setSheet(null);
    return r;
  };
  const progTree = seriesTree(ws);
  const progRows = seriesRows(progTree);
  // New page (flag on): the usual programme as a timeline; tags come from the next coming night that is not cancelled (no night = no tags).
  const sortedRows = [...progRows].sort((a, b) => a.start.localeCompare(b.start));
  const tagOf = useInviteTags(cancellableNights[0]?.id ?? null, teachingIds(progRows), newStatus);
  const idsOf = (r: DraftSession | undefined) => { const raw = r?.original as { id?: unknown } | undefined | null; return { itemId: typeof raw?.id === 'string' ? raw.id : null, addedId: null }; };
  // Invited teachers who are not in the class yet show as a pill too; only invites for every date (forward).
  const shellSessions = sortedRows.map((r) => (flags.organiserMatchEventPage ? withInvited(formOf(r), idsOf(r), tagOf.invitedFor, true) : formOf(r)));
  const [savedNote, setSavedNote] = useState(false);
  // Room names on the timeline (new look): same rule as the night tab (2 or more rooms, named by the stored venue_room_id).
  const everyRooms = roomsShown(useVenueRooms(flags.organiserMatchEventPage ? (s.default_venue_id ?? null) : null).data);
  const markOf = (i: number) => ({ room: roomNameOf(everyRooms, sortedRows[i]), problem: leftWords(`class:${i}`) ?? null });
  /** Usual-week programme: one series.set_program with the whole programme; Undo puts the old days back. */
  const saveProg = async (next: PTree, label2: string): Promise<boolean> => {
    const bad = validateTree(next, progTree)[0];
    if (bad) { setProgProblem(bad.message); return false; }
    const command = programCommand(next, progTree);
    if (!command) return false;
    const step: WriteStep = { part: V2.nightSessions, target: 'series', id: s.id, version: s.version, command, order: 1 };
    const r = await saveNow([step], [{ days: buildDays(progTree) }], label2);
    setProgProblem(r.ok ? null : r.error);
    return r.ok;
  };
  /** `keep`: the session sheet stays open until the save returns ok (new page), so typed input survives a failed save. */
  const progDone = (row: DraftSession, keep = false) => {
    if (!keep) setEditing(null);
    if (keep && progBusy.current) return; // a second Done while the save is in flight sends nothing
    const save2 = (t: PTree) => {
      // An untouched session sends no command: just close the sheet.
      if (keep && JSON.stringify(buildDays(t)) === JSON.stringify(buildDays(progTree))) { setProgProblem(null); setEditing(null); return; }
      if (keep) progBusy.current = true;
      void saveProg(t, label).then((ok) => { if (keep && ok) { setEditing(null); setSavedNote(true); } }).finally(() => { progBusy.current = false; });
    };
    save2(programmeWith(progTree, row));
  };
  const progRemove = (row: DraftSession, keep = false) => {
    if (!keep || !row.original) setEditing(null);
    if (!row.original) return;
    if (keep && progBusy.current) return; // a second Remove while a save is in flight sends nothing
    if (keep) progBusy.current = true;
    void saveProg(removeSession(progTree, row.key), label).then((ok) => { if (ok) { if (keep) { setEditing(null); setSavedNote(true); } setSheet(null); } }).finally(() => { progBusy.current = false; });
  };
  const life: LifeState = s.lifecycle_status === 'archived' ? 'Archived' : s.lifecycle_status === 'rejected' ? 'Rejected' : cancelled ? 'Cancelled' : status === 'paused' ? 'Paused' : status === 'ended' ? 'Ended' : 'Live';
  const nightStep = (d: { id: string; version: number }, command: OwnerCommand): WriteStep => ({ part: E.toastCancelled, target: 'occurrence', id: d.id, version: d.version, command, order: 1 });
  // Cancelling the whole course: the server must not add an extra class at the end for each one (also on Undo).
  const noExtra = s.format === 'course' ? (false as const) : undefined;
  const cancelBefore = (reason: string) => ({ cancelled: true, reason, ...(noExtra === false ? { extra: noExtra } : {}) });
  /** Cancel the event: one occurrence.cancel per coming night that is not already cancelled; one save, no Undo. */
  const cancelEventDo = async (reason: string): Promise<StatusResult> => {
    setStatusError(null);
    const steps = cancellableNights.map((x) => nightStep(x, cancelCommand(reason, noExtra)));
    const r = await saveNow(steps, [], E.toastCancelled, { noUndo: true });
    if (r.ok) { setSheet(null); return r; }
    // The daily change cap can stop it part-way: say how many nights went through (the page refetches, so it shows the real state).
    const words = partialNightsWords(r, 'cancelled') ?? r.error ?? 'Not saved. Try again.';
    setStatusError(words);
    return { ok: false, error: words };
  };
  /** Make it live again when every coming night is cancelled: uncancel each one; Undo when inverseOf supports it. */
  const reviving = useRef(false);
  /** An ENDED series: series.resume_run puts the weekly rule back (set_lifecycle live would not). No Undo. If the server has no rule to resume, fall back to set_lifecycle live. */
  const resumeEnded = async () => {
    if (reviving.current) return;
    reviving.current = true;
    setLiveError(null);
    try {
      const step = (command: OwnerCommand): WriteStep => ({ part: E.toastLive, target: 'series', id: s.id, version: s.version, command, order: 1 });
      let r = await saveNow([step(resumeRunCommand())], [], E.toastLive, { noUndo: true });
      if (!r.ok && isResumeFallback(r.error)) r = await saveNow([step(lifecycleCommand('live'))], [{ to: 'ended' }], E.toastLive);
      if (!r.ok) setLiveError(r.error ?? 'Not saved. Try again.');
    } finally { reviving.current = false; }
  };
  /** pause-until W3: Resume now on the paused card: one set_lifecycle live (the server clears the back date). */
  const [resuming, setResuming] = useState(false);
  const resumeNow = async () => {
    if (resuming) return;
    setResuming(true);
    setLiveError(null);
    try {
      const step: WriteStep = { part: E.toastLive, target: 'series', id: s.id, version: s.version, command: lifecycleCommand('live'), order: 1 };
      const r = await saveNow([step], [], E.toastLive, { noUndo: true });
      if (!r.ok) setLiveError(r.error ?? 'Not saved. Try again.');
    } finally { setResuming(false); }
  };
  const pausedCardOn = pausedCardShows(ws, londonTodayKey(), !!flags.pauseUntil);
  /** Page-level words that outlive the card (it unmounts when the refresh shows the event is live). */
  const [pausedNote, setPausedNote] = useState<string | null>(null);
  const liveAgain = async () => {
    if (s.lifecycle_status === 'ended') { await resumeEnded(); return; }
    const nights = comingNights.filter((x) => x.lifecycle_status === 'cancelled');
    if (!allNightsCancelled || s.lifecycle_status === 'cancelled' || !nights.length) {
      if (reviving.current) return; // a second tap while the save runs sends nothing and shows no error
      reviving.current = true;
      setLiveError(null);
      try { await setLife('live', E.toastLive); } finally { reviving.current = false; }
      return;
    }
    // two or more: the organiser picks which come back (an earlier one-night cancel must not come back unasked)
    if (nights.length > 1) { setLiveError(null); setPick({ busy: false, error: null, partial: false }); return; }
    const reason = reasonQ.isSuccess ? (reasonQ.data?.cancellationReason ?? '') : '';
    if (reviving.current) return; // a second tap while the save runs sends nothing and shows no error
    reviving.current = true;
    setLiveError(null);
    try {
      // no Undo without the date's own reason: the server refuses a cancel with no current label
      const r = await saveNow(nights.map((x) => nightStep(x, uncancelCommand())), nights.map(() => cancelBefore(reason)), E.toastLive, { noUndo: !reason, undoFailedText: E.undoLiveFailed });
      if (!r.ok) setLiveError(partialNightsWords(r, 'brought back') ?? r.error ?? 'Not saved. Try again.');
    } finally { reviving.current = false; }
  };
  /** "Which events?" Bring back: uncancel only the ticked dates. Undo re-cancels each with ITS OWN reason, and is not
   * offered when any reason is missing or unread, or after a part-way save (the sheet then lists only the rest). */
  const bringBack = async (ids: string[]) => {
    if (reviving.current || !pick) return;
    const picked = pickRows.filter((x) => ids.includes(x.id));
    const steps = picked.map((x) => nightStep(pickNights.find((n) => n.id === x.id)!, uncancelCommand()));
    if (!steps.length) return;
    reviving.current = true;
    setPick((p) => p && { ...p, busy: true, error: null });
    try {
      const noUndo = pick.partial || picked.some((x) => x.reason.state !== 'ok' || !x.reason.text);
      const r = await saveNow(steps, picked.map((x) => cancelBefore(x.reason.text ?? '')), E.toastLive, { noUndo, undoFailedText: E.undoLiveFailed });
      if (r.ok) { setPick(null); return; }
      const part = partialNightsWords(r, 'brought back');
      // a lost reply may still have written: no Undo from here on, it could not restore that date
      setPick((p) => p && { busy: false, error: part ?? r.error ?? 'Not saved. Try again.', partial: p.partial || !!part || !!r.raw?.network });
    } finally { reviving.current = false; setPick((p) => p && (p.busy ? { ...p, busy: false } : p)); }
  };
  const setLife = async (to: 'paused' | 'live', toast: string) => {
    const step: WriteStep = { part: toast, target: 'series', id: s.id, version: s.version, command: lifecycleCommand(to), order: 1 };
    const r = await saveNow([step], [{ to: s.lifecycle_status ?? 'live' }], toast);
    if (r.ok) setSheet(null);
    else if (to === 'live') setLiveError(r.error ?? NOT_SAVED_TEXT); // no sheet is open for this one
    else setStatusError(r.error);
  };
  /** End: a later last night only sets the end date (status stays Live); otherwise series.end_run. */
  const endDo = async (last: string, today: TodayAnswer | null): Promise<StatusResult> => {
    const t = londonTodayKey();
    setStatusError(null);
    if (last && last < t) { setStatusError(V2.lastDatePast); return { ok: false, error: V2.lastDatePast }; }
    if (last && weekdayOfKey(last) !== ruleDay) { const w = V2.lastDateWeekday(WEEKDAY_NAMES[ruleDay]); setStatusError(w); return { ok: false, error: w }; }
    const first = (ws.dates ?? []).map((x) => x.occurrence_date).filter((d) => d >= t).sort()[0];
    if (last && first && last >= first) {
      const command = repeatCommand(s.recurrence_rule, { day: ruleDay, end: last, often: 'keep' });
      const step: WriteStep = { part: E.repeats, target: 'series', id: s.id, version: s.version, command, order: 1 };
      const old = s.recurrence_rule && typeof s.recurrence_rule === 'object' ? { ...(s.recurrence_rule as Record<string, unknown>) } : {};
      const r = await saveNow([step], [old], E.toastEndsAfter(fullDate(last, t)));
      if (r.ok) setSheet(null); else setStatusError(r.error);
      return { ...r, ended: false };
    }
    const step: WriteStep = { part: E.toastEnded, target: 'series', id: s.id, version: s.version, command: endRunCommand(today), order: 1 };
    const r = await saveNow([step], [{ to: s.lifecycle_status ?? 'live', resume: true }], E.toastEnded);
    if (r.ok) setSheet(null); else setStatusError(r.error);
    return { ...r, ended: true };
  };
  const saveFlyer = async (url: string | null, lab: string) => {
    const step: WriteStep = { part: V2.flyer, target: 'series', id: s.id, version: s.version, command: upsertCommand({ name: s.name ?? '', default_cover_image_url: url }), order: 1 };
    throwIfFailed(await saveNow([step], [{ name: s.name ?? '', default_cover_image_url: flyer ?? null }], lab));
    setNewFlyer(false);
  };
  // Flyer + gallery in ONE series command: two runs would send the first run's old version and be refused.
  const saveBoth = async (url: string | null, next: string[], lab: string) => {
    const step: WriteStep = { part: V2.flyer, target: 'series', id: s.id, version: s.version, command: upsertCommand({ name: s.name ?? '', default_cover_image_url: url, default_gallery: next }), order: 1 };
    throwIfFailed(await saveNow([step], [{ name: s.name ?? '', default_cover_image_url: flyer ?? null, default_gallery: ws.gallery ?? [] }], lab));
    setNewFlyer(false);
  };
  const saveGallery = async (next: string[], lab: string) => {
    const step: WriteStep = { part: V2.gallery, target: 'series', id: s.id, version: s.version, command: upsertCommand({ name: s.name ?? '', default_gallery: next }), order: 1 };
    throwIfFailed(await saveNow([step], [{ name: s.name ?? '', default_gallery: ws.gallery ?? [] }], lab));
  };

  const weeklyWord = ws.endedOn ? repeats : `Weekly on ${day}`;
  return (
    <>
      {pausedCardOn && <PausedCard ws={ws} saveNow={saveNow} onResume={() => void resumeNow()} resuming={resuming} onSeeDates={onOpenDates}
        keep={pauseParam === 'keep'} openPicker={pauseParam === 'pushback'} onParamUsed={onPauseParamUsed} onNotPaused={() => setPausedNote(PAUSED_CARD.gone)} />}
      {pausedNote && <p className="pp-note" role="status" data-testid="paused-gone">{pausedNote}</p>}
      {newStatus && (
        <div ref={parts}>
        <EveryShell sessions={shellSessions} mark={markOf} editing={!!editing} problem={progProblem}
          person={(p, sf) => nightPerson(p, tagOf(idsOf(sortedRows[shellSessions.indexOf(sf)]), p))}
          note={savedNote && s.lifecycle_status === 'live' ? <SavedNote words={SES.everyLive(day)} /> : undefined}
          onOpenSession={(i) => { setProgProblem(null); setSavedNote(false); setEditing({ row: sortedRows[i] }); }}
          onAdd={() => { setProgProblem(null); setSavedNote(false); setEditing({ row: null }); }}
          chips={[
            { id: 'venue', label: leftWords('where') ?? 'Venue', onOpen: () => setSheet('where') },
            { id: 'tickets', label: leftWords('pay') ?? leftWords('tickets') ?? 'Tickets', onOpen: () => { if (leftWords('pay')) openFix('pay'); else if (leftWords('tickets')) openFix('tickets'); else onOpenTickets?.(); } },
            { id: 'flyer', label: leftWords('flyer') ?? 'Flyer', onOpen: () => setSheet('flyer') },
            { id: 'video', label: 'Video', onOpen: () => setSheet('video') },
            { id: 'about', label: 'Description', onOpen: () => setSheet('about') },
          ]}
          rows={[
            { id: 'name', label: E.name, value: name, onOpen: () => setSheet('name') },
            ...(coursePrice && onOpenPrice ? [{ id: 'price', label: V2.price, value: [coursePrice.m, coursePrice.s].filter(Boolean).join(' \u00b7 '), onOpen: onOpenPrice }] : []),
            { id: 'music', label: E.music, value: music, onOpen: () => setSheet('music') },
            oneOff ? { id: 'date', label: 'Date', value: V2.addADate, onOpen: () => openFix('dates') }
              : { id: 'repeats', label: E.repeats, value: words?.value ?? repeatsWord ?? weeklyWord, onOpen: () => setSheet('repeats') },
            { id: 'organisers', label: E.organisers, value: orgs, onOpen: () => setSheet('orgs') },
          ]}>
          {inRouter && <EventLinks seriesId={s.id} onAddDate={onOpenDates} settings={oneOff || s.format !== 'recurring'} />}
        </EveryShell>
        </div>
      )}
      {!newStatus && <>
      <div className="grp" data-testid="every-card">
        <div className="lab">{E.label(day)}</div>
        <div className="card">
          <div className={flyer ? 'flyer f1' : 'flyer none'} style={flyer ? { backgroundImage: `linear-gradient(#00000033,#00000066), url(${flyer})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>
            <span>{flyer ? V2.flyerWord : V2.noFlyer}</span>
            <button type="button" className="fpill" data-testid="fact-flyer" onClick={() => setSheet('flyer')}>{V2.flyerAndPhotos}</button>
          </div>
          <div className="fb-list">
            <div className="trow"><b data-testid="every-name">{name}</b>{pill}</div>
            {draft && <DraftNote />}
            <Fact id="when" label={V2.when} main={words?.value ?? repeatsWord ?? E.everyDay(day)} sub={start ? (endAt ? E.timeRange(start, endAt) : start) : undefined} onOpen={() => { setProgProblem(null); setSheet('prog'); }} />
            <Fact id="where" label={V2.where} main={venue?.name ?? '\u2014'} sub={venue?.neighbourhood ?? venue?.city_name ?? undefined} busy={busy} onOpen={() => setSheet('where')} />
            <Fact id="price" label={V2.price} main={(coursePrice ?? waysPrice ?? price).m} sub={(coursePrice ?? waysPrice ?? price).s || undefined} onOpen={onOpenPrice ?? onOpenTickets} />
          </div>
        </div>
      </div>
      <div className="grp" data-testid="every-about">
        <div className="lab hd">{E.aboutHead}</div>
        <div className="card"><div className="fb-list">
          <Line id="name" label={E.name} value={name} onOpen={() => setSheet('name')} />
          <Line id="about" label={V2.description} value={aboutShort(s.default_description)} onOpen={() => setSheet('about')} />
          <Line id="music" label={E.music} value={music} onOpen={() => setSheet('music')} />
          <Line id="repeats" label={E.repeats} value={repeats} onOpen={() => setSheet('repeats')} />
          <Line id="organisers" label={E.organisers} value={orgs} onOpen={() => setSheet('orgs')} />
        </div></div>
      </div>
      </>}
      {goLiveFixOn() && inRouter && <FixParamOpener open={(t) => { openLocalFix(t); }} />}
      {(draft || wasDraft) && <GoLiveBar ws={ws} onFix={goLiveFixOn() ? openFix : undefined} />}
      {!draft && newStatus && s.lifecycle_status === 'live' && !cancelled && (
        <EventStatus ws={ws} weekly day={day} saveNow={saveNow} busy={busy} onEnd={endDo} onCancelAll={cancelEventDo} cancellable={cancellableNights.length}
          sold={{ state: soldState, count: soldCount, retry: retrySold }} onOpenTickets={onOpenTickets} />
      )}
      {liveError && <p className="err" role="alert" data-testid="live-again-error">{liveError}</p>}
      {!draft && !(newStatus && s.lifecycle_status === 'live' && !cancelled) && <EndCard hideLive={pausedCardOn} status={life} endDate={ws.endedOn ? fullDate(ws.endedOn, londonTodayKey()) : null} reason={cancelled ? (reasonQ.data?.cancellationReason ?? null) : null}
        onLive={() => void liveAgain()} onCancel={() => { setStatusError(null); setSheet('cancel'); }} onPause={() => { setStatusError(null); setSheet('pause'); }} onEnd={() => { setStatusError(null); setSheet('end'); }} />}
      {sheet === 'prog' && (
        <ProgSheet rows={progRows} oneOff={false} onOpenSession={(r) => setEditing({ row: r })} onClose={() => { setSheet(null); setEditing(null); }} />
      )}
      {sheet === 'prog' && progProblem && !newStatus && <p className="err" role="alert" data-testid="prog-problem">{progProblem}</p>}
      {(sheet === 'prog' || newStatus) && editing && (
        <SessionSheetV2 row={editing.row} count={progRows.length} ctx="usual" dayLabel={day}
          invite={newStatus && cancellableNights[0] ? { occurrenceId: cancellableNights[0].id, eventName: s.name ?? 'the event', dateLabel: fullDate(cancellableNights[0].occurrence_date), canForwardItem: false, viewOnly: true } : undefined} onDone={(r) => progDone(r, newStatus)} onRemove={(r) => progRemove(r, newStatus)} onClose={() => { if (newStatus) setProgProblem(null); setEditing(null); }} />
      )}
      {pick && pickRows.length > 0 && <LiveAgainSheet rows={pickRows} today={londonTodayKey()} busy={pick.busy} error={pick.error} onBring={(ids) => void bringBack(ids)} onClose={() => setPick(null)} />}
      {sheet === 'pause' && <StatusSheet to="Paused" from={life} lastNight="" tonight={false} error={statusError} onDo={() => setLife('paused', E.toastPaused)} onClose={() => setSheet(null)} />}
      {sheet === 'cancel' && <CancelEventSheetV2 soldCount={soldCount} soldState={soldState} onRetrySold={retrySold} error={statusError} onCancel={cancelEventDo} onClose={() => setSheet(null)} />}
      {sheet === 'end' && <StatusSheet to="Ended" ws={ws} ruleDay={ruleDay} from={life} lastNight={ws.endedOn ?? ''} tonight={!!tonightDate(ws, londonTodayKey())} error={statusError} onDo={endDo} onClose={() => setSheet(null)} />}
      {sheet === 'where' && flags.organiserMatchEventPage && <VenueFind mode={mode} dateWords={day} current={leftWords('where') ? null : s.default_venue_id ?? null} onSave={saveVenue} onClose={() => setSheet(null)} />}
      {sheet === 'where' && !flags.organiserMatchEventPage && <WhereSheet mode="usual" dateWords={day} current={s.default_venue_id ?? null} onSave={saveVenue} onClose={() => setSheet(null)} />}
      {sheet === 'about' && <AboutSheet mode="usual" dateWords={day} current={s.default_description ?? ''} usual={s.default_description} onSave={saveAbout} onClose={() => setSheet(null)}
        facts={{ name, day, venue: venue?.name, music: ws.musicStyles ?? [], sessions: sortedRows.map((r) => [r.title || r.type, [r.start.slice(0, 5), r.end.slice(0, 5)].filter(Boolean).join('-')].filter(Boolean).join(' ')) }} />}
      {sheet === 'name' && <NameSheet current={name} day={oneOff ? '' : day} onSave={saveName} onClose={() => setSheet(null)} />}
      {sheet === 'music' && <MusicSheet current={ws.musicStyles ?? []} onSave={saveMusic} onClose={() => setSheet(null)} />}
      {sheet === 'orgs' && <OrgSheet stored={orgIds} names={Object.fromEntries((pages.data ?? []).map((p) => [p.id, p.name]))} seriesId={s.id} lifecycle={s.lifecycle_status ?? ''} onSave={saveOrgs} onClose={() => { if (!savingOrgs.current) setSheet(null); }} />}
      {sheet === 'repeats' && s.format === 'course' && (
        <V2Sheet open title={E.repeats} closeWord="Close" onClose={() => setSheet(null)}>
          <p className="txt" data-testid="course-repeats-why">A course runs a set number of classes, so its pattern can&rsquo;t change here. Open a date to change it, or add a date.</p>
        </V2Sheet>
      )}
      {sheet === 'repeats' && s.format !== 'course' && <RepeatSheetV2 ws={ws} day={ruleDay} endedOn={ws.endedOn ?? null} startDate={s.default_start_date ?? s.created_at?.slice(0, 10) ?? londonTodayKey()} today={londonTodayKey()} onSave={saveRepeat} onCancelDate={(date, id) => { setSheet(null); setToNight(id ?? ws.dates.find((x) => x.occurrence_date === date)?.id ?? null); }} onClose={() => setSheet(null)} />}
      {toNight && inRouter && <OpenNight id={toNight} onOpened={() => setToNight(null)} />}
      {sheet === 'video' && newStatus && <VideoSheet mode={mode} dateWords={day} gallery={ws.gallery ?? []} onGallery={saveGallery} onClose={() => setSheet(null)} />}
      {flyerProblem && <p className="nb-why" role="alert" data-testid="every-flyer-problem">{flyerProblem}</p>}
      {venueChange.node}
      {sheet === 'flyer' && <FlyerSheet mode={mode} dateWords={day} seriesId={s.id} flyer={newFlyer ? null : flyer ?? null} onFailed={newFlyer ? () => { setNewFlyer(false); setSheet(null); venueChange.flyerFailed(); } : undefined} gallery={ws.gallery ?? []} dayName={day} onFlyer={saveFlyer} onGallery={saveGallery} onBoth={saveBoth} onClose={() => { setNewFlyer(false); setSheet(null); }} />}
    </>
  );
}
