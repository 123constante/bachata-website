import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { EventWorkspace } from '../../events/eventModel';
import { weekdayName } from '../../events/eventModel';
import { fullDate, MONTH_NAMES, WEEKDAY_NAMES } from '../../shared/dateWords';
import { londonTodayKey, weekdayOfKey } from '@/lib/londonDate';
import { P3_PATHS } from '../shell/paths';
import { DATE_TAG_WORD, UPCOMING_PAGE, dateTagOf, nightSessionsOff, upcomingOf } from './editorModel';
import { V2Toast, type V2ToastState } from './V2Toast';
import { createPortal } from 'react-dom';
import { FAIL_TOP, useSaveNow } from './saveNow';
import { NightCard } from './NightCard';
import { NightBody, badClassesOf, draftRows } from './NightBody';
import { LeftProvider } from './leftMarks';
import { autoFromOf, whatsLeft, type PlaceKey } from './whatsLeft';
import { goLiveCheckQueryKey, goLiveFixHref, useGoLiveCheck } from '../../shared/goLiveCheck';
import { seriesTree, useDateProgramme } from '../data/sessions';
import { setDraftOnScreen } from './copySession';
import { FirstDateSheet } from './FirstDateSheet';
import { HowToPaySheet } from './HowToPaySheet';
import { dateDetailQueryKey, occurrenceProgrammeQueryKey } from '../../shared/selfServeApi';
import type { OnSave } from './WhenSheet';
import { DatesSheet } from './DatesSheet';
import { LinkSheet } from './PaySheets';
import { addDateCommand, cancelCommand, upsertCommand, cancelOneOffCommand, restartFromCommand, uncancelCommand, type OwnerCommand } from '../../shared/seriesCommands';
import { V2 } from './copy';
import type { WriteStep } from './editorModel';
import { EveryBody } from './EveryBody';
import { NightHub } from './NightHub';
import { AddDateButton, AddDateForm, wantsAddDateReopen, clearAddDateReopen, clearStoredAddDate } from './AddDateForm';
import { addDateButton } from '../../shared/addDate';
import { RemoveExtraProvider, removeExtraFor, nextComingAfter } from './RemoveExtra';
import { EventShell } from './EventShell';
import { StripeStrip } from './StripeStrip';
import { GoLiveBar, goLiveFixParam, isDraftEvent, restartRefusal } from './GoLiveBar';
import { pausedCardShows } from './PausedCard';
import { goLiveFixOn, type V2FixTarget } from './goLiveFixV2';
import { OneOffBody, OneOffRows } from './OneOffBody';
import { EventStatus } from './useEventStatus';
import { useSeriesTypes, useSummary } from '../tickets/data';
import { SoldSheet, soldForNight } from './SoldSheet';
import { publicEventRefOf } from '../data/home';
import { useP3RefLink } from '../data/useP3RefLink';
import type { Night as RaffleNightRow } from '../events/eventsModel';
import './v2.css';
import './look.css';

type Tab = 'night' | 'every';

/** "26 Nov" for a chip's second line. */
const dayMonth = (date: string) => {
  const [, m, d] = date.split('-').map(Number);
  return `${d} ${MONTH_NAMES[m - 1].slice(0, 3)}`;
};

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
  const weekly = ws.series.format !== 'one_off';
  const [wasDraft] = useState(draft);
  const coming = upcomingOf(ws.dates, today);
  const chips = coming.slice(0, UPCOMING_PAGE);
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
  const backToUsual = (step: WriteStep, before: Record<string, unknown> | null, label: string) => saveNow([step], [before], label, { showFail: !shell || step.part !== V2.price });
  /** The night card's Where and Description sheets have no error line for a refused save. */
  const saveCard: OnSave = (steps, before, label, opts) => saveNow(steps, before, label, { ...opts, showFail: steps[0]?.part === V2.venue || steps[0]?.part === V2.nightAbout });
  // Back from Tickets or Get paid: what was fixed there must not still be red here.
  useEffect(() => { if (draft && qc.getQueryData(goLiveCheckQueryKey(ws.series.id))) void qc.invalidateQueries({ queryKey: goLiveCheckQueryKey(ws.series.id) }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // ?open=when (flag organiserHomeClassesWeek): open that night's When sheet once, then drop the param
  const wantsWhen = flags.organiserHomeClassesWeek && params.get('open') === 'when';
  const openWhen = wantsWhen && !!nightId && !!picked && picked.id === nightId;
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
  // One answer to "what is left" for the whole page: the red marks, the button's number and its jump.
  const check = useGoLiveCheck(ws.series.id, draft);
  const prog = useDateProgramme(draft && picked ? picked.id : null);
  const missing = draft ? check.data?.eventMissing ?? [] : [];
  const shell = flags.organiserMatchEventPage;
  // A one-off draft with no date to open still shows every box (saved to the event).
  const boxes = shell && draft && !weekly && (!picked || picked.lifecycle_status === 'cancelled');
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
    if (key === 'dates') { if (firstDate && firstDate < today) setFirstDateOpen(true); else setDatesOpen(true); return true; }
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
    // A one-off has no "every" tab; with the shell on, its other fixes use today's fix screen.
    if (shell && !weekly) return false;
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
  const title = !weekly ? (picked ? fullDate(picked.occurrence_date) : (ws.series.name ?? '')) : every ? `Every ${day}` : (picked ? fullDate(picked.occurrence_date).replace(/ \d{4}$/, '') : (ws.series.name ?? ''));
  const scope = every
    ? `Changes here are for every ${day}. A night you changed on its own keeps its change.`
    : 'Changes here are for this night only.';

  // cancel / bring back run at once with no Undo (prototype); a one-off cancels through series.cancel_one_off
  const nightStep = (d: { id: string; version: number }, command: OwnerCommand, series: boolean): WriteStep => (series
    ? { part: V2.cancelNight, target: 'series', id: ws.series.id, version: null, command, order: 1 }
    : { part: V2.cancelNight, target: 'occurrence', id: d.id, version: d.version, command, order: 1 });
  const cancelNight = (reason: string) => saveNow([nightStep(picked!, ws.series.format === 'one_off' ? cancelOneOffCommand(reason) : cancelCommand(reason), ws.series.format === 'one_off')], [], V2.cancelledToast(title), { noUndo: true, quiet: flags.organiserMatchEventPage });
  const [plain, setPlain] = useState<V2ToastState | null>(null);
  const say = (text: string) => setPlain((p) => ({ seq: (p?.seq ?? 0) + 1, text }));
  const ref = publicEventRefOf(ws.series);
  const shareLink = picked && ref && typeof window !== 'undefined'
    ? `${window.location.origin}/event/${encodeURIComponent(ref)}${weekly ? `?occurrenceId=${picked.id}` : ''}` : null;
  // Same test NightCard uses for nightOnSale, or tickets already sold.
  const onlineNight = ticketsSold > 0 || (typesQ.data ?? []).some((t) => t.status === 'on_sale' && (t.occurrenceId == null || (!!picked && t.occurrenceId === picked.id)));
  const hubEl = picked ? (
    <NightHub seriesId={ws.series.id} seriesName={ws.series.name ?? ''} occurrenceId={picked.id} oneOff={!weekly} ticketsSold={ticketsSold} moneyPence={moneyPence} online={flags.organiserMatchEventPage ? onlineNight : undefined} onOpenSold={flags.organiserMatchEventPage ? (flags.organiserMatchSelling ? () => setSoldOpen(true) : goTickets) : undefined} shareLink={shareLink} sheetLink={shareLink ? refLink(shareLink) : null} toast={say}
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
    const r = await saveNow([nightStep(d, uncancelCommand(), false)], [], V2.broughtBackToast(fullDate(d.occurrence_date).replace(/ \d{4}$/, '')), { noUndo: true });
    if (r.ok) openAddedNight(id);
    return r;
  };
  const bringBack = () => saveNow([nightStep(picked!, uncancelCommand(), false)], [], V2.broughtBackToast(title), { noUndo: true, quiet: flags.organiserMatchEventPage });

  // Remove an added date (flag organiserExtraDate): only for a weekly event's date made by hand, today or later.
  const removeCtx = flags.organiserExtraDate && weekly ? removeExtraFor(ws.series.id, ws.series.lifecycle_status, picked, today, saveNow) : null;
  const pageClass = (flags.organiserLookNight ? 'ev2 ev2-page v2-page ev2-look' : 'ev2 ev2-page v2-page') + (shell ? ' evs-page' : '') + (shell && draft ? ' ev2-draft' : '');
  return (
    <LeftProvider value={left}>
    <div className={pageClass} data-testid="ev2-page">
      {shell && <StripeStrip ws={ws} every={every} />}
      {shell && <EventShell ws={ws} weekly={weekly} every={every} picked={picked} coming={coming} day={day} onPick={pickNight} sheetLink={shareLink ? refLink(shareLink) : null} />}
      {!shell && <Link to={P3_PATHS.events} className="ev2-back" data-testid="ev2-back">&larr; Events</Link>}
      {!shell && weekly && (
        <div className="ev2-tabs" role="tablist" aria-label="What you are changing">
          <button type="button" role="tab" aria-selected={!every} className="ev2-tab" data-testid="ev2-tab-night" onClick={() => setTab('night')}>This night</button>
          <button type="button" role="tab" aria-selected={every} className="ev2-tab" data-testid="ev2-tab-every" onClick={() => setTab('every')}>Every {day}</button>
        </div>
      )}
      {!shell && weekly && !every && (
        <div className="ev2-chips" data-testid="ev2-chips">
          {chips.map((d) => {
            const tag = dateTagOf(d, ws.series.lifecycle_status);
            const word = tag === 'cancelled' || tag === 'changed' ? DATE_TAG_WORD[tag] : null;
            const on = picked?.id === d.id;
            return (
              <button key={d.id} type="button" className={on ? 'ev2-chip ev2-chip-on' : 'ev2-chip'} aria-pressed={on} data-testid="ev2-chip" onClick={() => pickNight(d.id)}>
                <span className="ev2-chip-a">{WEEKDAY_NAMES[weekdayOfKey(d.occurrence_date)].slice(0, 3)}</span>
                <span className="ev2-chip-b">{dayMonth(d.occurrence_date)}</span>
                {word && <span className={`ev2-chip-tag ev2-chip-tag-${tag}`}>{word}</span>}
              </button>
            );
          })}
          <button type="button" className="ev2-chip ev2-chip-more" data-testid="ev2-more-dates" onClick={() => setDatesOpen(true)}>
            <span className="ev2-chip-b">More dates</span>
          </button>
        </div>
      )}
      {!shell && <h1 className="ev2-title" data-testid="ev2-title">{title}{flags.organiserExtraDate && weekly && !every && picked?.added_by_hand === true && <>{' '}<span className="x-pill" data-testid="extra-pill">Extra</span></>}</h1>}
      {!shell && weekly && <p className="ev2-scope" data-testid="ev2-scope">{scope}</p>}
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
        {!every && picked && shell && (
          <NightBody ws={ws} date={picked} busy={busy} soldCount={ticketsSold} onOpenTickets={goTickets} onChangeLink={() => { setLinkError(null); setLinkOpen(true); }} onSave={saveNow} onCancelNight={cancelNight} onBringBack={bringBack} onBack={backToUsual}
            undoneId={note?.kind === 'undone' ? note.id : null} onUndone={(id) => setNote({ kind: 'undone', id })} savedId={note?.kind === 'saved' ? note.id : null}
            after={!weekly && !isDraftEvent(ws) && ws.series.lifecycle_status === 'live' ? <EventStatus ws={ws} weekly={false} saveNow={saveNow} busy={busy} onOpenTickets={openTickets} /> : undefined}>
            {hubEl}{!weekly && <OneOffRows ws={ws} date={picked} saveNow={saveNow} onDateSaved={(id) => setNote({ kind: 'saved', id })} />}
          </NightBody>
        )}
        {!every && picked && !shell && (
          <NightCard openWhen={openWhen} soldCount={ticketsSold} onOpenTickets={goTickets} onChangeLink={() => { setLinkError(null); setLinkOpen(true); }} ws={ws} date={picked} busy={busy} onCancelNight={cancelNight} onBringBack={bringBack} onSave={saveCard} onBack={backToUsual} />
        )}
        {!every && picked && !shell && hubEl}
        {boxes && <EveryBody oneOff onOpenTickets={openTickets} onOpenDates={() => setDatesOpen(true)} ws={ws} day="" saveNow={saveNow} busy={busy} />}
        {(weekly || shell) && !every && !boxes && (draft || wasDraft) && <GoLiveBar ws={ws} onFix={goLiveFixOn() ? openFix : undefined} />}
        {!weekly && !every && !shell && <OneOffBody ws={ws} saveNow={saveNow} busy={busy} onOpenTickets={openTickets} />}
        {every && <EveryBody onOpenTickets={openTickets} onOpenDates={() => setDatesOpen(true)} ws={ws} day={day} saveNow={saveNow} busy={busy} pauseParam={pauseParam} onPauseParamUsed={() => dropPause(true)} />}
      </div>
      </RemoveExtraProvider>
      {firstDateOpen && firstDate && <FirstDateSheet date={firstDate} today={today} onSave={moveFirst} onClose={() => setFirstDateOpen(false)} />}
      {paying && <HowToPaySheet ws={ws} send={async ([command]) => (await sendDraft(command)).ok} onClose={() => setPaying(false)} />}
      {linkOpen && <LinkSheet link={ws.series.default_ticket_url ?? ''} busy={busy} error={linkError} onDone={(u) => { void saveLink(u); }} onClose={() => setLinkOpen(false)} />}
      <DatesSheet open={datesOpen} dates={coming} seriesStatus={ws.series.lifecycle_status} onPick={pickFromSheet} onClose={() => setDatesOpen(false)} onAdd={addDate} minDate={today} ws={ws} onAddDate={extraOn && !every ? () => { clearStoredAddDate(ws.series.id); addAfterList.current = true; navigate({ pathname: location.pathname, search: location.search }, { replace: true, preventScrollReset: true }); } : undefined} />
      {extraOn && addFormOpen && !every && (
        <AddDateForm ws={ws} onSaleTypes={(typesQ.data ?? []).filter((t) => t.status === 'on_sale')} onClose={() => setAddFormOpen(false)} onAdded={afterAdded} onOpenNight={openAddedNight} onBringBack={bringBackDate} />
      )}
      {fail && createPortal(<p className="nb-fail" style={{ top: FAIL_TOP }} role="alert" data-testid="save-fail" onClick={clearFail}>{fail}</p>, document.body)}
      <V2Toast toast={plain ?? toast} onDone={(q) => { setPlain(null); onToastDone(q); }} />
    </div>
    </LeftProvider>
  );
}
