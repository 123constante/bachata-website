import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import type { WorkspaceDate } from '@/modules/organiser/shared/seriesModel';
import { weekdayName } from '@/modules/organiser/events/eventModel';
import { fullDate, WEEKDAY_NAMES } from '@/modules/organiser/shared/dateWords';
import { londonTodayKey, weekdayOfKey } from '@/lib/londonDate';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { nightSessionsOff, upcomingOf } from '@/modules/organiser/p3/v2/editorModel';
import { V2Toasts, type V2ToastState } from '@/modules/organiser/p3/v2/V2Toast';
import { createPortal } from 'react-dom';
import { FAIL_TOP, NOT_SAVED_TEXT, useSaveNow } from '@/modules/organiser/p3/v2/saveNow';
import { NightBody, badClassesOf, draftRows } from '@/modules/organiser/p3/v2/NightBody';
import { LeftProvider } from '@/modules/organiser/p3/v2/leftMarks';
import { autoFromOf, whatsLeft, type PlaceKey } from '@/modules/organiser/p3/v2/whatsLeft';
import { goLiveCheckQueryKey, goLiveFixHref, useGoLiveCheck } from '@/modules/organiser/shared/goLiveCheck';
import { seriesTree, useDateProgramme } from '@/modules/organiser/p3/data/sessions';
import { setDraftOnScreen } from '@/modules/organiser/p3/v2/copySession';
import { FirstDateSheet } from '@/modules/organiser/p3/v2/FirstDateSheet';
import { HowToPaySheet } from '@/modules/organiser/p3/v2/HowToPaySheet';
import { dateDetailQueryKey, occurrenceProgrammeQueryKey, seriesWorkspaceQueryKey } from '@/modules/organiser/shared/selfServeApi';
import { eventWorkspaceQueryKey } from '@/modules/organiser/shared/runCommands';
import { invalidatePublicEventCaches } from '@/modules/organiser/shared/publicCache';
import type { OnSave } from '@/modules/organiser/p3/v2/WhenSheet';
import { CoursePricePage, priceBoxWords } from '@/modules/organiser/p3/v2/CoursePricePage';
import { coursePriceSave, coursePriceStart, coursePriceView, clearSentDraft, writeCoursePriceDraft, type NewPassIds } from '@/modules/organiser/p3/v2/coursePriceModel';
import { DatesSheet } from '@/modules/organiser/p3/v2/DatesSheet';
import { WhenIsItSheet, wantsWhenReopen } from '@/modules/organiser/p3/v2/WhenIsItSheet';
import { dateWords } from '@/modules/organiser/p3/v2/whenModel';
import { DatesPanel } from './DatesPanel';
import { AddClasses, bookedOn, saveSignupRule, useWhichDates } from './DateAsks';
import { hasKeptDates, useCancelDates, type CancelDates } from './useCancelDates';
import { useAllComing } from './useWhenDates';
import { useP3Home } from '@/modules/organiser/p3/data/useP3Data';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { LinkSheet } from '@/modules/organiser/p3/v2/PaySheets';
import { addDateCommand, cancelCommand, upsertCommand, cancelOneOffCommand, newIdempotencyKey, restartFromCommand, uncancelCommand, type OwnerCommand } from '@/modules/organiser/shared/seriesCommands';
import { V2 } from '@/modules/organiser/p3/v2/copy';
import type { WriteStep } from '@/modules/organiser/p3/v2/editorModel';
import { EventLinks, EveryBody } from '@/modules/organiser/p3/v2/EveryBody';
import { NightHub } from '@/modules/organiser/p3/v2/NightHub';
import { AddDateButton, AddDateForm, wantsAddDateReopen, clearAddDateReopen, clearStoredAddDate } from '@/modules/organiser/p3/v2/AddDateForm';
import { addDateButton } from '@/modules/organiser/shared/addDate';
import { RemoveExtraProvider, removeExtraFor, nextComingAfter } from '@/modules/organiser/p3/v2/RemoveExtra';
import { EventShell } from '@/modules/organiser/p3/v2/EventShell';
import { AdminBar } from './AdminBar';
import { AdminOnly } from './AdminOnly';
import { RaffleBox } from '@/modules/organiser/p3/events/raffle/RaffleBox';
import { StripeStrip } from '@/modules/organiser/p3/v2/StripeStrip';
import { GoLiveBar, goLiveFixParam, isDraftEvent, restartRefusal } from '@/modules/organiser/p3/v2/GoLiveBar';
import { pausedCardShows } from '@/modules/organiser/p3/v2/PausedCard';
import { goLiveFixOn, type V2FixTarget } from '@/modules/organiser/p3/v2/goLiveFixV2';
import { FactRow, OneOffRows } from '@/modules/organiser/p3/v2/OneOffBody';
import { EventStatus } from '@/modules/organiser/p3/v2/useEventStatus';
import { useSeriesTypes, useSummary } from '@/modules/organiser/p3/tickets/data';
import { SoldSheet, soldForNight } from '@/modules/organiser/p3/v2/SoldSheet';
import { publicEventRefOf } from '@/modules/organiser/p3/data/home';
import { useP3RefLink } from '@/modules/organiser/p3/data/useP3RefLink';
import type { Night as RaffleNightRow } from '@/modules/organiser/p3/events/eventsModel';
import '@/modules/organiser/p3/v2/v2.css';
import '@/modules/organiser/p3/v2/look.css';

type Tab = 'night' | 'every';

/**
 * Editor v2 page frame (flag organiserEditorV2): back link, tabs, date chips (weekly only), title, scope line and
 * a slot per tab that later slices fill. The picked night lives in `?night=`, the tab in `?tab=every`.
 */
export function EditorV2({ ws }: { ws: EventWorkspace }) {
  const uid = useAuth().user?.id;
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const openTickets = () => navigate(`${P3_PATHS.event(ws.series.id)}/tickets`);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  // All dates list. Flag on: the router owns it (one pushed entry marked in location.state), so Back, the Back link and a pick
  // all go through the router and nothing else touches history. Flag off: plain state, as before.
  const location = useLocation();
  const [datesState, setDatesState] = useState(false);
  const datesOpen = flags.organiserExtraDate ? (location.state as { datesPage?: boolean } | null)?.datesPage === true : datesState;
  const datesBusy = useRef(false);
  // A navigation is async under the data router: ignore a second open/close until the location has changed.
  useEffect(() => { datesBusy.current = false; }, [datesOpen]);
  // + Add a date inside the list: leave the list first (its entry is replaced), and only once the location has committed
  // without it open the form, so the form's own history entry is pushed after the replace. Nothing depends on navigate()'s return.
  const addAfterList = useRef(false);
  const [addFormOpen, setAddFormOpen] = useState(() => {
    if (!flags.organiserExtraDate || !wantsAddDateReopen(ws.series.id)) return false;
    const b = addDateButton(ws);
    return ws.series.format !== 'one_off' && params.get('tab') !== 'every' && b.show && !b.blocked;
  });
  useEffect(() => { if (!datesOpen && addAfterList.current) { addAfterList.current = false; setAddFormOpen(true); } }, [datesOpen]);
  const setDatesOpen = (open: boolean) => {
    if (!flags.organiserExtraDate) { setDatesState(open); return; }
    if (datesBusy.current) return;
    if (open) { if (!datesOpen) { datesBusy.current = true; navigate({ pathname: location.pathname, search: location.search }, { state: { datesPage: true }, preventScrollReset: true }); } return; }
    if (!datesOpen) return;
    datesBusy.current = true;
    // Closing: undo our own entry; if the list was reached some other way (reload), replace it instead.
    if (typeof window !== 'undefined' && (window.history.state as { idx?: number } | null)?.idx) navigate(-1);
    else navigate({ pathname: location.pathname, search: location.search }, { replace: true, preventScrollReset: true });
  };
  // "When is it?": the one place for a repeating event's dates. Everything else keeps the dates list.
  const whenOn = ws.series.format === 'recurring' && ['live', 'draft', 'paused'].includes(ws.series.lifecycle_status);
  const [whenOpen, setWhenOpen] = useState(() => whenOn && wantsWhenReopen(ws.series.id));
  const openDates = () => { if (whenOn) setWhenOpen(true); else setDatesOpen(true); };
  // Only the owner or a manager can write (the server refuses the rest). Not known (still loading, or an admin): the server decides.
  const { data: home } = useP3Home();
  const myRoles = (home?.organisers ?? []).filter((o) => o.series.some((s) => s.id === ws.series.id)).map((o): string => o.role);
  const { isAdmin } = useIsAdmin();
  const contributor = !isAdmin && myRoles.length > 0 && !myRoles.some((r) => r === 'owner' || r === 'manager');
  const team = whenOn && contributor;
  // The new buttons are only for who is known to be allowed.
  const mayEdit = isAdmin || myRoles.some((r) => r === 'owner' || r === 'manager');
  // Only the sign-in trip reopens the form by itself, and only while the add button is shown and not greyed.
  useEffect(() => { clearAddDateReopen(ws.series.id); }, [ws.series.id]);
  const { saveNow: saveOnly, fail, clearFail, toast, onToastDone, busy } = useSaveNow(ws.series.id, ws.series.version);
  const qc = useQueryClient();
  const draft = isDraftEvent(ws);
  setDraftOnScreen(draft);
  useEffect(() => () => setDraftOnScreen(false), []);
  const today = londonTodayKey();
  // Notes under the date header live here, not in NightBody, so a refetch cannot lose them. One at a time, for one date.
  const [note, setNote] = useState<{ kind: 'undone' | 'saved'; id: string } | null>(null);
  const orgId = ws.organiserIds?.[0];
  const refLink = useP3RefLink(orgId);
  const typesQ = useSeriesTypes(orgId, ws.series.id, true);
  const summaryQ = useSummary(orgId, true);
  // A festival is the one-off screen plus its extras; a course is the weekly screen as it is.
  const festival = ws.series.format === 'festival';
  const weekly = ws.series.format !== 'one_off' && !festival;
  // A course's own "Price and joining" page. Its ticket types must be read first: a course that sells our tickets keeps the Tickets screen.
  const course = ws.series.format === 'course' ? coursePriceView(ws) : null;
  const courseWait = !!course && typesQ.isLoading;
  const coursePricing = course && typesQ.data?.length === 0 ? course : null;
  const pricePageOpen = !!coursePricing && (location.state as { coursePrice?: boolean } | null)?.coursePrice === true;
  const priceNav = useRef(false);
  // Read when a save answers: the person may have gone Back while it ran, and closing again would leave the editor.
  const priceOpenNow = useRef(false);
  useEffect(() => { priceOpenNow.current = pricePageOpen; });
  useEffect(() => { priceNav.current = false; }, [location.key]);
  // Its own history entry, so the phone's Back and a reload both do the right thing.
  const openCoursePrice = () => { if (priceNav.current) return; priceNav.current = true; navigate({ pathname: location.pathname, search: location.search }, { state: { coursePrice: true }, preventScrollReset: true }); };
  const closeCoursePrice = () => {
    if (priceNav.current || !priceOpenNow.current) return;
    priceNav.current = true;
    if ((window.history.state as { idx?: number } | null)?.idx) navigate(-1);
    else navigate({ pathname: location.pathname, search: location.search }, { replace: true, preventScrollReset: true });
  };
  // "Add more classes" has its own history entry on top of the dates list, so Back and saving both land on the list.
  const addingClasses = mayEdit && !!course && (location.state as { addClasses?: boolean } | null)?.addClasses === true;
  const addClassesNow = useRef(false);
  useEffect(() => { addClassesNow.current = addingClasses; });
  const openAddClasses = () => { if (priceNav.current) return; priceNav.current = true; navigate({ pathname: location.pathname, search: location.search }, { state: { addClasses: true }, preventScrollReset: true }); };
  const closeAddClasses = () => {
    if (priceNav.current || !addClassesNow.current) return;
    priceNav.current = true;
    if ((window.history.state as { idx?: number } | null)?.idx) navigate(-1);
    else navigate({ pathname: location.pathname, search: location.search }, { replace: true, state: { datesPage: true }, preventScrollReset: true });
  };
  const priceSent = useRef<string | null>(null);
  const [newPassIds] = useState<NewPassIds>(() => ({ course: newIdempotencyKey(), one_class: newIdempotencyKey() }));
  // Team-set prices without a course price keep today's words: "Add the price" would be wrong there.
  const courseWords = courseWait ? { m: '\u2026', s: '' }
    : coursePricing && !(coursePricing.locked && !coursePricing.saved.course && !coursePricing.saved.oneClass) ? priceBoxWords(coursePricing.saved, coursePricing.link) : undefined;
  const [wasDraft] = useState(draft);
  // The read holds the newest 100 dates: any coming date it leaves out is read too, and until then the lists say they are loading.
  const all = useAllComing(ws, today);
  const datesWait = !all.ws;
  const coming = upcomingOf((all.ws ?? ws).dates, today);
  const nightId = params.get('night');
  // Flag organiserExtraDate: a night that is gone (just removed) hands over to the next coming date after it, else the last one coming.
  const seenDates = useRef(new Map<string, string>());
  for (const d of ws.dates) seenDates.current.set(d.id, d.occurrence_date);
  const goneDate = flags.organiserExtraDate && nightId && !coming.some((d) => d.id === nightId) ? seenDates.current.get(nightId) : undefined;
  const picked = (nightId && coming.find((d) => d.id === nightId))
    || nextComingAfter(coming, goneDate)
    || coming[0] || ws.dates[0] || null;
  /** On a draft every save, on the event or on one date, may clear a red mark: read the marks and this date again. */
  const recheck = () => {
    void qc.invalidateQueries({ queryKey: goLiveCheckQueryKey(ws.series.id) });
    if (!picked) return;
    void qc.invalidateQueries({ queryKey: occurrenceProgrammeQueryKey(picked.id) });
    void qc.invalidateQueries({ queryKey: dateDetailQueryKey(picked.id, uid) });
  };
  const saveNow: OnSave = async (...args) => { const r = await saveOnly(...args); if (draft) recheck(); return r; };
  /** Back to usual: the where / about / flyer sheets close at once, so a failure shows in the error bar. The price sheet stays open with its own line. */
  const backToUsual = (step: WriteStep, before: Record<string, unknown> | null, label: string) => nightSave([step], [before], label, { showFail: step.part !== V2.price });
  // Back from Tickets or Get paid: what was fixed there must not still be red here.
  useEffect(() => { if (draft && qc.getQueryData(goLiveCheckQueryKey(ws.series.id))) void qc.invalidateQueries({ queryKey: goLiveCheckQueryKey(ws.series.id) }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // ?open=when (flag organiserHomeClassesWeek, added by ToEditor): drop the param
  const wantsWhen = flags.organiserHomeClassesWeek && params.get('open') === 'when';
  useEffect(() => {
    if (!wantsWhen) return;
    setParams((p) => { const n = new URLSearchParams(p); n.delete('open'); return n; }, { replace: true, preventScrollReset: true });
  }, [wantsWhen, setParams]);
  // ?pause=keep|pushback (flag pauseUntil, from the email link): read like `night`/`tab`, used once, then dropped. Unknown value or a
  // series that is not paused: ignored (dropped, nothing opens). A valid one lands on the Every tab where the paused card is.
  const pauseRaw = flags.pauseUntil ? params.get('pause') : null;
  const pauseParam: 'keep' | 'pushback' | null = weekly && pausedCardShows(ws, londonTodayKey(), true) && (pauseRaw === 'keep' || pauseRaw === 'pushback') ? pauseRaw : null;
  const dropPause = (toEvery = false) => setParams((p) => { const n = new URLSearchParams(p); n.delete('pause'); if (toEvery) n.set('tab', 'every'); return n; }, { replace: true, preventScrollReset: true });
  useEffect(() => { if (pauseRaw !== null && !pauseParam) dropPause(); }, [pauseRaw, pauseParam]); // eslint-disable-line react-hooks/exhaustive-deps
  const tab: Tab = weekly && (params.get('tab') === 'every' || pauseParam) ? 'every' : 'night';
  useEffect(() => { setNote((n) => (n && n.id !== picked?.id ? null : n)); }, [picked?.id]);
  const day = weekly
    ? (() => {
      // The repeating day: the picked date's weekday unless that date was added by hand, then the first coming date that was not.
      const anchor = (picked && (picked as { added_by_hand?: boolean }).added_by_hand !== true ? picked : null)
        || coming.find((d) => (d as { added_by_hand?: boolean }).added_by_hand !== true) || picked;
      return anchor ? weekdayName(anchor.occurrence_date) : WEEKDAY_NAMES[weekdayOfKey(today)];
    })()
    : '';

  const setTab = (t: Tab) => setParams((p) => {
    const n = new URLSearchParams(p);
    if (t === 'every') n.set('tab', 'every'); else n.delete('tab');
    return n;
  }, { replace: true, preventScrollReset: true });
  const pickNight = (id: string) => setParams((p) => {
    const n = new URLSearchParams(p);
    n.set('night', id);
    return n;
  }, { replace: true, preventScrollReset: true });

  const pickFromSheet = (id: string) => {
    if (!flags.organiserExtraDate) setDatesOpen(false);
    setParams((p) => { const n = new URLSearchParams(p); n.set('night', id); n.delete('tab'); return n; }, { replace: true, preventScrollReset: true });
    window.scrollTo?.({ top: 0 });
  };
  const every = tab === 'every';
  const cancelDates = useCancelDates(ws);
  const cancelSeveral: CancelDates = async (dates, reason) => {
    const r = await cancelDates(dates, reason);
    if (r.ok) say(r.count === 1 ? '1 date cancelled' : `${r.count} dates cancelled`);
    return r;
  };
  // Back from the sign-in trip of the dates list: the ticked dates were kept, so the list opens again.
  // A tick later: opening it moves the browser history, which must not happen while the page is still mounting.
  useEffect(() => { const t = setTimeout(() => { if (flags.organiserExtraDate && weekly && hasKeptDates(ws.series.id)) setDatesOpen(true); }); return () => clearTimeout(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // One answer to "what is left" for the whole page: the red marks, the button's number and its jump.
  const check = useGoLiveCheck(ws.series.id, draft);
  const prog = useDateProgramme(draft && picked ? picked.id : null);
  const missing = draft ? check.data?.eventMissing ?? [] : [];
  // A one-off draft with no date to open still shows every box (saved to the event).
  const boxes = draft && !weekly && (!picked || picked.lifecycle_status === 'cancelled');
  const [autoRefused, setAutoRefused] = useState(false);
  const autoFrom = autoRefused || !weekly ? null : autoFromOf(missing, ws.dates, today, ws.series.recurrence_rule != null);
  const tree = seriesTree(ws);
  const badClasses = draft && check.data ? badClassesOf(draftRows(ws, every || boxes ? 'every' : weekly ? 'night' : 'oneOff', prog.data), tree, missing.some((i) => i.code === 'session' || i.code === 'no_session_first_date')) : [];
  const allPlaces = draft && check.data ? whatsLeft(missing, badClasses, autoFrom) : [];
  // A one-off whose date has passed shows no classes, so they cannot be marked until it has a new date: the number only counts red places on screen.
  const sessionsOff = !weekly && !boxes && !!picked && !!nightSessionsOff(picked, today, false) && allPlaces.some((p) => p.key === 'dates');
  const [firstDateOpen, setFirstDateOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  // The earliest scheduled date, else the event's start date: what the server's first_date_past reads.
  const firstDate = ws.dates.filter((d) => d.lifecycle_status === 'scheduled').map((d) => d.occurrence_date).sort()[0] ?? ws.series.default_start_date ?? null;
  /** One event command from a fix sheet. A refusal ran nothing, so the next try is a new command. */
  const sendDraft = (command: OwnerCommand) => saveNow([{ part: V2.every.name, target: 'series', id: ws.series.id, version: ws.series.version, command, order: 1 }], [], undefined, { noUndo: true, ranNothing: (raw) => !raw.network });
  const moveFirst = async (to: string): Promise<string | null> => {
    const r = await sendDraft(restartFromCommand(to));
    if (r.ok) { setAutoRefused(false); return null; }
    return restartRefusal({ message: r.raw?.text }) ?? r.error ?? V2.ticketsPay.notSaved;
  };
  // Sold on this page: a one-off sells every type of the event; a weekly night counts the types tied to that night only
  // (a series-wide type has no per-night figure in the sales read: UNBUILT, see the slice 15 handover).
  const sales = new Map((summaryQ.data?.ok ? summaryQ.data.types : []).map((t) => [t.id, t]));
  const here = (typesQ.data ?? []).filter((t) => (weekly ? !!picked && t.occurrenceId === picked.id : true));
  const [soldOpen, setSoldOpen] = useState(false);
  // Flag organiserMatchSelling: the square and the pop-up share one per-night count (summary nights[]).
  const ticketsSold = flags.organiserMatchSelling ? soldForNight(typesQ.data ?? [], summaryQ.data, weekly ? picked?.id ?? null : null) : here.reduce((n, t) => n + (sales.get(t.id)?.ticketsSold ?? 0), 0);
  const moneyPence = here.reduce((n, t) => n + (sales.get(t.id)?.grossPence ?? 0), 0);
  /** tap 55: weekly goes to the "Every <day>" tab first, so coming back lands there; then the Tickets screen */
  const goTickets = () => { if (weekly) setTab('every'); openTickets(); };
  /** Opens what fixes a red place, from any view. False: the place's own sheet is on this view. */
  const fix = (key: PlaceKey): boolean => {
    if (key === 'dates') { if (firstDate && firstDate < today) setFirstDateOpen(true); else openDates(); return true; }
    if (key === 'pay') { if (flags.waysInV2) goTickets(); else setPaying(true); return true; }
    if (key === 'tickets') {
      const to = missing.some((i) => i.code === 'ticket_payouts') ? goLiveFixHref('tickets', ws.series.id, 'ticket_payouts') : null;
      if (to) navigate(to); else goTickets();
      return true;
    }
    return false;
  };
  const left = { places: sessionsOff ? allPlaces.filter((p) => !p.key.startsWith('class')) : allPlaces, autoFrom, fix, refuseAuto: () => setAutoRefused(true) };
  /** Go-live blocker tap on the "This night" tab: dates/tickets open here; Every-tab sheets open after switching tab, in one URL write. */
  const openFix = (t: V2FixTarget): boolean => {
    if (t !== 'prog' && fix(t)) return true;
    // A one-off has no "every" tab; its other fixes use today's fix screen.
    if (!weekly) return false;
    if (t === 'where' || t === 'about' || t === 'flyer' || t === 'name' || t === 'orgs' || t === 'prog') {
      setParams((p) => { const n = new URLSearchParams(p); n.set('tab', 'every'); n.set(goLiveFixParam, t); return n; }, { replace: true, preventScrollReset: true });
      return true;
    }
    return false;
  };
  const saveLink = async (url: string) => {
    const old = ws.series.default_ticket_url ?? null;
    const step: WriteStep = { part: V2.ticketsPay.toastLink, target: 'series', id: ws.series.id, version: ws.series.version, command: upsertCommand({ name: ws.series.name ?? '', default_ticket_url: url }), order: 1 };
    setLinkError(null);
    const r = await saveNow([step], [{ name: ws.series.name ?? '', default_ticket_url: old }], V2.ticketsPay.toastLink);
    if (r.ok) setLinkOpen(false); else setLinkError(r.error ?? V2.ticketsPay.notSaved);
  };
  const title = !weekly ? (picked ? fullDate(picked.occurrence_date) : (ws.series.name ?? '')) : every ? dateWords(ws, today)?.heading ?? `Every ${day}` : (picked ? fullDate(picked.occurrence_date).replace(/ \d{4}$/, '') : (ws.series.name ?? ''));
  // cancel / bring back run at once with no Undo (prototype); a one-off cancels through series.cancel_one_off
  const nightStep = (d: { id: string; version: number }, command: OwnerCommand, series: boolean): WriteStep => (series
    ? { part: V2.cancelNight, target: 'series', id: ws.series.id, version: null, command, order: 1 }
    : { part: V2.cancelNight, target: 'occurrence', id: d.id, version: d.version, command, order: 1 });
  const cancelNight = (reason: string) => saveNow([nightStep(picked!, ws.series.format === 'one_off' ? cancelOneOffCommand(reason) : cancelCommand(reason), ws.series.format === 'one_off')], [], V2.cancelledToast(title), { noUndo: true, quiet: true });
  const [plain, setPlain] = useState<V2ToastState | null>(null);
  const say = (text: string, long = false) => setPlain((p) => ({ seq: (p?.seq ?? 0) + 1, text, long }));
  // A night's save refused after the person moved to another night: its own line is gone, so the page says which night it was.
  const shownNight = useRef<string | null>(null);
  useEffect(() => { shownNight.current = every ? null : picked?.id ?? null; });
  const lateFail = (night: WorkspaceDate, text: string) => {
    if (shownNight.current === night.id) return;
    clearFail();
    say(`${fullDate(night.occurrence_date, today)}: ${text}`, true);
  };
  const nightSave: OnSave = async (...args) => {
    const r = await saveNow(...args);
    if (!r.ok && !r.busy && picked) lateFail(picked, r.error || NOT_SAVED_TEXT);
    return r;
  };
  const which = useWhichDates({ ws, date: picked, coming, enabled: weekly && mayEdit, save: nightSave, parts: { price: V2.price, venue: V2.venue } });
  const ref = publicEventRefOf(ws.series);
  const shareLink = picked && ref && typeof window !== 'undefined'
    ? `${window.location.origin}/event/${encodeURIComponent(ref)}${weekly ? `?occurrenceId=${picked.id}` : ''}` : null;
  // Same test the night rows use for nightOnSale, or tickets already sold.
  const onlineNight = ticketsSold > 0 || (typesQ.data ?? []).some((t) => t.status === 'on_sale' && (t.occurrenceId == null || (!!picked && t.occurrenceId === picked.id)));
  const hubEl = picked ? (
    <NightHub seriesId={ws.series.id} seriesName={ws.series.name ?? ''} occurrenceId={picked.id} oneOff={!weekly} ticketsSold={ticketsSold} moneyPence={moneyPence} online={onlineNight} onOpenSold={flags.organiserMatchSelling ? () => setSoldOpen(true) : goTickets} shareLink={shareLink} sheetLink={shareLink ? refLink(shareLink) : null} toast={say}
      raffleNight={{ seriesId: ws.series.id, date: picked.occurrence_date, dayLabel: fullDate(picked.occurrence_date) } as unknown as RaffleNightRow}>
      {flags.organiserMatchSelling && soldOpen && (
        <SoldSheet orgId={orgId} seriesId={ws.series.id} eventName={ws.series.name ?? ''} occurrenceId={weekly ? picked.id : null} nightDate={picked.occurrence_date} today={today} types={typesQ.data ?? []} summary={summaryQ.data} say={say} onClose={() => setSoldOpen(false)} />
      )}
    </NightHub>
  ) : null;
  const addDate = (date: string) => {
    const step: WriteStep = { part: V2.addADate, target: 'series', id: ws.series.id, version: ws.series.version, command: addDateCommand(date), order: 1 };
    return saveNow([step], [], V2.addDateSaved, { noUndo: true });
  };
  // Extra date (flag organiserExtraDate): the in-page button and its form; never on the "every week" tab.
  const extraOn = flags.organiserExtraDate && weekly;
  const afterAdded = (id: string | null) => {
    setAddFormOpen(false);
    if (id) setParams((p) => { const n = new URLSearchParams(p); n.set('night', id); n.delete('tab'); return n; }, { replace: true, preventScrollReset: true });
    say(V2.addDateSaved);
  };
  const openAddedNight = (id: string) => { setAddFormOpen(false); pickFromSheet(id); };
  const bringBackDate = async (id: string) => {
    const d = ws.dates.find((x) => x.id === id);
    if (!d) return { ok: false, error: 'That date is not in the list yet. Close this form, then open it again.' };
    const done = V2.broughtBackToast(fullDate(d.occurrence_date).replace(/ \d{4}$/, ''));
    const r = await saveNow([nightStep(d, uncancelCommand(), false)], [], done, { noUndo: true, quiet: true });
    if (r.ok) { openAddedNight(id); say(r.note ? `${done}. ${r.note}` : done, !!r.note); }
    return r;
  };
  const bringBack = async () => {
    const r = await saveNow([nightStep(picked!, uncancelCommand(), false)], [], V2.broughtBackToast(title), { noUndo: true, quiet: true });
    if (r.note) say(`${V2.broughtBackToast(title)}. ${r.note}`, true);
    return r;
  };

  // Remove an added date (flag organiserExtraDate): only for a weekly event's date made by hand, today or later.
  const removeCtx = flags.organiserExtraDate && weekly ? removeExtraFor(ws.series.id, ws.series.lifecycle_status, picked, today, saveNow) : null;
  const pageClass = (flags.organiserLookNight ? 'ev2 ev2-page v2-page ev2-look' : 'ev2 ev2-page v2-page') + ' evs-page' + (draft ? ' ev2-draft' : '') + (team ? ' when-team' : '');
  const pastLink = nightId ? ws.dates.find((d) => d.id === nightId && d.occurrence_date < today)?.occurrence_date ?? null : null;
  return (
    <LeftProvider value={left}>
    <div className={festival ? `${pageClass} evs-fest` : pageClass} data-testid="ev2-page">
      {isAdmin && <AdminBar ws={ws} saveNow={saveNow} busy={busy} />}
      {team && <p className="when-team-why" data-testid="when-team-why">Only the organiser can change dates</p>}
      <StripeStrip ws={ws} every={every} />
      <div className="dp-cols">
      {weekly && <DatesPanel dates={coming} today={today} loading={datesWait} selectedId={every ? null : picked?.id ?? null} onPick={(id) => (id === null ? setTab('every') : pickFromSheet(id))} onAll={() => setDatesOpen(true)} />}
      <div className="dp-main">
      <EventShell ws={ws} weekly={weekly} every={every} picked={picked} coming={coming} day={day} onPick={pickNight} sheetLink={shareLink ? refLink(shareLink) : null} onAllDates={weekly ? () => setDatesOpen(true) : undefined} />
      {!weekly && !boxes && ws.dates.length === 0 && (
        <div className="card">
          <button type="button" className="row" data-testid="ev2-add-date" onClick={() => setDatesOpen(true)}>
            <span><b>{V2.addADate}</b></span>
            <span className="chev">&rsaquo;</span>
          </button>
        </div>
      )}
      {extraOn && !every && <AddDateButton ws={ws} onOpen={() => { clearStoredAddDate(ws.series.id); setAddFormOpen(true); }} />}
      <RemoveExtraProvider value={every ? null : removeCtx}>
      <div data-ev2-slot={every ? 'every' : 'night'}>
        {!every && picked && (
          <NightBody key={picked.id} ws={ws} date={picked} busy={busy} soldCount={ticketsSold} onOpenTickets={goTickets} onChangeLink={() => { setLinkError(null); setLinkOpen(true); }} onSave={which.onSave} onLateFail={lateFail} onCancelNight={cancelNight} onBringBack={bringBack} onBack={backToUsual}
            undoneId={note?.kind === 'undone' ? note.id : null} onUndone={(id) => setNote({ kind: 'undone', id })} savedId={note?.kind === 'saved' ? note.id : null}
            after={!weekly && !isDraftEvent(ws) && ws.series.lifecycle_status === 'live' ? <EventStatus ws={ws} weekly={false} saveNow={saveNow} busy={busy} onOpenTickets={openTickets} /> : undefined}>
            {hubEl}{!weekly && <OneOffRows ws={ws} date={picked} saveNow={saveNow} onDateSaved={(id) => setNote({ kind: 'saved', id })} />}{festival && flags.festivalHeadliners && <div className="nb-facts"><FactRow id="headliners" label="Headliners" value="Up to 6 names dancers see first" onOpen={() => navigate(`${P3_PATHS.event(ws.series.id)}/headliners`)} /></div>}
          </NightBody>
        )}
        {boxes && <EveryBody oneOff onOpenTickets={openTickets} onOpenDates={openDates} ws={ws} day="" saveNow={saveNow} busy={busy} />}
        {!every && !boxes && (draft || wasDraft) && <GoLiveBar ws={ws} onFix={goLiveFixOn() ? openFix : undefined} />}
        {every && <EveryBody coursePrice={courseWords} onOpenPrice={courseWait ? () => undefined : coursePricing ? openCoursePrice : undefined} onOpenTickets={openTickets} onOpenDates={openDates} ws={ws} day={day} saveNow={saveNow} busy={busy} pauseParam={pauseParam} onPauseParamUsed={() => dropPause(true)} />}
        {every && flags.organiserRaffleLive && <RaffleBox seriesId={ws.series.id} isAdmin={isAdmin} />}
      </div>
      </RemoveExtraProvider>
      {!weekly && !boxes && <div className="nb-root"><EventLinks seriesId={ws.series.id} settings /></div>}
      {isAdmin && <AdminOnly ws={ws} />}
      </div>
      </div>
      {firstDateOpen && firstDate && <FirstDateSheet date={firstDate} today={today} onSave={moveFirst} onClose={() => setFirstDateOpen(false)} />}
      {paying && <HowToPaySheet ws={ws} send={async ([command]) => (await sendDraft(command)).ok} onClose={() => setPaying(false)} />}
      {pricePageOpen && coursePricing && (
        <CoursePricePage
          value={{ dropIn: coursePricing.dropIn, ...coursePriceStart(ws.series.id, coursePricing) }} saved={{ ...coursePricing.saved, dropIn: coursePricing.dropIn }} bookedCount={bookedOn(coming)} canSetBooking={mayEdit} classDates={coursePricing.classDates} nextClass={coursePricing.nextClass}
          link={coursePricing.link} dropIn={coursePricing.dropIn} locked={coursePricing.locked}
          onDraft={(v) => writeCoursePriceDraft(ws.series.id, v, { ...coursePricing.saved, dropIn: coursePricing.dropIn })}
          onSave={async (v) => {
            const ruleChanged = mayEdit && (v.dropIn ?? coursePricing.dropIn) !== coursePricing.dropIn;
            const save = coursePriceSave(ws, coursePricing, v, newPassIds);
            const saved = ws.series.lifecycle_status === 'live' ? 'Saved. Your page shows it now.' : 'Saved';
            const sig = save && JSON.stringify(save.command);
            // Two saves. After "the price is saved, the booking choice is not", a second try sends only the choice.
            if (save && !(ruleChanged && priceSent.current === sig)) {
              const step: WriteStep = { part: V2.price, target: 'series', id: ws.series.id, version: ws.series.version, command: save.command, order: 1 };
              const r = await saveNow([step], [save.before], saved, { ranNothing: (raw) => !raw.network, ...(ruleChanged ? { quiet: true, noUndo: true } : {}) });
              // No answer from the server: the page's own "try again" words (a retry replays the same command, so it can never double).
              if (!r.ok) {
                if (!priceOpenNow.current && !r.busy) say('The price was not saved. Open Price to try again.', true);
                return r.raw?.network ? { ok: false, error: null } : r;
              }
              priceSent.current = sig;
            }
            if (ruleChanged) {
              const rule = await saveSignupRule(ws.series.id, !!v.dropIn);
              if (!rule.ok) {
                const why = rule.error ?? 'Check your connection and try again.';
                const text = save ? `The price is saved. The booking choice is not. ${why}` : rule.error;
                if (!priceOpenNow.current) say(text ?? 'The booking choice was not saved. Open Price to try again.', true);
                return { ok: false, error: text && `${text} What you typed is still here.` };
              }
              for (const queryKey of [eventWorkspaceQueryKey(ws.series.id), seriesWorkspaceQueryKey(ws.series.id, uid)]) void qc.invalidateQueries({ queryKey });
              invalidatePublicEventCaches(qc);
              say(saved);
            }
            priceSent.current = null;
            clearSentDraft(ws.series.id, v);
            return { ok: true, error: null };
          }}
          onLink={() => { setLinkError(null); setLinkOpen(true); }}
          onClose={closeCoursePrice}
        />
      )}
      {linkOpen && <LinkSheet link={ws.series.default_ticket_url ?? ''} busy={busy} error={linkError} onDone={(u) => { void saveLink(u); }} onClose={() => setLinkOpen(false)} />}
      {which.node}
      {addingClasses && !datesWait && (
        <AddClasses ws={ws} dates={[...ws.dates, ...coming.filter((d) => !ws.dates.some((x) => x.id === d.id))]} today={today} saveNow={saveNow} onSaved={closeAddClasses} onClose={closeAddClasses} />
      )}
      <DatesSheet onAddClasses={course && mayEdit ? openAddClasses : undefined} classesBlocked={['draft', 'live', 'paused'].includes(ws.series.lifecycle_status) ? null : 'This event has finished, so its dates can\u2019t change here. Ask the Bachata Calendar team.'} open={datesOpen && !(whenOn && whenOpen)} loading={datesWait} onRetry={all.failed ? all.retry : undefined} onCancel={weekly && !contributor ? cancelSeveral : undefined} dates={coming} seriesStatus={ws.series.lifecycle_status} onPick={pickFromSheet} onClose={() => setDatesOpen(false)} onAdd={contributor ? undefined : addDate} minDate={today} ws={ws} onAddDate={extraOn && !every && !contributor ? () => { clearStoredAddDate(ws.series.id); addAfterList.current = true; navigate({ pathname: location.pathname, search: location.search }, { replace: true, preventScrollReset: true }); } : undefined} />
      {whenOn && whenOpen && (
        <WhenIsItSheet ws={ws} today={today} viewer={team ? 'team' : isAdmin ? 'admin' : 'organiser'} pastLink={pastLink} onClose={() => setWhenOpen(false)}
          buyers={flags.organiserMatchSelling ? (date, close) => (
            <SoldSheet orgId={orgId} seriesId={ws.series.id} eventName={ws.series.name ?? ''} occurrenceId={ws.dates.find((d) => d.occurrence_date === date)?.id ?? null} nightDate={date} today={today} types={typesQ.data ?? []} summary={summaryQ.data} say={say} onClose={close} />
          ) : undefined} />
      )}
      {extraOn && addFormOpen && !every && (
        <AddDateForm ws={ws} onSaleTypes={(typesQ.data ?? []).filter((t) => t.status === 'on_sale')} onClose={() => setAddFormOpen(false)} onAdded={afterAdded} onOpenNight={openAddedNight} onBringBack={bringBackDate} />
      )}
      {fail && createPortal(<p className="nb-fail" style={{ top: FAIL_TOP }} role="alert" data-testid="save-fail" onClick={clearFail}>{fail}</p>, document.body)}
      <V2Toasts message={plain} onMessageDone={() => setPlain(null)} toast={toast} onToastDone={onToastDone} />
    </div>
    </LeftProvider>
  );
}
