import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useLondonToday } from '@/hooks/useLondonToday';
import { checkFlyerFile, FLYER_PROBLEM_COPY } from '../../shared/flyerModel';
import type { HomeOrganiser } from '../../shared/selfServeApi';
import { P3Link, RetryButton, StateCard } from '../screens/parts';
import { P3_PATHS, p3StartReview } from '../shell/paths';
import { P3_TICKET_PATHS } from '../tickets/paths';
import { useStripe } from '../tickets/data';
import { canSetUpPayouts } from '../../tickets/ticketModel';
import { useOrganiserChoice } from '../../switch/useOrganiserChoice';
import { flags } from '@/lib/featureFlags';
import { NoSignalBanner } from '../../ui/StateKit';
import { DELETE_DRAFT_TO, QUOTA_COPY } from './serverDraft';
import { useQuery } from '@tanstack/react-query';
import { rowsOf } from '../data/home';
import { latestTeachers } from './lastTeachers';
import { SessionsSheetLook } from './SessionsSheetLook';
import {
  COPY, RESULT_COPY, addChosenDate, backOf, blankCreate, chosenDates, descriptionLine, draftBlock, isUntouched, leaveSheetNeeded, liveBlock, notSavedLine,
  priceLine, removeChosenDate, repeatLine, rowProblems, sessionsLine, togglePay, whenLine, withFirstDate, DRAFT_STORE_KEY, NAME_MAX,
  type CreateDraft, type CreateKind, type KindInfo,
} from './model';
import { LANDED_PARAM, forgetStoredDraft, readEarlyResume, useCreateSave, type EarlyResume } from './useCreateSave';
import { DescriptionSheet, PriceSheet, RepeatSheetNew, SessionsSheet, VenueSheet } from './sheets';
import { Sheet } from '../screens/Sheet';
import { fullDate } from '../../shared/dateWords';
import { applySessionChoices, type DraftFieldKey, type SessionChoice } from './flyerToDraft';
import { useKeptFlyer } from './flyerStore';
import { fieldSig, flyerHandoffFor, forgetFlyerHandoff, recordFlyerSave } from './useFlyerRead';
import { ChoiceTile, Field, KindTilesStep, LOOK, LookRow, Shell, bigBtn, fieldInput, fieldLabel, headline, problemLine, quietBtn, storedDraft, sub, whyLine } from './CreateStepsV2.parts';
import './create.css';

export { KindTilesStep };

type SheetName = 'venue' | 'repeat' | 'sessions' | 'price' | 'description' | 'leave' | null;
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

/** The 4-step create (flag organiserLookCreate): step 1 kind, 2 details, 3 tickets, 4 go live. Same draft, same save as FormStep. */
export function CreateStepsV2({ kind, organiser, pageCount }: { kind: KindInfo; organiser: HomeOrganiser; pageCount: number }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const today = useLondonToday();
  const [params, setParams] = useSearchParams();
  const raw = Number(params.get('step'));
  const step = raw >= 1 && raw <= TOTAL ? raw : 2;
  const [boot] = useState(() => bootDraft(kind.kind, params.get(LANDED_PARAM), flags.organiserDraftV2));
  const [d, setD] = useState<CreateDraft>(boot.draft);
  const [flyer] = useState(() => (boot.open ? null : flyerHandoffFor(boot.draft.seriesId)));
  const [choices, setChoices] = useState<SessionChoice[]>(() => flyer?.sessionChoices ?? []);
  const dNow = useRef(d);
  useEffect(() => { dNow.current = d; }, [d]);
  const [cover, setCover] = useState<File | null>(() => flyer?.file ?? null);
  useKeptFlyer({ seriesId: d.seriesId, cover, setCover, off: !!boot.open });
  const [coverError, setCoverError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetName>(null);
  const [leaveTo, setLeaveTo] = useState<string>(P3_PATHS.events);
  const [guard, setGuard] = useState(0);
  const guardOn = useRef(false);
  const CREATE_LOOK = createLookOn();
  const [addDate, setAddDate] = useState('');
  const save = useCreateSave({ draft: d, cover, organiser, today, earlyOn: flags.organiserDraftV2, resume: boot.resume, onCreated: () => {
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
    try { window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify(d)); } catch { /* storage off */ }
  }, [d, boot.open]);

  // while a sheet is open the page behind it does not scroll
  useEffect(() => {
    const main = sheet ? document.querySelector<HTMLElement>('main[data-testid="p3-new-form"]') : null;
    if (!main) return;
    const was = main.style.overflow;
    main.style.overflow = 'hidden';
    return () => { main.style.overflow = was; };
  }, [sheet]);

  const set = (p: Partial<CreateDraft>) => setD((x) => ({ ...x, ...p }));
  const hasCover = !!cover || save.coverUploaded;
  const untouched = isUntouched(d, hasCover);
  const problems = rowProblems(d, today);
  const draftWhy = draftBlock(d, today);
  const liveWhy = liveBlock(d, today, hasCover);
  const busy = save.state.s === 'busy';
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
    enabled: flags.teachPrefill && teachersOn && CREATE_LOOK && !!organiser.id && !!homeNow,
  }).data ?? null;
  const stripeState = useStripe(flags.stripeNudgeV2 && CREATE_LOOK ? organiser.id : undefined).state;
  // S2.12 F1: Back (link and phone back) keeps the query as it is, `sid` included, the way goStep does
  const stepUrl = (n: number) => { const q = new URLSearchParams(params); q.set('step', String(n)); return `${pathname}?${q.toString()}`; };
  const title = `Step ${step} of ${TOTAL}`;
  const back = step === 1 ? { to: P3_PATHS.events, label: 'Back' } : { to: stepUrl(step - 1), label: 'Back' };
  const goStep = (n: number) => setParams((p) => { const q = new URLSearchParams(p); q.set('step', String(n)); return q; });
  const cancel = () => {
    if (!untouched) { setLeaveTo(P3_PATHS.events); setSheet('leave'); return; }
    forgetFlyerHandoff(); forgetStoredDraft(); navigate(P3_PATHS.events);
  };
  // Leave guard (as CreateFlow): step 1 Back, Cancel and the phone back open the sheet (Back between steps never does); a tab close asks the browser.
  const backTo = step === 1 ? P3_PATHS.events : back.to;
  const guardNow = CREATE_LOOK && leaveSheetNeeded(d, hasCover) && (stateNow === 'idle' || stateNow === 'busy' || stateNow === 'failed');
  useEffect(() => {
    if (!guardNow) return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.('[data-testid="org-back"]');
      if (!a || step > 1) return; // between steps Back just goes to the previous step
      e.preventDefault();
      e.stopPropagation();
      setLeaveTo(backTo);
      setSheet('leave');
    };
    const onPop = () => {
      if (!guardOn.current) return;
      guardOn.current = false;
      if (step > 1) { navigate(backTo); return; } // phone back between steps: previous step, no sheet
      setLeaveTo(backTo);
      setSheet('leave');
    };
    const onUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    if (!guardOn.current) { try { window.history.pushState({ p3LeaveGuard: 1 }, ''); guardOn.current = true; } catch { /* history off */ } }
    document.addEventListener('click', onClick, true);
    window.addEventListener('popstate', onPop);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [guardNow, guard, backTo, step]);
  const keepEditing = () => { setSheet(null); setGuard((g) => g + 1); };
  const leaveNow = () => { guardOn.current = false; forgetFlyerHandoff(); forgetStoredDraft(); navigate(leaveTo); };
  const leaveSheet = (<>
    {sheet === 'leave' && CREATE_LOOK && (
      <Sheet title={COPY.leaveLookTitle} onClose={keepEditing}>
        <p className="p3-note">{COPY.leaveLookBody}</p>
        <button type="button" className="p3-btn" onClick={keepEditing} data-testid="p3-new-keep-editing">Keep editing</button>
        <button type="button" className="p3-btn p3-btn-line p3-danger-t" onClick={leaveNow} data-testid="p3-new-leave-discard">Leave without saving</button>
      </Sheet>
    )}
    {sheet === 'leave' && !CREATE_LOOK && (
      <Sheet title={COPY.leaveTitle} onClose={() => setSheet(null)}>
        <p className="p3-note">{draftWhy ? COPY.leaveNoName : COPY.leaveBody}</p>
        <button type="button" className="p3-btn" onClick={() => setSheet(null)} data-testid="p3-new-keep-going">Keep going</button>
        <button type="button" className="p3-btn p3-btn-line" disabled={!!draftWhy} aria-describedby={draftWhy ? 'p3-new-leave-why' : undefined}
          onClick={() => { setSheet(null); void save.run(false); }} data-testid="p3-new-leave-save">Save as a draft and leave</button>
        {draftWhy && <p className="p3-note" id="p3-new-leave-why">{draftWhy}</p>}
        <button type="button" className="p3-btn p3-btn-line p3-danger-t" onClick={() => { forgetFlyerHandoff(); forgetStoredDraft(); navigate(P3_PATHS.events); }} data-testid="p3-new-leave-discard">Leave without saving</button>
      </Sheet>
    )}
  </>);
  const end = <button type="button" className="p3-link p3-new-top-end" onClick={cancel} disabled={busy} data-testid="p3-new-cancel">Cancel</button>;

  if (boot.open) return <Navigate to={P3_PATHS.event(boot.open)} replace />;
  if (step === 1) return <><KindTilesStep organiserId={organiser.id} pageCount={pageCount} current={kind.kind} />{leaveSheet}</>;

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
      <Shell title={title} back={{ to: P3_PATHS.events, label: 'Events' }} testId="p3-new-form">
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
      </Shell>
    );
  }
  if (save.state.s === 'details') {
    return (
      <Shell title={title} back={{ to: P3_PATHS.events, label: 'Events' }} testId="p3-new-form">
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
        <p>{failed.message} What you typed is still here.</p>
        <RetryButton onClick={() => void save.retry()} />
      </StateCard>
    </div>
  );

  return (
    <Shell title={title} back={back} end={end} testId="p3-new-form">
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
          <strong>From your flyer</strong>
          <ul className="p3-new-flyer-found">{flyer.notes.map((n) => <li key={n.code} data-testid={`p3-new-flyer-note-${n.code}`}>{n.text}</li>)}</ul>
        </div>
      )}

      {step === 2 && (<div style={{ display: 'grid', gap: 20 }} data-testid="p3-steps-details">
        <h2 style={headline}>Name and date</h2>
        <Field label="Name" htmlFor="p3-new-name" note={problems.name ? <p style={problemLine} data-testid="p3-new-name-problem">{problems.name}</p> : <p style={{ ...whyLine, marginTop: 6 }}>Up to {NAME_MAX} letters. Needed to save.</p>}>
          {mark('name')}
          <input id="p3-new-name" style={fieldInput} value={d.name} maxLength={NAME_MAX} disabled={busy} placeholder="For example Friday Bachata at The Loft"
            onChange={(e) => set({ name: e.target.value })} data-testid="p3-new-name" />
        </Field>
        {kind.when === 'dates' ? (
          <div style={{ display: 'grid', gap: 12 }} data-testid="p3-new-dates">
            <span style={fieldLabel}>Dates</span>
            <p style={whyLine}>Each date gets the same sessions. Change one date later on the event page.</p>
            {chosenDates(d).length === 0 && <p style={whyLine} data-testid="p3-new-dates-empty">{COPY.noDates} Up to 30 upcoming dates can be listed at once.</p>}
            {chosenDates(d).map((x) => (
              <div key={x} style={{ ...fieldInput, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }} data-testid="p3-new-date">
                <span>{fullDate(x, today)}</span>
                <button type="button" disabled={busy} onClick={() => setD((v) => removeChosenDate(v, x))}
                  style={{ minHeight: 44, minWidth: 44, background: 'none', border: 0, color: LOOK.accentText, fontSize: 16, cursor: 'pointer' }}>Remove</button>
              </div>
            ))}
            <Field label="Add a date" htmlFor="p3-new-add-date" note={!addDate ? <p style={{ ...whyLine, marginTop: 6 }} id="p3-new-add-why">Pick a date above, then tap Add.</p> : null}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 }}>
                <input id="p3-new-add-date" style={fieldInput} type="date" min={today} value={addDate} disabled={busy} onChange={(e) => setAddDate(e.target.value)} data-testid="p3-new-add-date" />
                <button type="button" style={{ ...quietBtn, width: 'auto', padding: '0 20px', opacity: !addDate || busy ? 0.5 : 1 }} disabled={!addDate || busy} aria-describedby={!addDate ? 'p3-new-add-why' : undefined}
                  onClick={() => { setD((v) => addChosenDate(v, addDate)); setAddDate(''); }} data-testid="p3-new-add-date-go">Add</button>
              </div>
            </Field>
          </div>
        ) : (
          <Field label={whenTitle} htmlFor="p3-new-first" note={d.firstDate ? <p style={{ ...whyLine, marginTop: 6 }}>{whenLine(d, today)}</p> : null}>
            <input id="p3-new-first" style={fieldInput} type="date" min={today} value={d.firstDate} disabled={busy}
              onChange={(e) => setD((v) => withFirstDate(v, e.target.value))} data-testid="p3-new-first" />
          </Field>
        )}
        {mark('firstDate', 'extraDates')}
        {problems.when && <p style={problemLine} data-testid="p3-new-when-problem">{problems.when}</p>}
        <div style={{ display: 'grid', gap: 8 }}>
          <LookRow title="Doors" value={noTimes ? 'Party, no times yet' : sessionsLine(d)} action={d.sessions.length ? 'Change' : 'Add'} onClick={() => setSheet('sessions')} disabled={busy} testId="p3-new-row-sessions" />
          {(!d.sessions.length || d.sessions.some((x) => !x.start || !x.end)) && <p style={whyLine} data-testid="p3-new-sess-need">Add a start and end time before going live.</p>}
          {mark('sessions')}
          {showTicks && (
            <div style={{ display: 'grid', gap: 4 }} data-testid="p3-new-ticks">
              <span style={whyLine}>Sessions on the flyer: only the ticked ones are added.</span>
              {choices.map((c) => (
                <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, fontSize: 16 }}>
                  <input type="checkbox" checked={c.ticked} disabled={busy} onChange={() => toggle(c.id)} data-testid={`p3-new-tick-${c.id}`} />
                  <span>{c.label}{c.start ? ` ${c.start}${c.end ? `\u2013${c.end}` : ''}` : ''}</span>
                </label>
              ))}
            </div>
          )}
          {problems.sessions && <p style={problemLine} data-testid="p3-new-sessions-problem">{problems.sessions}</p>}
        </div>
        <div style={{ display: 'grid', gap: 8 }} data-testid="p3-new-rows">
          <LookRow title="Place" value={venueLine} action={d.venue ? 'Change' : 'Pick'} onClick={() => setSheet('venue')} disabled={busy} testId="p3-new-row-venue" />
          {mark('venue')}
          {flyer?.venueSaid && !d.venue && <p style={whyLine} data-testid="p3-new-venue-said">Flyer says: {flyer.venueSaid}</p>}
          {kind.when === 'repeat' && <LookRow title="Repeats" value={repeatLine(d, today)} action="Change" onClick={() => setSheet('repeat')} disabled={busy} testId="p3-new-row-repeat" />}
        </div>
        <div style={{ display: 'grid', gap: 8 }} data-testid="p3-new-photo">
          <span style={fieldLabel}>Cover photo</span>
          {preview && <img className="p3-new-cover" src={preview} alt="Your cover photo" loading="lazy" decoding="async" data-testid="p3-new-cover-preview" />}
          {!preview && cover && <p style={whyLine} data-testid="p3-new-cover-picked">Photo picked: {cover.name}</p>}
          <label style={{ ...quietBtn, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', opacity: busy ? 0.5 : 1 }} data-testid="p3-new-cover-label">
            {cover ? 'Choose a different photo' : 'Add a photo'}
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} style={{ display: 'none' }} onChange={(e) => pickCover(e.target.files?.[0])} data-testid="p3-new-cover-input" />
          </label>
          {cover && !d.created && <button type="button" style={quietBtn} disabled={busy} onClick={removeCover} data-testid="p3-new-cover-remove">Remove photo</button>}
          {coverError ? <p style={problemLine} data-testid="p3-new-cover-error">{coverError}</p> : <p style={whyLine}>{cover ? `${COPY.photoNote} Needed to go live.` : `A flyer is required to go live. ${COPY.photoNote}`}</p>}
        </div>
      </div>)}

      {step === 3 && (<div style={{ display: 'grid', gap: 20 }} data-testid="p3-steps-tickets">
        <h2 style={headline}>Tickets</h2>
        <div style={{ display: 'grid', gap: 12 }} data-testid="p3-steps-pay-tiles">
          <ChoiceTile title="Free, with a list" hint="People reserve a place" selected={freeOn} disabled={busy} testId="p3-steps-tile-free"
            onClick={() => { if (!freeOn) set({ pay: togglePay(d.pay, 'free') }); }} />
          <ChoiceTile title="Paid tickets" hint="People pay online" selected={paidOn} disabled={busy} testId="p3-steps-tile-paid" onClick={() => setSheet('price')} />
        </div>
        <Field label="Places" htmlFor="p3-steps-places" note={<p style={{ ...whyLine, marginTop: 6 }} id="p3-steps-places-why" data-testid="p3-steps-places-why">Places are set by the team for now. You can ask them to change it.</p>}>
          <input id="p3-steps-places" style={{ ...fieldInput, opacity: 0.6 }} disabled aria-describedby="p3-steps-places-why" placeholder="Not set" data-testid="p3-steps-places" />
        </Field>
        <div style={{ display: 'grid', gap: 8 }} data-testid="p3-new-more-rows">
          <LookRow title="Price" value={priceLine(d)} action={d.pay.length ? 'Change' : 'Pick'} onClick={() => setSheet('price')} disabled={busy} testId="p3-new-row-price" />
          {mark('prices', 'ticketUrl')}
          {problems.price && <p style={problemLine} data-testid="p3-new-price-row-problem">{problems.price}</p>}
          {d.pay.includes('ticket_link') && <LookRow title="Ticket link" value={d.ticketUrl.trim() || 'Not set'} action={d.ticketUrl.trim() ? 'Change' : 'Add'} onClick={() => setSheet('price')} disabled={busy} testId="p3-steps-row-ticket" />}
          <LookRow title="Description" value={descriptionLine(d)} action="Change" onClick={() => setSheet('description')} disabled={busy} testId="p3-new-row-description" />
        </div>
        <div style={{ border: `1px solid ${LOOK.line}`, borderRadius: 15, minHeight: 52, padding: '8px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: 17 }} data-testid="p3-new-raffle-label">{d.raffle ? 'Raffle: On' : 'Raffle: Off'}</p>
            <p style={whyLine}>Dancers can enter a free draw for your guest list.</p>
          </div>
          <button type="button" role="switch" aria-checked={!!d.raffle} aria-label="Raffle" disabled={busy} onClick={() => set({ raffle: !d.raffle })} data-testid="p3-new-raffle-switch"
            className="shrink-0 min-h-[44px] min-w-[52px] px-2 flex items-center justify-center disabled:opacity-50">
            <span className="block h-[26px] w-[44px] rounded-full relative" style={{ background: d.raffle ? LOOK.accent : '#6b7280' }}>
              <span className="absolute top-[3px] h-[20px] w-[20px] rounded-full bg-white" style={{ left: d.raffle ? 21 : 3 }} />
            </span>
          </button>
        </div>
      </div>)}

      {step === 4 && (<div style={{ display: 'grid', gap: 20 }} data-testid="p3-steps-review">
        <h2 style={headline}>Ready to go live?</h2>
        <div style={{ border: `1px solid ${LOOK.line}`, borderRadius: 15, padding: 20, display: 'grid', gap: 8 }} data-testid="p3-steps-summary">
          <p style={{ ...sub, fontWeight: 700, color: LOOK.ink }}>{d.name.trim() || 'No name yet'}</p>
          <p style={sub}>{whenLine(d, today)}</p>
          <p style={sub}>{sessionsLine(d)}</p>
          <p style={sub}>{venueLine}</p>
          <p style={sub}>{priceLine(d)}</p>
        </div>
        {busy && <p className="p3-ok" role="status" data-testid="p3-new-saving">Saving&hellip;</p>}
        <p style={whyLine} id="p3-new-live-why" data-testid="p3-new-live-why">{liveWhy ?? 'Ready to go live.'}</p>
        {draftWhy && <p style={whyLine} id="p3-new-draft-why" data-testid="p3-new-draft-why">{draftWhy}</p>}
        <button type="button" style={{ ...bigBtn, opacity: busy || liveWhy ? 0.5 : 1 }} disabled={busy || !!liveWhy} aria-describedby="p3-new-live-why" onClick={() => void save.run(true)} data-testid="p3-new-go-live">Go live</button>
        <button type="button" style={{ ...quietBtn, opacity: busy || draftWhy ? 0.5 : 1 }} disabled={busy || !!draftWhy} aria-describedby="p3-new-draft-why" onClick={() => void save.run(false)} data-testid="p3-new-save-draft">Save as draft</button>
      </div>)}

      {step < TOTAL && (<div style={{ display: 'grid', gap: 8 }}>
        {stepWhy && <p style={whyLine} id="p3-steps-why" data-testid="p3-steps-why">{stepWhy}</p>}
        <button type="button" style={{ ...bigBtn, opacity: busy || stepWhy ? 0.5 : 1 }} disabled={busy || !!stepWhy} aria-describedby={stepWhy ? 'p3-steps-why' : undefined}
          onClick={() => goStep(step + 1)} data-testid="p3-steps-next">Next</button>
      </div>)}

      {sheet === 'venue' && <VenueSheet onPick={(v) => { set({ venue: v }); setSheet(null); }} onClose={() => setSheet(null)} />}
      {sheet === 'repeat' && <RepeatSheetNew d={d} today={today} onChange={(r) => set({ repeat: r })} onClose={() => setSheet(null)} />}
      {sheet === 'sessions' && CREATE_LOOK && <SessionsSheetLook forms={d.sessions} venueId={d.venue?.id ?? null} teachers={teachersOn} prefill={flags.teachPrefill && teachersOn ? teachPrefill : null} onDone={(s) => { set({ sessions: s }); setSheet(null); }} onClose={() => setSheet(null)} />}
      {sheet === 'sessions' && !CREATE_LOOK && <SessionsSheet d={d} today={today} teachers={false} onChange={(s) => set({ sessions: s })} onClose={() => setSheet(null)} />}
      {sheet === 'description' && <DescriptionSheet value={d.description} onSave={(v) => { set({ description: v }); setSheet(null); }} onClose={() => setSheet(null)} />}
      {sheet === 'price' && <PriceSheet d={d} today={today} onChange={set} onClose={() => setSheet(null)}
        stripe={CREATE_LOOK && flags.stripeNudgeV2 && canSetUpPayouts(organiser.role) && stripeState !== null ? { connected: stripeState === 'connected', busy, why: draftWhy, onConnect: () => { setSheet(null); void save.run(false, P3_TICKET_PATHS.getPaid(organiser.id)); } } : undefined} />}
      {leaveSheet}
    </Shell>
  );
}
