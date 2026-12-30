import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useOwnLeaveSheet } from '@/modules/areas/shared/leaveGuard';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useLondonToday } from '@/hooks/useLondonToday';
import { checkFlyerFile, FLYER_PROBLEM_COPY } from '@/modules/organiser/shared/flyerModel';
import type { HomeOrganiser } from '@/modules/organiser/shared/selfServeApi';
import { P3Link, RetryButton, StateCard } from '@/modules/organiser/p3/screens/parts';
import { P3_PATHS, p3StartReview } from '@/modules/organiser/p3/shell/paths';
import { P3_TICKET_PATHS } from '@/modules/organiser/p3/tickets/paths';
import { useStripe } from '@/modules/organiser/p3/tickets/data';
import { canSetUpPayouts } from '@/modules/organiser/tickets/ticketModel';
import { useOrganiserChoice } from '@/modules/organiser/switch/useOrganiserChoice';
import { flags } from '@/lib/featureFlags';
import { NoSignalBanner } from '@/modules/organiser/ui/StateKit';
import { DELETE_DRAFT_TO, QUOTA_COPY } from '@/modules/organiser/p3/new/serverDraft';
import { useQuery } from '@tanstack/react-query';
import { rowsOf } from '@/modules/organiser/p3/data/home';
import { latestTeachers } from '@/modules/organiser/p3/new/lastTeachers';
import { SessionsSheetLook } from '@/modules/organiser/p3/new/SessionsSheetLook';
import {
  COPY, RESULT_COPY, addChosenDate, backOf, blankCreate, chosenDates, descriptionLine, draftBlock, isUntouched, leaveSheetNeeded, leaveWords, liveBlock, notSavedLine,
  priceLine, removeChosenDate, repeatLine, rowProblems, sessionsLine, togglePay, whenLine, withFirstDate, DRAFT_STORE_KEY, NAME_MAX,
  type CreateDraft, type CreateKind, type KindInfo,
} from '@/modules/organiser/p3/new/model';
import { LANDED_PARAM, forgetStoredDraft, readEarlyResume, useCreateSave, type EarlyResume } from '@/modules/organiser/p3/new/useCreateSave';
import { DescriptionSheet, PriceSheet, RepeatSheetNew, SessionsSheet, VenueSheet } from '@/modules/organiser/p3/new/sheets';
import { Sheet } from '@/modules/organiser/p3/screens/Sheet';
import { OnBody } from '@/modules/organiser/p3/screens/OnBody';
import { fullDate } from '@/modules/organiser/shared/dateWords';
import { applySessionChoices, type DraftFieldKey, type SessionChoice } from '@/modules/organiser/p3/new/flyerToDraft';
import { useKeptFlyer } from '@/modules/organiser/p3/new/flyerStore';
import { fieldSig, flyerHandoffFor, forgetFlyerHandoff, recordFlyerSave } from '@/modules/organiser/p3/new/useFlyerRead';
import { Field, HowOftenStep, Shell, keepForKind, pushLeaveGuard, useSpentGuard, storedDraft } from '@/modules/organiser/p3/new/CreateStepsV2.parts';
import { ForContext, useSaySending } from '@/modules/organiser/p3/new/forStore';
import { useTakePasted } from '@/modules/organiser/p3/v2/pastedFlyer';
import '@/modules/organiser/p3/new/create.css';

export { HowOftenStep };

type SheetName = 'venue' | 'repeat' | 'sessions' | 'price' | 'description' | null;
const TOTAL = 4;
/** Same switch as CreateFlow (read at render so a test can flip it). */
const createLookOn = () => import.meta.env.VITE_ENABLE_ORGANISER_CREATE_LOOK === 'true';

/** Same as FormStep's bootDraft (CreateFlow.tsx), S2.11: with organiserDraftV2 ON, a reloaded early draft keeps its form and resumes. */
export function bootDraft(kind: CreateKind, landedId: string | null, earlyOn: boolean): { draft: CreateDraft; open: string | null; resume?: EarlyResume } {
  const stored = storedDraft();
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

/** The 4-step create (flag organiserLookCreate): step 1 how often, 2 details, 3 tickets, 4 go live. Same draft, same save as FormStep. */
export function CreateStepsV2({ kind, organiser, pageCount }: { kind: KindInfo; organiser: HomeOrganiser; pageCount: number }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const today = useLondonToday();
  const [params, setParams] = useSearchParams();
  const raw = Number(params.get('step'));
  const step = raw >= 1 && raw <= TOTAL ? raw : 2;
  const [boot] = useState(() => { keepForKind(kind.kind, null); return bootDraft(kind.kind, params.get(LANDED_PARAM), flags.organiserDraftV2); });
  // B80: an older history entry of this created draft names the kind it had then: the link follows the draft, never the reverse
  const oldKind = boot.draft.kind !== kind.kind;
  const [d, setD] = useState<CreateDraft>(boot.draft);
  const [flyer] = useState(() => (boot.open ? null : flyerHandoffFor(boot.draft.seriesId)));
  const [choices, setChoices] = useState<SessionChoice[]>(() => flyer?.sessionChoices ?? []);
  const dNow = useRef(d);
  useEffect(() => { dNow.current = d; }, [d]);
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
  const CREATE_LOOK = createLookOn();
  // an admin creating for someone: null for everyone else
  const forPage = useContext(ForContext);
  const ownPage = !forPage || forPage.own;
  const [addDate, setAddDate] = useState('');
  const save = useCreateSave({ draft: d, cover, organiser, today, earlyOn: flags.organiserDraftV2 && !oldKind, resume: boot.resume, admin: forPage, onCreated: () => {
    if (flyer) { recordFlyerSave(flyer, dNow.current); forgetFlyerHandoff(); }
    setD((x) => ({ ...x, created: true }));
  } });
  // S2.13 R1/R2: while this screen holds a created draft (switch ON), the link carries its sid. A link without it (an older
  // history entry, a re-picked kind) gets it back by REPLACE, never a new history entry, so a reload keeps the form.
  const heldSid = flags.organiserDraftV2 && d.created && !boot.open ? d.seriesId : null;
  const linkSid = params.get(LANDED_PARAM);
  useEffect(() => {
    if (!heldSid || linkSid === heldSid) return;
    setParams((p) => { const q = new URLSearchParams(p); q.set(LANDED_PARAM, heldSid); return q; }, { replace: true });
  }, [heldSid, linkSid, setParams]);
  const exists = useRef(false);
  const stateNow = save.state.s;
  useEffect(() => { exists.current = stateNow === 'partial' || stateNow === 'details' || stateNow === 'discardFailed'; }, [stateNow]);
  useEffect(() => () => { if (exists.current) forgetStoredDraft(); }, []);
  const preview = useMemo(() => {
    if (!cover || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return null;
    return URL.createObjectURL(cover);
  }, [cover]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => {
    if (boot.open) return;
    try { window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify({ ...d, organiserId: organiser.id })); } catch { /* storage off */ }
  }, [d, boot.open, organiser.id]);

  // while a sheet is open the page behind it does not scroll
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
  // S2.12 F1: Back (link and phone back) keeps the query as it is, `sid` included, the way goStep does
  const stepUrl = (n: number) => { const q = new URLSearchParams(params); q.set('step', String(n)); return `${pathname}?${q.toString()}`; };
  const title = step === 1 ? 'Your event' : step === 2 ? 'Name and date' : step === 3 ? 'Tickets' : 'Ready to go live?';
  const small = `New event \u00b7 step ${step} of ${TOTAL}`;
  const back = step === 1 ? { to: P3_PATHS.events, label: 'Back' } : { to: stepUrl(step - 1), label: 'Back' };
  const goStep = (n: number) => setParams((p) => { const q = new URLSearchParams(p); q.set('step', String(n)); return q; });
  const cancel = () => {
    // A draft already on the server: Cancel saves all of it (dates, sessions, flyer) and leaves; nothing is lost, so no warning (B82).
    if (d.created && !draftWhy) { setGuard((g) => g + 1); void save.run(false, P3_PATHS.events); return; } // the guard goes back on: a second phone Back must not leave mid-save
    if (!untouched) { setLeaveTo(P3_PATHS.events); setLeaving(true); return; }
    forgetFlyerHandoff(); forgetStoredDraft(); navigate(P3_PATHS.events);
  };
  // Leave guard (as CreateFlow): step 1 Back, Cancel and the phone back open the sheet (Back between steps never does); a tab close asks the browser.
  const backTo = step === 1 ? P3_PATHS.events : back.to;
  // P761: a draft already on the server leaves step 1 the way Cancel does (saves all of it, then goes); a blocked one opens the sheet.
  // Guarded on EVERY step: the phone back from step 2 would otherwise land on the kind picker route, which drops this screen unsaved.
  const savedDraftHeld = !!d.created && !boot.open && !oldKind && (stateNow === 'idle' || stateNow === 'busy');
  const savesOnBack = step === 1 && savedDraftHeld;
  const cancelNow = useRef(cancel);
  useEffect(() => { cancelNow.current = cancel; });
  // Parts left unsent, or a sheet with typed rows open: Back asks first, on every step.
  const asksOnBack = !boot.open && !oldKind && (stateNow === 'partial' || !!sheet);
  const guardNow = savedDraftHeld || asksOnBack || (CREATE_LOOK && leaveSheetNeeded(d, hasCover) && (stateNow === 'idle' || stateNow === 'busy' || stateNow === 'failed'));
  // Switch or Add: a draft the server holds in full has nothing to lose, so it leaves unasked (as Back does).
  const savedLeave = useRef(() => {});
  const leave = useOwnLeaveSheet(guardNow, leaving, () => { if (!sheet && save.allSaved()) savedLeave.current(); else setLeaving(true); });
  useEffect(() => {
    if (!guardNow) return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.('[data-testid="org-back"]');
      if (a && asksOnBack) { e.preventDefault(); e.stopPropagation(); setLeaveTo(P3_PATHS.events); setLeaving(true); return; }
      if (!a || step > 1 || forPage) return; // between steps Back just goes to the previous step; an admin's step 1 goes to "Who is it for?"
      e.preventDefault();
      e.stopPropagation();
      if (savesOnBack) { cancelNow.current(); return; }
      setLeaveTo(backTo);
      setLeaving(true);
    };
    const onPop = () => {
      if (!guardOn.current) return;
      guardOn.current = false;
      if (asksOnBack) { setLeaveTo(P3_PATHS.events); setLeaving(true); setGuard((g) => g + 1); return; } // the guard goes back on: Back again must not leave unasked
      if (step > 1) { navigate(backTo); return; } // phone back between steps: previous step, no sheet
      if (forPage) { navigate(P3_PATHS.create, { state: { from: forPage.from } }); return; }
      if (savesOnBack) { cancelNow.current(); return; }
      setLeaveTo(backTo);
      setLeaving(true);
    };
    const onUnload = (e: BeforeUnloadEvent) => { if (savedDraftHeld) return; e.preventDefault(); e.returnValue = ''; };
    if (pushLeaveGuard()) guardOn.current = true;
    document.addEventListener('click', onClick, true);
    window.addEventListener('popstate', onPop);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [guardNow, guard, backTo, step, savesOnBack, savedDraftHeld, asksOnBack, forPage]);
  useSpentGuard(guardNow || save.state.s === 'discarding', guardOn); // a discard or a half save keeps its screen
  const keepEditing = () => { setLeaving(false); setGuard((g) => g + 1); };
  const leaveNow = () => { guardOn.current = false; forgetFlyerHandoff(); forgetStoredDraft(); leave(() => navigate(leaveTo)); };
  useEffect(() => { savedLeave.current = leaveNow; });
  const leaveSheet = (<>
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
        <Sheet title={leaveWords(d, draftWhy, false).title} onClose={keepEditing}>
          <p className="p3-note">{leaveWords(d, draftWhy, false).body}</p>
          <button type="button" className="p3-btn" onClick={keepEditing} data-testid="p3-new-keep-going">Keep going</button>
          {/* not over an open sheet: its typed words are not in the draft yet, so this would drop them */}
          {!sheet && <button type="button" className="p3-btn p3-btn-line" disabled={!!draftWhy} aria-describedby={draftWhy ? 'p3-new-leave-why' : undefined}
            onClick={() => { setLeaving(false); void save.run(false); }} data-testid="p3-new-leave-save">Save as a draft and leave</button>}
          {draftWhy && <p className="p3-note" id="p3-new-leave-why">{draftWhy}</p>}
          <button type="button" className="p3-btn p3-btn-line p3-danger-t" onClick={() => { forgetFlyerHandoff(); forgetStoredDraft(); leave(() => navigate(P3_PATHS.events)); }} data-testid="p3-new-leave-discard">Leave without saving</button>
        </Sheet>
      </OnBody>
    )}
  </>);

  if (boot.open) return <Navigate to={P3_PATHS.event(boot.open)} replace />;
  if (oldKind) { const q = new URLSearchParams(params); q.set('kind', boot.draft.kind); return <Navigate to={`${pathname}?${q.toString()}`} replace />; }
  // a save from step 1 that stopped half way shows its card (below), never a silent stay on the kinds
  if (step === 1 && (stateNow === 'idle' || stateNow === 'busy' || stateNow === 'failed')) return <><HowOftenStep organiserId={organiser.id} pageCount={pageCount} current={d} busy={busy || save.sending} onDraft={setD} />{leaveSheet}</>;

  const pickCover = (file: File | undefined) => {
    if (!file) return;
    const problem = checkFlyerFile(file);
    if (problem) { setCoverError(FLYER_PROBLEM_COPY[problem]); return; }
    setCoverError(null); setCover(file);
  };
  const removeCover = () => { setCoverError(null); setCover(null); };

  if (save.state.s === 'partial' || save.state.s === 'discarding' || save.state.s === 'discardFailed') {
    const st = save.state;
    return (
      <Shell title={title} small={small} back={{ to: P3_PATHS.events, label: 'Events' }} testId="p3-new-form">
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
        {leaveSheet}
      </Shell>
    );
  }
  if (save.state.s === 'details') {
    return (
      <Shell title={title} small={small} back={{ to: P3_PATHS.events, label: 'Events' }} testId="p3-new-form">
        <StateCard title={RESULT_COPY.detailsTitle} testId="p3-new-details">
          <p>{RESULT_COPY.detailsBody(d.name)}</p>
          <div className="p3-stack-s">
            <P3Link to={p3StartReview(organiser.id)} testId="p3-new-details-go">Answer the questions</P3Link>
            <P3Link to={P3_PATHS.event(d.seriesId)} testId="p3-new-open">Not now, open the draft</P3Link>
          </div>
        </StateCard>
      </Shell>
    );
  }

  const failed = save.state.s === 'failed' ? save.state : null;
  const mark = (...ks: DraftFieldKey[]) => (flyer && ks.some((k) => flyer.doubtful.includes(k) && fieldSig(d, k) === fieldSig(flyer.initial, k))
    ? <span className="p3-tag p3-new-check" data-testid={`p3-new-check-${ks[0]}`}>Check this</span> : null);
  const ticksFor = (cs: readonly SessionChoice[]) => applySessionChoices({ ...d, sessions: flyer?.baseSessions ?? [] }, cs);
  const showTicks = !!flyer && choices.length > 0 && fieldSig(d, 'sessions') === fieldSig(ticksFor(choices), 'sessions');
  const toggle = (id: string) => {
    const next = choices.map((c) => (c.id === id ? { ...c, ticked: !c.ticked } : c));
    setChoices(next);
    set({ sessions: ticksFor(next).sessions });
  };
  const freeOn = d.pay.includes('free');
  const paidOn = d.pay.some((m) => m !== 'free');
  const noTimes = !d.sessions.some((x) => x.start && x.end);
  const whenTitle = kind.when === 'repeat' ? 'Starts' : 'Date';
  // Next is off with a reason until this step's own rows are fine
  const stepWhy = step === 2 ? (!d.name.trim() ? COPY.nameFirst : problems.name ?? problems.when ?? problems.sessions) : step === 3 ? problems.price : null;
  const venueLine = d.venue ? [d.venue.name, d.venue.place].filter(Boolean).join(', ') : 'Not set';

  const failedCard = failed && (
    <div ref={failedRef} tabIndex={-1} data-testid="p3-new-failed-wrap" style={{ outline: 'none' }}>
      <StateCard title={RESULT_COPY.nothingSaved} testId="p3-new-failed-error">
        <p>{failed.message} Not saved. Your choices are still here.</p>
        <RetryButton onClick={() => void save.retry()} />
      </StateCard>
    </div>
  );

  return (
    <Shell title={title} small={small} back={back} testId="p3-new-form">
      {failedCard}
      {/* S2.12 F3 (organiserDraftV2): the early create was refused; as FormStep, every typed character stays */}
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
          <ul className="p3-new-flyer-found">{flyer.notes.map((n) => <li key={n.code} data-testid={`p3-new-flyer-note-${n.code}`}>{n.text}</li>)}</ul>
        </div>
      )}

      {step === 2 && (<div className="wk-blocks" style={{ gap: 14 }} data-testid="p3-steps-details">
        <Field label="Name" htmlFor="p3-new-name" note={problems.name ? <p className="p3-note wk-problem" data-testid="p3-new-name-problem">{problems.name}</p> : <p className="p3-note">Up to {NAME_MAX} letters. Needed to save.</p>}>
          {mark('name')}
          <input id="p3-new-name" className="p3-in" value={d.name} maxLength={NAME_MAX} disabled={busy} placeholder="For example Friday Bachata at The Loft"
            onChange={(e) => set({ name: e.target.value })} data-testid="p3-new-name" />
        </Field>
        {kind.when === 'dates' ? (
          <div className="wk-blocks" data-testid="p3-new-dates">
            <p className="wk-head">Dates</p>
            <p className="p3-note">Each date gets the same sessions. Change one date later on the event page.</p>
            {chosenDates(d).length === 0 && <p className="p3-note" data-testid="p3-new-dates-empty">{COPY.noDates} Up to 30 upcoming dates can be listed at once.</p>}
            {chosenDates(d).map((x) => (
              <div key={x} className="wk-person" style={{ display: 'flex' }} data-testid="p3-new-date">
                <span>{fullDate(x, today)}</span>
                <button type="button" className="nb-cancel" disabled={busy} onClick={() => setD((v) => removeChosenDate(v, x))}>Remove</button>
              </div>
            ))}
            <Field label="Add a date" htmlFor="p3-new-add-date" note={!addDate ? <p className="p3-note" id="p3-new-add-why">Pick a date above, then tap Add.</p> : null}>
              <input id="p3-new-add-date" className="p3-in" type="date" min={today} value={addDate} disabled={busy} onChange={(e) => setAddDate(e.target.value)} data-testid="p3-new-add-date" />
              <button type="button" className="nb-add" disabled={!addDate || busy} aria-describedby={!addDate ? 'p3-new-add-why' : undefined}
                onClick={() => { setD((v) => addChosenDate(v, addDate)); setAddDate(''); }} data-testid="p3-new-add-date-go">Add</button>
            </Field>
          </div>
        ) : (
          <Field label={whenTitle} htmlFor="p3-new-first" note={d.firstDate ? <p className="p3-note">{whenLine(d, today)}</p> : null}>
            <input id="p3-new-first" className="p3-in" type="date" min={today} value={d.firstDate} disabled={busy}
              onChange={(e) => setD((v) => withFirstDate(v, e.target.value))} data-testid="p3-new-first" />
          </Field>
        )}
        {mark('firstDate', 'extraDates')}
        {problems.when && <p className="p3-note wk-problem" data-testid="p3-new-when-problem">{problems.when}</p>}
        <div>
          {!noTimes && <button type="button" className="nnt-block wk-block" onClick={() => setSheet('sessions')} disabled={busy}><b>{sessionsLine(d)}</b></button>}
          <button type="button" className="nb-add" onClick={() => setSheet('sessions')} disabled={busy} data-testid="p3-new-row-sessions">{noTimes ? '+ Add a class or party' : 'Change classes and parties'}</button>
          {(!d.sessions.length || d.sessions.some((x) => !x.start || !x.end)) && <p className="nb-why wk-say" data-testid="p3-new-sess-need">Add a start and end time before going live.</p>}
          {noTimes && d.sessions.length > 0 && <p className="p3-note">{sessionsLine(d)}</p>}
          {mark('sessions')}
          {showTicks && (
            <div data-testid="p3-new-ticks">
              <p className="p3-note">Sessions on the flyer: only the ticked ones are added.</p>
              {choices.map((c) => (
                <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, fontSize: 15 }}>
                  <input type="checkbox" checked={c.ticked} disabled={busy} onChange={() => toggle(c.id)} data-testid={`p3-new-tick-${c.id}`} />
                  <span>{c.label}{c.start ? ` ${c.start}${c.end ? `\u2013${c.end}` : ''}` : ''}</span>
                </label>
              ))}
            </div>
          )}
          {problems.sessions && <p className="p3-note wk-problem" data-testid="p3-new-sessions-problem">{problems.sessions}</p>}
        </div>
        <div data-testid="p3-new-rows">
          <div className="nb-chips">
            <button type="button" className={d.venue ? 'nb-chip nb-chip-done' : 'nb-chip'} onClick={() => setSheet('venue')} disabled={busy} data-testid="p3-new-row-venue">Venue</button>
            {kind.when === 'repeat' && <button type="button" className="nb-chip" onClick={() => setSheet('repeat')} disabled={busy} data-testid="p3-new-row-repeat">Repeats</button>}
          </div>
          <p className="p3-note">{d.venue ? venueLine : 'No venue yet'}{kind.when === 'repeat' ? ` \u00b7 ${repeatLine(d, today)}` : ''}</p>
          {mark('venue')}
          {flyer?.venueSaid && !d.venue && <p className="p3-note" data-testid="p3-new-venue-said">Flyer says: {flyer.venueSaid}</p>}
        </div>
        <div data-testid="p3-new-photo">
          {preview && <img className="p3-cover" src={preview} alt="Your cover photo" loading="lazy" decoding="async" data-testid="p3-new-cover-preview" />}
          {!preview && cover && <p className="p3-note" data-testid="p3-new-cover-picked">Photo picked: {cover.name}</p>}
          <label className="nb-add" data-testid="p3-new-cover-label">
            {cover ? 'Choose a different photo' : '+ Add a photo'}
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} style={{ display: 'none' }} onChange={(e) => pickCover(e.target.files?.[0])} data-testid="p3-new-cover-input" />
          </label>
          {cover && !d.created && <button type="button" className="nb-cancel" disabled={busy} onClick={removeCover} data-testid="p3-new-cover-remove">Remove photo</button>}
          {coverError ? <p className="p3-note wk-problem" data-testid="p3-new-cover-error">{coverError}</p> : <p className="p3-note">{cover ? `${COPY.photoNote} Needed to go live.` : `A flyer is required to go live. ${COPY.photoNote}`}</p>}
        </div>
      </div>)}

      {step === 3 && (<div className="wk-blocks" style={{ gap: 14 }} data-testid="p3-steps-tickets">
        <div className="nb-chips" data-testid="p3-steps-pay-tiles">
          <button type="button" className="nb-chip" aria-pressed={freeOn} disabled={busy} data-testid="p3-steps-tile-free"
            onClick={() => { if (!freeOn) set({ pay: togglePay(d.pay, 'free') }); }}>Free, with a list</button>
          <button type="button" className="nb-chip" aria-pressed={paidOn} disabled={busy} data-testid="p3-steps-tile-paid" onClick={() => setSheet('price')}>Paid tickets</button>
        </div>
        <Field label="Places" htmlFor="p3-steps-places" note={<p className="p3-note" id="p3-steps-places-why" data-testid="p3-steps-places-why">Places are set by the team for now. You can ask them to change it.</p>}>
          <input id="p3-steps-places" className="p3-in" style={{ opacity: 0.6 }} disabled aria-describedby="p3-steps-places-why" placeholder="Not set" data-testid="p3-steps-places" />
        </Field>
        <div data-testid="p3-new-more-rows">
          <div className="nb-chips">
            <button type="button" className={d.pay.length ? 'nb-chip nb-chip-done' : 'nb-chip'} onClick={() => setSheet('price')} disabled={busy} data-testid="p3-new-row-price">Price</button>
            {d.pay.includes('ticket_link') && <button type="button" className={d.ticketUrl.trim() ? 'nb-chip nb-chip-done' : 'nb-chip'} onClick={() => setSheet('price')} disabled={busy} data-testid="p3-steps-row-ticket">Ticket link</button>}
            <button type="button" className={d.description.trim() ? 'nb-chip nb-chip-done' : 'nb-chip'} onClick={() => setSheet('description')} disabled={busy} data-testid="p3-new-row-description">Description</button>
          </div>
          <p className="p3-note">{priceLine(d)}{d.pay.includes('ticket_link') ? ` \u00b7 ${d.ticketUrl.trim() || 'No ticket link yet'}` : ''} {'\u00b7'} {descriptionLine(d)}</p>
          {mark('prices', 'ticketUrl')}
          {problems.price && <p className="p3-note wk-problem" data-testid="p3-new-price-row-problem">{problems.price}</p>}
        </div>
        <button type="button" className="nb-chip wk-wide" role="switch" aria-checked={!!d.raffle} aria-pressed={!!d.raffle} aria-label="Raffle" disabled={busy} onClick={() => set({ raffle: !d.raffle })} data-testid="p3-new-raffle-switch">
          <span data-testid="p3-new-raffle-label">{d.raffle ? 'Raffle: On' : 'Raffle: Off'}</span>
        </button>
        <p className="p3-note">Dancers can enter a free draw for your guest list.</p>
      </div>)}

      {step === 4 && (<div className="wk-blocks" style={{ gap: 14 }} data-testid="p3-steps-review">
        <div className="nnt-block wk-block" data-testid="p3-steps-summary">
          <b>{d.name.trim() || 'No name yet'}</b>
          <small>{whenLine(d, today)}</small>
          <small>{sessionsLine(d)}</small>
          <small>{venueLine}</small>
          <small>{priceLine(d)}</small>
        </div>
        {busy && <p className="p3-ok" role="status" data-testid="p3-new-saving">Saving&hellip;</p>}
        <p className="p3-note" id="p3-new-live-why" data-testid="p3-new-live-why">{liveWhy ?? 'Ready to go live.'}</p>
        {draftWhy && <p className="p3-note" id="p3-new-draft-why" data-testid="p3-new-draft-why">{draftWhy}</p>}
        <button type="button" className="nb-chip wk-wide" onClick={cancel} disabled={busy} data-testid="p3-new-cancel">Cancel</button>
        <div className="p3-tray"><div className="p3-tray-row">
          <button type="button" className="p3-link" disabled={busy || !!draftWhy} aria-describedby="p3-new-draft-why" onClick={() => void save.run(false)} data-testid="p3-new-save-draft">Save as draft</button>
          <button type="button" className="p3-btn" disabled={busy || !!liveWhy} aria-describedby="p3-new-live-why" onClick={() => void save.run(true)} data-testid="p3-new-go-live">Go live</button>
        </div></div>
      </div>)}

      {step < TOTAL && (<>
        {stepWhy && <p className="p3-note" id="p3-steps-why" data-testid="p3-steps-why">{stepWhy}</p>}
        <div className="p3-tray"><div className="p3-tray-row">
          <button type="button" className="p3-link" onClick={cancel} disabled={busy} data-testid="p3-new-cancel">Cancel</button>
          <button type="button" className="p3-btn" disabled={busy || !!stepWhy} aria-describedby={stepWhy ? 'p3-steps-why' : undefined}
            onClick={() => goStep(step + 1)} data-testid="p3-steps-next">Next</button>
        </div></div>
      </>)}

      {sheet === 'venue' && <VenueSheet current={d.venue} onPick={(v) => { set({ venue: v }); setSheet(null); }} onClose={() => setSheet(null)} />}
      {sheet === 'repeat' && <RepeatSheetNew d={d} today={today} onChange={(r) => set({ repeat: r })} onClose={() => setSheet(null)} />}
      {sheet === 'sessions' && CREATE_LOOK && <SessionsSheetLook hidden={leaving} forms={d.sessions} venueId={d.venue?.id ?? null} teachers={teachersOn} prefill={flags.teachPrefill && teachersOn ? teachPrefill : null} onDone={(s) => { set({ sessions: s }); setSheet(null); }} onClose={() => setSheet(null)} />}
      {sheet === 'sessions' && !CREATE_LOOK && <SessionsSheet d={d} today={today} teachers={false} onChange={(s) => set({ sessions: s })} onClose={() => setSheet(null)} />}
      {sheet === 'description' && <DescriptionSheet value={d.description} onSave={(v) => { set({ description: v }); setSheet(null); }} onClose={() => setSheet(null)} />}
      {sheet === 'price' && <PriceSheet d={d} today={today} onChange={set} onClose={() => setSheet(null)}
        stripe={CREATE_LOOK && flags.stripeNudgeV2 && canSetUpPayouts(organiser.role) && stripeState !== null ? { connected: stripeState === 'connected', busy, why: draftWhy, onConnect: () => { setSheet(null); void save.run(false, P3_TICKET_PATHS.getPaid(organiser.id)); } } : undefined} />}
      {leaveSheet}
    </Shell>
  );
}
