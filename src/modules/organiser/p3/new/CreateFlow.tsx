import { Suspense, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { useLondonToday } from '@/hooks/useLondonToday';
import { useOrganiserChoice } from '../../switch/useOrganiserChoice';
import { createBlock } from '../../shared/createModel';
import { checkFlyerFile, FLYER_PROBLEM_COPY } from '../../shared/flyerModel';
import { ORGANISER_HOME_KEY, type HomeOrganiser } from '../../shared/selfServeApi';
import { needsPagePick, PAGE_SET_PARAM } from './pageModel';
import { P3PushedShell } from '../you/surface';
import { P3Link, RetryButton, StateCard } from '../screens/parts';
import { P3_PATHS, p3StartReview } from '../shell/paths';
import { P3_TICKET_PATHS } from '../tickets/paths';
import { useStripe } from '../tickets/data';
import { canSetUpPayouts } from '../../tickets/ticketModel';
import {
  COPY, RESULT_COPY, addChosenDate, backOf, blankCreate, buildableKind, chosenDates, descriptionLine, draftBlock, isUntouched,
  leaveSheetNeeded, leaveWords, liveBlock, notSavedLine, parseAt, parseStoredDraft, priceLine, removeChosenDate, repeatLine, rowProblems, sessionsLine, whenLine, withFirstDate,
  DRAFT_STORE_KEY, NAME_MAX, type CreateDraft, type CreateKind, type KindInfo,
} from './model';
import { useOwnLeaveSheet } from '@/modules/areas/shared/leaveGuard';
import { LANDED_PARAM, changeSeriesOrganiser, claimDraftFor, claimStoredDraft, forgetStoredDraft, moveDraftTo, readEarlyResume, settleLeftCreate, useCreateSave, type EarlyResume } from './useCreateSave';
import { SessionsSheetLook } from './SessionsSheetLook';
import { latestTeachers } from './lastTeachers';
import { rowsOf } from '../data/home';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DescriptionSheet, PriceSheet, RepeatSheetNew, SessionsSheet, VenueSheet } from './sheets';
import { Sheet } from '../screens/Sheet';
import { OnBody } from '../screens/OnBody';
import { flags } from '@/lib/featureFlags';
import { fullDate } from '../../shared/dateWords';
import { useKeptFlyer } from './flyerStore';
import { useTakePasted } from '../v2/pastedFlyer';
import { PastedForCreate } from '../v2/PastedFlyerSheet';
import { ForContext, useSaySending } from './forStore';
import { ForLine, WhoIsItFor, type WhoState } from './WhoIsItFor';
import { adminPickerKey, fetchPickerRows, pickedOrganiser, stillForLine, whoPages } from './adminPicker';
import { applySessionChoices, type DraftFieldKey, type SessionChoice } from './flyerToDraft';
import { fieldSig, flyerCourse, flyerHandoffFor, forgetFlyerHandoff, recordFlyerSave } from './useFlyerRead';
import { CreateStepsV2, HowOftenStep } from './CreateStepsV2';
import { keepForKind, pushLeaveGuard, useSpentGuard, storedDraft } from './CreateStepsV2.parts';
import { NewNightPage } from './NewNightPage';
import { KitLoading, KitScreen, NoSignalBanner, StateBlock } from '../../ui/StateKit';
import { DELETE_DRAFT_TO, QUOTA_COPY } from './serverDraft';
import { StartScreen, startGate } from './StartGate';
import { CAN_CREATE_ROLES } from './serverDraft';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import './create.css';

const CourseNew = lazyWithRetry(() => import('./course/CourseJourney').then((m) => ({ default: m.CourseNew })));

const TITLE = 'New event';
const EVENTS = { to: P3_PATHS.events, label: 'Events' };
/** Option C look for the form step (VITE_ENABLE_ORGANISER_CREATE_LOOK). OFF = today's screen. */
const CREATE_LOOK = import.meta.env.VITE_ENABLE_ORGANISER_CREATE_LOOK === 'true';

function LookCard({ label, testId, children }: { label: string; testId: string; children: ReactNode }) {
  return (
    <section className="p3-card p3-tight p3-look-card" data-testid={testId}>
      <h2 className="p3-look-label">{label}</h2>
      {children}
    </section>
  );
}

function Frame({ title, back, end, children, testId }: { title: string; back: { to: string; label: string }; end?: ReactNode; children: ReactNode; testId: string }) {
  return (
    <P3PushedShell title={title} back={back} topBarEnd={end} testId={testId}>
      <div className="p3-stack p3-new-flow">{useContext(ForContext)?.line}{children}</div>
    </P3PushedShell>
  );
}

// ---- C2 which page (2+ pages only) --------------------------------------------------------

function PageStep({ kind, organisers, selectedId }: { kind: KindInfo; organisers: HomeOrganiser[]; selectedId: string | null }) {
  const navigate = useNavigate();
  const [chosen, setChosen] = useState(selectedId ?? organisers[0]?.id ?? null);
  return (
    <Frame title={TITLE} back={backOf('page', kind.kind, selectedId, organisers.length)} testId="p3-new-page">
      <h2 className="p3-h2">{COPY.pageTitle}</h2>
      <p className="p3-note">{COPY.pageNote}</p>
      <div className="p3-stack-s" role="radiogroup" aria-label="Pages">
        {organisers.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={o.id === chosen} className="p3-choice" onClick={() => setChosen(o.id)} data-testid="p3-new-page-row" data-org={o.id}>
            <span className="p3-row-t">{o.id === chosen ? '\u2713 ' : ''}{o.name}</span>
          </button>
        ))}
      </div>
      <button type="button" className="p3-btn" disabled={!chosen} onClick={() => { if (!chosen) return; moveDraftTo(chosen); navigate(P3_PATHS.createStep('form', kind.kind, chosen)); }} data-testid="p3-new-page-continue">Continue</button>
    </Frame>
  );
}

// ---- C3.. the form ------------------------------------------------------------------------

/**
 * The draft a form opens with. One whose create landed opens its event page ONLY when this URL
 * names it (the same screen reloaded, review 1 F1); any other way in forgets it and starts blank
 * (review 2 R2-2), so it never takes over the next New event.
 */
function bootDraft(kind: CreateKind, landedId: string | null, earlyOn: boolean): { draft: CreateDraft; open: string | null; resume?: EarlyResume } {
  const stored = storedDraft();
  // S2.2b B2 (switch ON): this tab's early draft, reloaded, keeps its form and syncs what was typed since
  const early = stored?.created && stored.seriesId === landedId ? readEarlyResume(stored.seriesId) : null;
  // a Save that stopped with a stored flyer still to upload reopens too, whatever the switch
  const resume = early && (earlyOn || early.coverLeft) ? early : null;
  if (stored && resume) return { draft: stored, open: null, resume };
  if (stored?.created) {
    forgetStoredDraft();
    return stored.seriesId === landedId ? { draft: stored, open: stored.seriesId } : { draft: blankCreate(kind), open: null };
  }
  return { draft: stored && stored.kind === kind ? stored : blankCreate(kind), open: null };
}

function Row({ title, value, action, onClick, testId, disabled }: { title: string; value: string; action: string; onClick: () => void; testId: string; disabled: boolean }) {
  return (
    <button type="button" className="p3-new-row" onClick={onClick} disabled={disabled} data-testid={testId}>
      <span className="p3-grow">
        <span className="p3-row-t">{title}</span><br />
        <span className="p3-row-s">{value}</span>
      </span>
      <span className="p3-new-act">{action}</span>
    </button>
  );
}

type SheetName = 'venue' | 'repeat' | 'sessions' | 'price' | 'description' | null;

function FormStep({ kind, organiser, pageCount }: { kind: KindInfo; organiser: HomeOrganiser; pageCount: number }) {
  const navigate = useNavigate();
  const today = useLondonToday();
  const [params] = useSearchParams();
  const [boot] = useState(() => { keepForKind(kind.kind, null); return bootDraft(kind.kind, params.get(LANDED_PARAM), flags.organiserDraftV2); });
  const [d, setD] = useState<CreateDraft>(boot.draft);
  // Start from a flyer: what the reader found, kept in memory for this draft only (a reload drops it)
  const [flyer] = useState(() => (boot.open ? null : flyerHandoffFor(boot.draft.seriesId)));
  const [choices, setChoices] = useState<SessionChoice[]>(() => flyer?.sessionChoices ?? []);
  const dNow = useRef(d);
  useEffect(() => { dNow.current = d; }, [d]);
  // the flyer is the cover, uploaded only by the normal save
  const [cover, setCover] = useState<File | null>(() => flyer?.file ?? null);
  useKeptFlyer({ seriesId: d.seriesId, cover, setCover, off: !!boot.open });
  useTakePasted(setCover, !!boot.open);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetName>(null);
  // The leave question opens OVER an open sheet, so what is typed in that sheet is still there after Keep editing.
  const [leaving, setLeaving] = useState(false);
  const [leaveTo, setLeaveTo] = useState<string>(P3_PATHS.events);
  const [guard, setGuard] = useState(0);
  const guardOn = useRef(false);
  const [addDate, setAddDate] = useState('');
  // an admin creating for someone: null for everyone else
  const forPage = useContext(ForContext);
  const ownPage = !forPage || forPage.own;
  const save = useCreateSave({ draft: d, cover, organiser, today, earlyOn: flags.organiserDraftV2, resume: boot.resume, admin: forPage, onCreated: () => {
    if (flyer) { recordFlyerSave(flyer, dNow.current); forgetFlyerHandoff(); }
    setD((x) => ({ ...x, created: true }));
  } });

  // review 2 R2-2: leaving a draft that exists (the partial or details screen, by any link) forgets it here
  const exists = useRef(false);
  const stateNow = save.state.s;
  useEffect(() => { exists.current = stateNow === 'partial' || stateNow === 'details' || stateNow === 'discardFailed'; }, [stateNow]);
  useEffect(() => () => { if (exists.current) forgetStoredDraft(); }, []);
  const preview = useMemo(() => {
    if (!cover || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return null;
    return URL.createObjectURL(cover);
  }, [cover]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  // Kept across steps and a reload (the photo too: useKeptFlyer): a convenience, so storage that is off changes nothing.
  // review 2 R2-1: `created` lives in d, so a write after the create keeps it
  useEffect(() => {
    if (boot.open) return;
    try { window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify({ ...d, organiserId: organiser.id })); } catch { /* storage off */ }
  }, [d, boot.open, organiser.id]);
  // review 1 F8: while a sheet is open the page behind it does not scroll
  useEffect(() => {
    const main = sheet || leaving ? document.querySelector<HTMLElement>('main[data-testid="p3-new-form"]') : null;
    if (!main) return;
    const was = main.style.overflow;
    main.style.overflow = 'hidden';
    return () => { main.style.overflow = was; };
  }, [sheet, leaving]);

  const set = (p: Partial<CreateDraft>) => setD((x) => ({ ...x, ...p }));
  const hasCover = !!cover || save.coverUploaded;
  const untouched = isUntouched(d, hasCover);
  const problems = rowProblems(d, today);
  const draftWhy = draftBlock(d, today);
  const liveWhy = liveBlock(d, today, hasCover);
  const busy = save.state.s === 'busy';
  useSaySending(save.sending || (stateNow !== 'idle' && stateNow !== 'failed'));
  const failedRef = useRef<HTMLDivElement>(null);
  const isFailed = save.state.s === 'failed';
  useEffect(() => {
    if (!isFailed || !failedRef.current) return;
    failedRef.current.scrollIntoView?.({ block: 'center' });
    failedRef.current.focus();
  }, [isFailed]);
  const teachersOn = flags.organiserPeoplePicker && flags.organiserP3;
  const homeNow = useOrganiserChoice().home.data;
  const teachPrefill = useQuery({
    queryKey: ['teach-prefill', organiser.id],
    queryFn: () => latestTeachers(homeNow ? rowsOf(homeNow, organiser.id) : []),
    staleTime: 5 * 60 * 1000,
    enabled: flags.teachPrefill && teachersOn && CREATE_LOOK && !!organiser.id && !!homeNow && ownPage,
  }).data ?? null;
  const stripeState = useStripe(flags.stripeNudgeV2 && CREATE_LOOK && ownPage ? organiser.id : undefined).state;
  const back = backOf('form', kind.kind, organiser.id, pageCount);
  const cancel = () => {
    // A draft already on the server: Cancel saves all of it (dates, sessions, flyer) and leaves; nothing is lost, so no warning (B82).
    if (d.created && !draftWhy) { void save.run(false, P3_PATHS.events); return; }
    if (!untouched) { setLeaveTo(P3_PATHS.events); setLeaving(true); return; }
    forgetFlyerHandoff();
    forgetStoredDraft();
    navigate(P3_PATHS.events);
  };
  // Option C leave guard: Back, Cancel and the phone back open the sheet; a tab close or reload asks the browser.
  const guardNow = CREATE_LOOK && (!!sheet || leaveSheetNeeded(d, hasCover)) && (stateNow === 'idle' || stateNow === 'busy' || stateNow === 'failed');
  const leave = useOwnLeaveSheet(guardNow, leaving, () => setLeaving(true));
  useEffect(() => {
    if (!guardNow) return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.('[data-testid="org-back"]');
      if (!a) return;
      e.preventDefault();
      e.stopPropagation();
      setLeaveTo(back.to);
      setLeaving(true);
    };
    const onPop = () => {
      if (!guardOn.current) return;
      guardOn.current = false;
      setLeaveTo(back.to);
      setLeaving(true);
    };
    const onUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    if (pushLeaveGuard()) guardOn.current = true;
    document.addEventListener('click', onClick, true);
    window.addEventListener('popstate', onPop);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [guardNow, guard, back.to]);
  useSpentGuard(guardNow || save.state.s === 'discarding' || save.state.s === 'partial', guardOn); // a discard or a half save keeps its screen
  const keepEditing = () => { setLeaving(false); setGuard((g) => g + 1); };
  const leaveNow = () => { guardOn.current = false; forgetFlyerHandoff(); forgetStoredDraft(); leave(() => navigate(leaveTo)); };
  const end = (
    <button type="button" className="p3-link p3-new-top-end" onClick={cancel} disabled={busy} data-testid="p3-new-cancel">Cancel</button>
  );
  const title = `New event: ${kind.label}`;

  if (boot.open) return <Navigate to={P3_PATHS.event(boot.open)} replace />;

  const pickCover = (file: File | undefined) => {
    if (!file) return;
    const problem = checkFlyerFile(file);
    if (problem) { setCoverError(FLYER_PROBLEM_COPY[problem]); return; }
    setCoverError(null);
    setCover(file);
  };
  // review D1 (R16): the flyer (or any picked photo) can be dropped before saving; the next save sends no cover
  const removeCover = () => {
    setCoverError(null);
    setCover(null);
  };

  // The draft exists but not all of it saved: say what, and offer every way out.
  if (save.state.s === 'partial' || save.state.s === 'discarding' || save.state.s === 'discardFailed') {
    const st = save.state;
    return (
      <Frame title={title} back={EVENTS} testId="p3-new-form">
        <StateCard title={RESULT_COPY.partTitle} testId="p3-new-partial-error">
          {st.s === 'partial' && <p data-testid="p3-new-partial-left">{notSavedLine(st.left, today)}</p>}
          {st.s === 'partial' && st.message && <p>{st.message}</p>}
          {st.s === 'discardFailed' && <p className="p3-error">{RESULT_COPY.discardFailed}</p>}
          <p>{RESULT_COPY.partBody}</p>
          <div className="p3-stack-s">
            <button type="button" className="p3-btn" disabled={st.s === 'discarding'} onClick={() => void save.retry()} data-testid="p3-new-retry">Try again</button>
            <Link className="p3-btn p3-btn-line p3-new-linkbtn" to={P3_PATHS.event(d.seriesId)} onClick={() => forgetStoredDraft()} data-testid="p3-new-open">Open the draft</Link>
            <button type="button" className="p3-btn p3-btn-line p3-danger-t" disabled={st.s === 'discarding'} onClick={() => void save.discard()} data-testid="p3-new-discard">
              {st.s === 'discarding' ? 'Discarding\u2026' : 'Discard it'}
            </button>
          </div>
        </StateCard>
      </Frame>
    );
  }
  if (save.state.s === 'details') {
    return (
      <Frame title={title} back={EVENTS} testId="p3-new-form">
        <StateCard title={RESULT_COPY.detailsTitle} testId="p3-new-details">
          <p>{RESULT_COPY.detailsBody(d.name)}</p>
          <div className="p3-stack-s">
            <P3Link to={p3StartReview(organiser.id)} testId="p3-new-details-go">Answer the questions</P3Link>
            <P3Link to={P3_PATHS.event(d.seriesId)} testId="p3-new-open">Not now, open the draft</P3Link>
          </div>
        </StateCard>
      </Frame>
    );
  }

  const failed = save.state.s === 'failed' ? save.state : null;
  // a "check this" mark shows while that field is still what the flyer said, and clears once it is changed
  const mark = (...ks: DraftFieldKey[]) => (flyer && ks.some((k) => flyer.doubtful.includes(k) && fieldSig(d, k) === fieldSig(flyer.initial, k))
    ? <span className="p3-tag p3-new-check" data-testid={`p3-new-check-${ks[0]}`}>Check this</span> : null);
  const ticksFor = (cs: readonly SessionChoice[]) => applySessionChoices({ ...d, sessions: flyer?.baseSessions ?? [] }, cs);
  // the tick list shows until the organiser changes the sessions another way (the Sessions sheet)
  const showTicks = !!flyer && choices.length > 0 && fieldSig(d, 'sessions') === fieldSig(ticksFor(choices), 'sessions');
  const toggle = (id: string) => {
    const next = choices.map((c) => (c.id === id ? { ...c, ticked: !c.ticked } : c));
    setChoices(next);
    set({ sessions: ticksFor(next).sessions });
  };
  const noTimes = !d.sessions.some((x) => x.start && x.end);
  const whenTitle = kind.when === 'repeat' ? 'Starts' : 'Date';
  return (
    <Frame title={title} back={back} end={end} testId="p3-new-form">
      {/* F-15: an onboarding refusal opens the shared gate sheet (useCreateSave), so only other failures show here */}
      {failed && (
        <div ref={failedRef} tabIndex={-1} data-testid="p3-new-failed-wrap" style={{ outline: 'none' }}>
          <StateCard title={RESULT_COPY.nothingSaved} testId="p3-new-failed-error">
            <p>{failed.message} Not saved. Your choices are still here.</p>
            <RetryButton onClick={() => void save.retry()} />
          </StateCard>
        </div>
      )}
      {/* S2.2 (organiserDraftV2): the early create was refused; every typed character stays in the form */}
      {save.early.s === 'refused' && !failed && (
        <div data-testid="p3-new-early-refused">
          {save.early.offline ? <NoSignalBanner testId="p3-new-early-offline" /> : (
            <StateCard title={save.early.synced ? RESULT_COPY.partTitle : RESULT_COPY.nothingSaved} testId="p3-new-early-error">
              <p data-testid="p3-new-early-text">{save.early.quota.text}</p>
              {save.early.quota.showDeleteLink && <P3Link to={DELETE_DRAFT_TO} testId="p3-new-early-delete">{QUOTA_COPY.deleteLink}</P3Link>}
            </StateCard>
          )}
          <RetryButton onClick={() => void save.retryEarly()} />
        </div>
      )}

      {flyer && flyer.notes.length > 0 && (
        <div className="p3-card p3-stack-s p3-new-flyer-notes" data-testid="p3-new-flyer-notes">
          <strong>{flyer.notes.some((n) => n.code === 'from_link') ? 'Read from your link' : 'From your flyer'}</strong>
          <ul className="p3-new-flyer-found">
            {flyer.notes.map((n) => <li key={n.code} data-testid={`p3-new-flyer-note-${n.code}`}>{n.text}</li>)}
          </ul>
        </div>
      )}

      {CREATE_LOOK ? (<>
      <div className="p3-card p3-stack-s" data-testid="p3-new-photo">
        <strong>FLYER</strong>
        {preview && <img className="p3-new-cover" src={preview} alt="Your cover photo" loading="lazy" decoding="async" data-testid="p3-new-cover-preview" />}
        {!preview && cover && <p className="p3-ok" data-testid="p3-new-cover-picked">Photo picked: {cover.name}</p>}
        <label className="p3-btn p3-btn-line p3-file p3-new-file" data-testid="p3-new-cover-label">
          {cover ? 'Choose a different photo' : 'Add a photo'}
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => pickCover(e.target.files?.[0])} data-testid="p3-new-cover-input" />
        </label>
        {cover && !d.created && <button type="button" className="p3-btn p3-btn-line p3-new-file" disabled={busy} onClick={removeCover} data-testid="p3-new-cover-remove">Remove photo</button>}
        {coverError ? <p className="p3-error" data-testid="p3-new-cover-error">{coverError}</p> : <p className="p3-note">{cover ? `${COPY.photoNote} Needed to go live.` : `A flyer is required to continue. ${COPY.photoNote}`}</p>}
      </div>

      <div className="p3-card p3-stack-s">
        <label className="p3-field" htmlFor="p3-new-name">Name</label>
        {mark('name')}
        <input id="p3-new-name" className="p3-in" value={d.name} maxLength={NAME_MAX} disabled={busy} placeholder="For example Friday Bachata at The Loft"
          onChange={(e) => set({ name: e.target.value })} data-testid="p3-new-name" />
        {problems.name ? <p className="p3-error" data-testid="p3-new-name-problem">{problems.name}</p> : <p className="p3-note">Up to {NAME_MAX} letters. Needed to save.</p>}
      </div>

      <LookCard label="WHEN" testId="p3-look-when">
        {kind.when === 'dates' ? (
          <div className="p3-new-inline" data-testid="p3-new-dates">
            <span className="p3-row-t">Dates</span>
            <span className="p3-row-s">Each date gets the same sessions. Change one date later on the event page.</span>
            {chosenDates(d).length === 0 && <p className="p3-note" data-testid="p3-new-dates-empty">{COPY.noDates} Up to 30 upcoming dates can be listed at once.</p>}
            {chosenDates(d).map((x) => (
              <div key={x} className="p3-new-date" data-testid="p3-new-date">
                <span className="p3-row-t">{fullDate(x, today)}</span>
                <button type="button" className="p3-link" disabled={busy} onClick={() => setD((v) => removeChosenDate(v, x))}>Remove</button>
              </div>
            ))}
            <label className="p3-field" htmlFor="p3-new-add-date">Add a date</label>
            <div className="p3-new-time">
              <input id="p3-new-add-date" className="p3-in" type="date" min={today} value={addDate} disabled={busy} onChange={(e) => setAddDate(e.target.value)} data-testid="p3-new-add-date" />
              <button type="button" className="p3-btn p3-btn-line" disabled={!addDate || busy} aria-describedby={!addDate ? 'p3-new-add-why' : undefined}
                onClick={() => { setD((v) => addChosenDate(v, addDate)); setAddDate(''); }} data-testid="p3-new-add-date-go">Add</button>
            </div>
            {!addDate && <p className="p3-note" id="p3-new-add-why">Pick a date above, then tap Add.</p>}
          </div>
        ) : (
          <div className="p3-new-inline">
            <label className="p3-row-t" htmlFor="p3-new-first">{whenTitle}</label>
            <input id="p3-new-first" className="p3-in" type="date" min={today} value={d.firstDate} disabled={busy}
              onChange={(e) => setD((v) => withFirstDate(v, e.target.value))} data-testid="p3-new-first" />
            {d.firstDate && <span className="p3-row-s">{whenLine(d, today)}</span>}
          </div>
        )}
        {mark('firstDate', 'extraDates')}
        {kind.when === 'repeat' && (
          <Row title="Repeats" value={repeatLine(d, today)} action="Change" onClick={() => setSheet('repeat')} disabled={busy} testId="p3-new-row-repeat" />
        )}
        {problems.when && <p className="p3-error" data-testid="p3-new-when-problem">{problems.when}</p>}
      </LookCard>
      <LookCard label="CLASSES AND PARTIES" testId="p3-look-sessions">
        <Row title="Sessions" value={noTimes ? 'Party, no times yet' : sessionsLine(d)} action={noTimes ? 'Add >' : 'Change >'} onClick={() => setSheet('sessions')} disabled={busy} testId="p3-new-row-sessions" />
        {mark('sessions')}
        {showTicks && (
          <div className="p3-new-ticks" data-testid="p3-new-ticks">
            <span className="p3-row-s">Sessions on the flyer: only the ticked ones are added.</span>
            {choices.map((c) => (
              <label key={c.id} className="p3-new-tick">
                <input type="checkbox" checked={c.ticked} disabled={busy} onChange={() => toggle(c.id)} data-testid={`p3-new-tick-${c.id}`} />
                <span>{c.label}{c.start ? ` ${c.start}${c.end ? `\u2013${c.end}` : ''}` : ''}</span>
              </label>
            ))}
          </div>
        )}
        {problems.sessions && <p className="p3-error" data-testid="p3-new-sessions-problem">{problems.sessions}</p>}
      </LookCard>
      <LookCard label="WHERE" testId="p3-look-where">
        <Row title="Venue" value={d.venue ? [d.venue.name, d.venue.place].filter(Boolean).join(', ') : 'Not set'} action={d.venue ? 'Change' : 'Pick'} onClick={() => setSheet('venue')} disabled={busy} testId="p3-new-row-venue" />
        {mark('venue')}
        {flyer?.venueSaid && !d.venue && <p className="p3-note" data-testid="p3-new-venue-said">Flyer says: {flyer.venueSaid}</p>}
      </LookCard>
      <LookCard label="PRICE" testId="p3-look-price">
        <Row title="Price" value={priceLine(d)} action={d.pay.length ? 'Change' : 'Pick'} onClick={() => setSheet('price')} disabled={busy} testId="p3-new-row-price" />
        {mark('prices', 'ticketUrl')}
        {problems.price && <p className="p3-error" data-testid="p3-new-price-row-problem">{problems.price}</p>}
      </LookCard>
      <LookCard label="RAFFLE" testId="p3-look-raffle">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="p3-row-t" data-testid="p3-new-raffle-label">{d.raffle ? 'Raffle: On' : 'Raffle: Off'}</p>
            <p className="p3-note">Dancers can enter a free draw for your guest list.</p>
          </div>
          <button type="button" role="switch" aria-checked={!!d.raffle} aria-label="Raffle" disabled={busy}
            onClick={() => set({ raffle: !d.raffle })} data-testid="p3-new-raffle-switch"
            className="shrink-0 min-h-[44px] min-w-[52px] px-2 flex items-center justify-center disabled:opacity-50">
            <span className="block h-[26px] w-[44px] rounded-full relative" style={{ background: d.raffle ? 'var(--p3-accent, #7c3aed)' : '#6b7280' }}>
              <span className="absolute top-[3px] h-[20px] w-[20px] rounded-full bg-white" style={{ left: d.raffle ? 21 : 3 }} />
            </span>
          </button>
        </div>
      </LookCard>
      <LookCard label="DESCRIPTION" testId="p3-look-description">
        <Row title="Description" value={descriptionLine(d)} action="Change >" onClick={() => setSheet('description')} disabled={busy} testId="p3-new-row-description" />
      </LookCard>
      </>) : (<>
      <div className="p3-card p3-stack-s">
        <label className="p3-field" htmlFor="p3-new-name">Name</label>
        {mark('name')}
        <input id="p3-new-name" className="p3-in" value={d.name} maxLength={NAME_MAX} disabled={busy} placeholder="For example Friday Bachata at The Loft"
          onChange={(e) => set({ name: e.target.value })} data-testid="p3-new-name" />
        {problems.name ? <p className="p3-error" data-testid="p3-new-name-problem">{problems.name}</p> : <p className="p3-note">Up to {NAME_MAX} letters. Needed to save.</p>}
      </div>

      <div className="p3-card p3-tight" data-testid="p3-new-rows">
        <Row title="Venue" value={d.venue ? [d.venue.name, d.venue.place].filter(Boolean).join(', ') : 'Not set'} action={d.venue ? 'Change' : 'Pick'} onClick={() => setSheet('venue')} disabled={busy} testId="p3-new-row-venue" />
        {mark('venue')}
        {flyer?.venueSaid && !d.venue && <p className="p3-note" data-testid="p3-new-venue-said">Flyer says: {flyer.venueSaid}</p>}
        {kind.when === 'dates' ? (
          <div className="p3-new-inline" data-testid="p3-new-dates">
            <span className="p3-row-t">Dates</span>
            <span className="p3-row-s">Each date gets the same sessions. Change one date later on the event page.</span>
            {chosenDates(d).length === 0 && <p className="p3-note" data-testid="p3-new-dates-empty">{COPY.noDates} Up to 30 upcoming dates can be listed at once.</p>}
            {chosenDates(d).map((x) => (
              <div key={x} className="p3-new-date" data-testid="p3-new-date">
                <span className="p3-row-t">{fullDate(x, today)}</span>
                <button type="button" className="p3-link" disabled={busy} onClick={() => setD((v) => removeChosenDate(v, x))}>Remove</button>
              </div>
            ))}
            <label className="p3-field" htmlFor="p3-new-add-date">Add a date</label>
            <div className="p3-new-time">
              <input id="p3-new-add-date" className="p3-in" type="date" min={today} value={addDate} disabled={busy} onChange={(e) => setAddDate(e.target.value)} data-testid="p3-new-add-date" />
              <button type="button" className="p3-btn p3-btn-line" disabled={!addDate || busy} aria-describedby={!addDate ? 'p3-new-add-why' : undefined}
                onClick={() => { setD((v) => addChosenDate(v, addDate)); setAddDate(''); }} data-testid="p3-new-add-date-go">Add</button>
            </div>
            {!addDate && <p className="p3-note" id="p3-new-add-why">Pick a date above, then tap Add.</p>}
          </div>
        ) : (
          <div className="p3-new-inline">
            <label className="p3-row-t" htmlFor="p3-new-first">{whenTitle}</label>
            <input id="p3-new-first" className="p3-in" type="date" min={today} value={d.firstDate} disabled={busy}
              onChange={(e) => setD((v) => withFirstDate(v, e.target.value))} data-testid="p3-new-first" />
            {d.firstDate && <span className="p3-row-s">{whenLine(d, today)}</span>}
          </div>
        )}
        {mark('firstDate', 'extraDates')}
        {kind.when === 'repeat' && (
          <Row title="Repeats" value={repeatLine(d, today)} action="Change" onClick={() => setSheet('repeat')} disabled={busy} testId="p3-new-row-repeat" />
        )}
        {problems.when && <p className="p3-error" data-testid="p3-new-when-problem">{problems.when}</p>}
        <Row title="Sessions" value={sessionsLine(d)} action={d.sessions.length ? 'Change' : 'Add'} onClick={() => setSheet('sessions')} disabled={busy} testId="p3-new-row-sessions" />
        {mark('sessions')}
        {showTicks && (
          <div className="p3-new-ticks" data-testid="p3-new-ticks">
            <span className="p3-row-s">Sessions on the flyer: only the ticked ones are added.</span>
            {choices.map((c) => (
              <label key={c.id} className="p3-new-tick">
                <input type="checkbox" checked={c.ticked} disabled={busy} onChange={() => toggle(c.id)} data-testid={`p3-new-tick-${c.id}`} />
                <span>{c.label}{c.start ? ` ${c.start}${c.end ? `\u2013${c.end}` : ''}` : ''}</span>
              </label>
            ))}
          </div>
        )}
        {problems.sessions && <p className="p3-error" data-testid="p3-new-sessions-problem">{problems.sessions}</p>}
        <Row title="Price" value={priceLine(d)} action={d.pay.length ? 'Change' : 'Pick'} onClick={() => setSheet('price')} disabled={busy} testId="p3-new-row-price" />
        {mark('prices', 'ticketUrl')}
        {problems.price && <p className="p3-error" data-testid="p3-new-price-row-problem">{problems.price}</p>}
      </div>

      <div className="p3-card p3-stack-s" data-testid="p3-new-photo">
        <strong>Cover photo</strong>
        {preview && <img className="p3-new-cover" src={preview} alt="Your cover photo" loading="lazy" decoding="async" data-testid="p3-new-cover-preview" />}
        {!preview && cover && <p className="p3-ok" data-testid="p3-new-cover-picked">Photo picked: {cover.name}</p>}
        <label className="p3-btn p3-btn-line p3-file p3-new-file" data-testid="p3-new-cover-label">
          {cover ? 'Choose a different photo' : 'Add a photo'}
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => pickCover(e.target.files?.[0])} data-testid="p3-new-cover-input" />
        </label>
        {cover && !d.created && <button type="button" className="p3-btn p3-btn-line p3-new-file" disabled={busy} onClick={removeCover} data-testid="p3-new-cover-remove">Remove photo</button>}
        {coverError ? <p className="p3-error" data-testid="p3-new-cover-error">{coverError}</p> : <p className="p3-note">{cover ? `${COPY.photoNote} Needed to go live.` : `A flyer is required to continue. ${COPY.photoNote}`}</p>}
      </div>

      </>)}

      {busy && <p className="p3-ok" role="status" data-testid="p3-new-saving">Saving&hellip;</p>}
      <div className="p3-new-foot">
        <button type="button" className="p3-btn p3-btn-line" disabled={busy || !!draftWhy} aria-describedby="p3-new-draft-why" onClick={() => void save.run(false)} data-testid="p3-new-save-draft">Save draft</button>
        <button type="button" className="p3-btn" disabled={busy || !!liveWhy} aria-describedby="p3-new-live-why" onClick={() => void save.run(true)} data-testid="p3-new-go-live">Go live</button>
        <p className="p3-new-why" id="p3-new-live-why" data-testid="p3-new-live-why">{liveWhy ?? 'Ready to go live.'}</p>
        {draftWhy && <p className="p3-new-why" id="p3-new-draft-why" data-testid="p3-new-draft-why">{draftWhy}</p>}
      </div>

      {sheet === 'venue' && <VenueSheet onPick={(v) => { set({ venue: v }); setSheet(null); }} onClose={() => setSheet(null)} />}
      {sheet === 'repeat' && <RepeatSheetNew d={d} today={today} onChange={(r) => set({ repeat: r })} onClose={() => setSheet(null)} />}
      {sheet === 'sessions' && CREATE_LOOK && <SessionsSheetLook hidden={leaving} forms={d.sessions} venueId={d.venue?.id ?? null} teachers={teachersOn} prefill={flags.teachPrefill && teachersOn ? teachPrefill : null} onDone={(s) => { set({ sessions: s }); setSheet(null); }} onClose={() => setSheet(null)} />}
      {sheet === 'sessions' && !CREATE_LOOK && <SessionsSheet d={d} today={today} teachers={CREATE_LOOK && flags.organiserPeoplePicker && flags.organiserP3} onChange={(s) => set({ sessions: s })} onClose={() => setSheet(null)} />}
      {sheet === 'description' && CREATE_LOOK && <DescriptionSheet value={d.description} onSave={(v) => { set({ description: v }); setSheet(null); }} onClose={() => setSheet(null)} />}
      {sheet === 'price' && <PriceSheet d={d} today={today} onChange={set} onClose={() => setSheet(null)}
        stripe={CREATE_LOOK && flags.stripeNudgeV2 && canSetUpPayouts(organiser.role) && stripeState !== null ? { connected: stripeState === 'connected', busy, why: draftWhy, onConnect: () => { setSheet(null); void save.run(false, P3_TICKET_PATHS.getPaid(organiser.id)); } } : undefined} />}
      {leaving && CREATE_LOOK && (
        <OnBody>
          <Sheet title={leaveWords(d, draftWhy, true).title} onClose={keepEditing}>
            <p className="p3-note">{leaveWords(d, draftWhy, true).body}</p>
            <button type="button" className="p3-btn" onClick={keepEditing} data-testid="p3-new-keep-editing">Keep editing</button>
            <button type="button" className="p3-btn p3-btn-line p3-danger-t" onClick={leaveNow} data-testid="p3-new-leave-discard">Leave without saving</button>
          </Sheet>
        </OnBody>
      )}
      {leaving && !CREATE_LOOK && (
        <OnBody>
          <Sheet title={leaveWords(d, draftWhy, false).title} onClose={() => setLeaving(false)}>
            <p className="p3-note">{leaveWords(d, draftWhy, false).body}</p>
            <button type="button" className="p3-btn" onClick={() => setLeaving(false)} data-testid="p3-new-keep-going">Keep going</button>
            <button type="button" className="p3-btn p3-btn-line" disabled={!!draftWhy} aria-describedby={draftWhy ? 'p3-new-leave-why' : undefined}
              onClick={() => { setLeaving(false); void save.run(false); }} data-testid="p3-new-leave-save">Save as a draft and leave</button>
            {draftWhy && <p className="p3-note" id="p3-new-leave-why">{draftWhy}</p>}
            <button type="button" className="p3-btn p3-btn-line p3-danger-t" onClick={() => { forgetFlyerHandoff(); forgetStoredDraft(); leave(() => navigate(P3_PATHS.events)); }} data-testid="p3-new-leave-discard">Leave without saving</button>
          </Sheet>
        </OnBody>
      )}
    </Frame>
  );
}

// ---- the route target ---------------------------------------------------------------------

/** The form for a picked kind and page, in the look the switches ask for. */
function formFor(kind: KindInfo, organiser: HomeOrganiser, pageCount: number): ReactNode {
  const key = `${kind.kind}|${organiser.id}`;
  if (flags.organiserMatchCreate) return <NewNightPage key={key} kind={kind} organiser={organiser} pageCount={pageCount} />;
  if (flags.organiserLookCreate) return <CreateStepsV2 key={key} kind={kind} organiser={organiser} pageCount={pageCount} />;
  return <FormStep key={key} kind={kind} organiser={organiser} pageCount={pageCount} />;
}

const NO_PAGE_DRAFT = 'Your earlier draft has no page. Start again.';

/**
 * New event for an admin: "Who is it for?" first, then the same steps with "For X". The organiser is only ever the picker's row
 * named by `?o=`, never the admin's own page instead.
 */
function AdminCreate({ mine, mineLoading }: { mine: HomeOrganiser[]; mineLoading: boolean }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const rows = useQuery({ queryKey: adminPickerKey, queryFn: fetchPickerRows, staleTime: 5 * 60 * 1000 });
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const pages = useMemo(() => whoPages(rows.data ?? [], mine), [rows.data, mine]);
  const page = mineLoading ? null : pages.find((p) => p.id === params.get('o') && p.live) ?? null;
  const pageId = page?.id ?? null;
  // in render, before any step below reads the stored draft
  const claimed = useMemo(() => claimDraftFor(pageId, true), [pageId]);

  if (!page) {
    // Change, and Back from step 1, say where they came from: a pick returns there with the new organiser and the same draft.
    const from = (location.state as { from?: string } | null)?.from ?? null;
    const pick = async (id: string) => {
      setError(null);
      if (from === null) { navigate(P3_PATHS.createFor(id)); return; }
      const back = new URLSearchParams(from);
      const was = back.get('o');
      const goTo = (o: string) => { back.set('o', o); navigate(`${P3_PATHS.create}?${back.toString()}`, { replace: true }); };
      // Back may have left a form whose early create is still out: its row is not known until the reply
      const out = storedDraft()?.seriesId;
      const waiting = out ? settleLeftCreate(out) : null;
      if (waiting) setChanging(true);
      const left = waiting ? await waiting : null;
      if (waiting) setChanging(false);
      if (left === 'late') { setError(stillForLine(pages.find((p) => p.id === was)?.name ?? 'the first organiser')); goTo(was ?? id); return; }
      const held = storedDraft();
      // the link was read before that create landed: it gains the sid, so the form keeps the typing
      if (left === 'settled' && held?.created) back.set(LANDED_PARAM, held.seriesId);
      if (id === was) { goTo(id); return; }
      if (held?.created && held.seriesId === back.get(LANDED_PARAM)) {
        setChanging(true);
        try {
          await changeSeriesOrganiser(held.seriesId, id);
        } catch {
          setError(stillForLine(pages.find((p) => p.id === was)?.name ?? 'the first organiser'));
          goTo(was ?? id);
          return;
        } finally {
          setChanging(false);
        }
        void queryClient.invalidateQueries({ queryKey: ORGANISER_HOME_KEY });
      }
      moveDraftTo(id);
      goTo(id);
    };
    const failed = !rows.data && (rows.isError || rows.isPaused);
    const state: WhoState = failed ? { s: 'error', onRetry: () => void rows.refetch() }
      : !rows.data || mineLoading || changing ? { s: 'loading' }
      : { s: 'ready', pages };
    return <WhoIsItFor state={state} onPick={(id) => void pick(id)} />;
  }

  const organiser = pickedOrganiser(rows.data!.find((r) => r.id === page.id)!, mine);
  const at = parseAt(params.get('at'));
  const kind = at === 'kind' ? null : buildableKind(params.get('kind'));
  // The course screens say "For X" themselves. Each course is kept under its organiser, so Change would only leave it behind.
  if (params.get('at') === 'course' || (params.get('kind') === 'course' && flyerCourse())) {
    return <Suspense fallback={<KitLoading layout="form" onRetry={() => window.location.reload()} testId="p3-new-loading" />}><CourseNew key={page.id} organiser={organiser} many /></Suspense>;
  }
  const lineError = error ?? (claimed && !kind ? NO_PAGE_DRAFT : null);
  const line = (
    <ForLine forPage={{
      name: page.name, changeOff: sending, error: lineError,
      onChange: () => navigate(P3_PATHS.create, { state: { from: location.search } }),
    }} />
  );
  return (
    <ForContext.Provider value={{ name: page.name, line, from: location.search, own: page.mine, nameOf: (id) => pages.find((p) => p.id === id)?.name ?? null, setSending }}>
      {kind ? formFor(kind, organiser, 1) : <HowOftenStep key={page.id} organiserId={page.id} pageCount={1} picked={organiser} lineError={lineError} />}
    </ForContext.Provider>
  );
}

/** New event in P3 (route `create`): `?at=` names the step, `kind` the kind, `o` the page. */
export default function CreateFlow() {
  return <><CreateSteps /><PastedForCreate /></>;
}

function CreateSteps() {
  const [params] = useSearchParams();
  const userId = useAuth().user?.id ?? null;
  // in render, before any step below reads the stored draft
  useMemo(() => claimStoredDraft(userId), [userId]);
  const admin = useIsAdmin();
  const { home, organisers, selected } = useOrganiserChoice();
  const navigate = useNavigate();
  const asked = params.get('o');
  const formPage = organisers.find((x) => x.id === asked)?.id ?? (organisers.length === 1 ? organisers[0].id : null);
  const claimFor = admin.isPending || admin.isAdmin ? null : formPage;
  useMemo(() => claimDraftFor(claimFor, false), [claimFor]);
  const at = parseAt(params.get('at'));
  const kindParam = params.get('kind');
  const o = params.get('o');
  const kitBack = { label: 'My events', onClick: () => navigate(P3_PATHS.events) };
  const kitRetry = () => void home.refetch();
  // Never the organiser path or the picker before the answer is known
  if (admin.isPending) {
    return <Frame title={TITLE} back={EVENTS} testId="p3-new-admin-check"><StateCard title="Checking your access" testId="p3-new-admin-check-card">This takes a second.</StateCard></Frame>;
  }
  if (admin.isError && !admin.isAdmin) {
    return (
      <Frame title={TITLE} back={EVENTS} testId="p3-new-admin-error">
        <StateCard title="We could not check your access." testId="p3-new-admin-error-card"><RetryButton onClick={() => void admin.refetch()} /></StateCard>
      </Frame>
    );
  }
  if (admin.isAdmin) return <AdminCreate mine={organisers} mineLoading={home.isPending && !home.isPaused} />;
  if (flags.organiserMatchStates && home.isPending && !home.isPaused) return <KitLoading layout="form" back={kitBack} onRetry={kitRetry} testId="p3-new-loading" />;
  if (flags.organiserMatchStates && !home.data) return <KitScreen back={kitBack} testId="p3-new-home-error"><StateBlock kind="error" onRetry={kitRetry} /></KitScreen>;

  if (home.isPending && !home.isPaused) {
    return <Frame title={TITLE} back={EVENTS} testId="p3-new-loading"><StateCard title="Getting your page&hellip;" testId="p3-new-loading-card">This takes a second.</StateCard></Frame>;
  }
  if (!home.data) {
    return (
      <Frame title={TITLE} back={EVENTS} testId="p3-new-home-error">
        <StateCard title="We couldn&rsquo;t load your page" testId="p3-new-home-error-card">
          <p>Check your connection, then try again.</p>
          <RetryButton onClick={() => void home.refetch()} />
        </StateCard>
      </Frame>
    );
  }
  // S2.3 (switch organiserDraftV2 ON): no organiser page, none that can take events, or which one: asked FIRST
  const gate = flags.organiserDraftV2 ? startGate(organisers, o, selected?.id ?? null) : null;
  if (gate && gate.s !== 'go') return <StartScreen gate={gate} organisers={organisers} kind={kindParam} />;
  if (!organisers.length || !selected) {
    return (
      <Frame title={TITLE} back={EVENTS} testId="p3-new-no-page">
        <StateCard title="Set up your page first" testId="p3-new-no-page-card">
          <p>An event belongs to a page. Create or claim yours, then come back here.</p>
          <P3Link to={P3_PATHS.start} testId="p3-new-setup">Set up my page</P3Link>
        </StateCard>
      </Frame>
    );
  }
  const pageCount = organisers.length;
  const organiserId = o && organisers.some((x) => x.id === o) ? o : null;
  // A course has its own screens, behind the same gates as every event (`at=form&kind=course` is a flyer read as one).
  if (params.get('at') === 'course' || (kindParam === 'course' && flyerCourse())) {
    const page = organisers.find((x) => x.id === organiserId) ?? selected;
    if ((organiserId || pageCount < 2) && !createBlock(page) && CAN_CREATE_ROLES.includes(page.role)) {
      return <Suspense fallback={<KitLoading layout="form" back={kitBack} onRetry={kitRetry} testId="p3-new-loading" />}><CourseNew key={page.id} organiser={page} many={pageCount > 1} /></Suspense>;
    }
    return <Navigate to={P3_PATHS.createFor(organiserId)} replace />;
  }
  if (at === 'kind') return <HowOftenStep key={organiserId ?? ''} organiserId={organiserId} pageCount={pageCount} />;
  const kind = buildableKind(kindParam);
  if (!kind) return <Navigate to={P3_PATHS.createFor(organiserId)} replace />;
  if (at === 'page') {
    if (gate?.s === 'go' && pageCount >= 2) return <Navigate to={P3_PATHS.createFor(organiserId)} replace />; // switch ON: the old page question is gone
    if (pageCount < 2) return <Navigate to={P3_PATHS.createStep('form', kind.kind, organiserId ?? selected.id)} replace />;
    return <PageStep kind={kind} organisers={organisers} selectedId={organiserId ?? selected.id} />;
  }
  // The form needs its page: with 2 or more pages it was asked (o is in the URL), else the one page.
  if (needsPagePick(pageCount, new URLSearchParams(organiserId ? { [PAGE_SET_PARAM]: 'set' } : {}))) {
    return <Navigate to={P3_PATHS.createStep('page', kind.kind, null)} replace />;
  }
  const organiser = organisers.find((x) => x.id === organiserId) ?? selected;
  const block = createBlock(organiser);
  if (block) {
    return (
      <Frame title={TITLE} back={backOf('form', kind.kind, organiserId, pageCount)} testId="p3-new-blocked">
        <StateCard title="You cannot start an event yet" testId="p3-new-blocked-card">
          <p>{block}</p>
          <P3Link to={P3_PATHS.youPage} testId="p3-new-blocked-page">See my page</P3Link>
        </StateCard>
      </Frame>
    );
  }
  return formFor(kind, organiser, pageCount);
}
