import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { fullDate } from '@/modules/organiser/shared/dateWords';
import { localAsZTime } from '@/modules/organiser/shared/homeModel';
import { commandErrorMessage, isVersionConflict } from '@/modules/organiser/shared/selfServeErrors';
import { VenueFind } from '@/modules/organiser/p3/v2/VenueFind';
import { venueListFor } from '@/modules/organiser/p3/v2/WhereSheet';
import { shortDay } from '@/modules/organiser/p3/v2/eventStatusModel';
import { useVenueChange, type PickedVenue, type VenueChange } from '@/modules/organiser/p3/v2/VenueChange';
import { useVenueOptions, venueName } from '@/modules/organiser/shared/publicVenues';
import { venueOverridePatch } from '@/modules/organiser/dates/venueOverride';
import { passCount } from '@/modules/organiser/events/seriesExtras';
import { ticketProblem } from '@/modules/organiser/flows/change/changeModel';
import { FLYER_ACCEPT, FLYER_PROBLEM_COPY, FlyerError, checkFlyerBytes, checkFlyerFile, reencodeFlyer } from '@/modules/organiser/shared/flyerModel';
import { uploadFlyer } from '@/modules/organiser/shared/flyerUploadApi';
import { eventWorkspaceQueryKey, useSendOnce } from '@/modules/organiser/shared/runCommands';
import type { OverridePatch } from '@/modules/organiser/shared/seriesCommands';
import type { DateDetail, WorkspaceDate } from '@/modules/organiser/shared/seriesModel';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import {
  DATE_HAS_PEOPLE, L, MOVE_PEOPLE_COPY, addDateWhy, dateActions, moveNoticesOf, moveOutcomeCopy, peopleCountsOf, pickDayProblem, timeWord,
  type DateAction, type DateRow, type PeopleCounts,
} from '@/modules/organiser/p3/model';
import { cancelPlan } from '@/modules/organiser/p3/data/eventPage';
import { dateFieldsWhy, dateGalleryOf, datePriceRows, datePricesLock, photosWord, pricesWord } from '@/modules/organiser/p3/data/dateFields';
import {
  DATE_COPY, KeyRing, PLAN, PlanStepError, breakFactsOf, dateFactsOf, dateRowsOf, resetNormalPlan, seriesFactsOf, takenDays, undoFor, useDateDetail, useSendPlan,
  type DatePlan,
} from '@/modules/organiser/p3/data/dates';
import { CancelEventSheet, ReasonPick, type SendOnce } from '@/modules/organiser/p3/screens/CancelEventSheet';
import { ConflictNote, DateFieldSheet, KeptOffer, type FieldStep } from '@/modules/organiser/p3/screens/DateFieldSheets';
import { P3NightGoing } from '@/modules/organiser/p3/screens/P3Going';
import { NightReminderRow } from '@/modules/organiser/p3/reminder/NightReminderRow';
import { useGatedCopy } from '@/modules/organiser/p3/onboarding/gate';
import { Sheet } from '@/modules/organiser/p3/screens/Sheet';
import { DateSessions } from '@/modules/organiser/p3/screens/SessionSheet';
import type { Done } from '@/modules/organiser/p3/screens/StatusSheet';

/** Which date sheet is open: a stored date, a break, or "Add a date". */
export type DateOpen = { kind: 'date'; id: string; /** Open straight on the cancel step (reason picker) instead of the action list. */ start?: 'cancel' } | { kind: 'break'; date: string } | { kind: 'add' } | null;

type Step = 'list' | 'cancel' | 'move' | 'time' | 'details' | 'skip' | 'resetNormal'
  | 'edit-where' | 'edit-about' | 'edit-ticket' | 'edit-photo' | FieldStep;

const CONFIRM_STEP: Partial<Record<DateAction, Step>> = {
  cancel: 'cancel', move: 'move', time: 'time', details: 'details', skip: 'skip', resetNormal: 'resetNormal',
};

/** One write from a sheet: keys kept per plan (a retry is the same write), the error as plain copy. */
function useGo(ws: EventWorkspace, onDone: (d: Done) => void) {
  const send = useSendPlan(ws.series.id);
  const ring = useRef(new KeyRing());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // W-35: the last refusal was version_conflict (someone saved first): Save waits for Start again.
  const [conflict, setConflict] = useState(false);
  // The words the conflict itself left in `error`: the sheet's ConflictNote already says it, so the edit sheets hide just these.
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);
  const gated = useGatedCopy();
  /** `done` may read the reply (the move's notices); `intercept` takes a refusal the sheet handles itself (true = handled). */
  const go = async (plan: DatePlan, done: Done | ((reply: unknown) => Done), intercept?: (e: unknown) => boolean) => {
    setBusy(true);
    setError(null);
    setConflict(false);
    try {
      const reply = await send(plan, ring.current.for(plan), ws.series.version);
      ring.current.forget(plan);
      onDone(typeof done === 'function' ? done(reply) : done);
      return null;
    } catch (e) {
      if (intercept?.(e)) return null;
      const msg = gated(e, (x) => (x instanceof PlanStepError ? x.message : commandErrorMessage(x)));
      const clash = isVersionConflict(e instanceof PlanStepError ? e.cause : e);
      setError(msg);
      setConflict(clash);
      setConflictMsg(clash ? msg : null);
      return msg;
    } finally {
      setBusy(false);
    }
  };
  const sheetError = conflict && error === conflictMsg ? null : error;
  return { go, busy, error, sheetError, setError, conflict, setConflict, gated, forget: (plan: DatePlan) => ring.current.forget(plan) };
}

function ActionChoice({ row, busy, onPick }: { row: DateRow; busy: boolean; onPick: (a: DateAction) => void }) {
  const off = row.reason !== null;
  return (
    <button type="button" className="p3-choice" disabled={off || busy} data-testid={`p3-date-act-${row.action}`} data-enabled={!off}
      onClick={() => onPick(row.action)}>
      <span className={`p3-row-t ${row.danger && !off ? 'p3-danger-t' : ''}`}>{row.title}</span>
      <span className="p3-row-s">{row.reason ?? row.sub}</span>
    </button>
  );
}

function Err({ error }: { error: string | null }) {
  return error ? <p className="p3-error" role="alert" data-testid="p3-sheet-error">{error}</p> : null;
}

function Buttons({ children }: { children: ReactNode }) {
  return <div className="p3-stack-s">{children}</div>;
}

/** C3 `adddate`: a day from today on that the event does not already have. Nothing goes until one is picked. */
function AddDateSheet({ ws, today, onDone, onClose }: { ws: EventWorkspace; today: string; onDone: (d: Done) => void; onClose: () => void }) {
  const [day, setDay] = useState('');
  const { go, busy, error } = useGo(ws, onDone);
  const why = addDateWhy(seriesFactsOf(ws, today));
  const problem = day ? pickDayProblem(day, today, takenDays(ws)) : null;
  return (
    <Sheet title={DATE_COPY.addTitle(ws.series.name.trim() || L.noName)} onClose={onClose}>
      {why ? <p className="p3-warn" data-testid="p3-add-why">{why}</p> : (
        <>
          <label className="p3-field" htmlFor="p3-add-day">{L.addDate}</label>
          <input id="p3-add-day" className="p3-in" type="date" min={today} value={day} onChange={(e) => setDay(e.target.value)} data-testid="p3-add-day" />
          <p className="p3-note">{DATE_COPY.addHint}</p>
          {problem && <p className="p3-warn" role="alert">{problem}</p>}
          <Err error={error} />
          <Buttons>
            <button type="button" className="p3-btn" disabled={!day || !!problem || busy} data-testid="p3-add-go"
              onClick={() => void go(PLAN.add(day), { text: DATE_COPY.done.add(fullDate(day, today)), undo: null })}>
              {L.addThisDate}
            </button>
          </Buttons>
        </>
      )}
    </Sheet>
  );
}

/** C3 `date` for a break: "Put this week back" only. */
function BreakSheet({ ws, date, today, onDone, onClose }: { ws: EventWorkspace; date: string; today: string; onDone: (d: Done) => void; onClose: () => void }) {
  const { go, busy, error } = useGo(ws, onDone);
  const [row] = dateActions(seriesFactsOf(ws, today), breakFactsOf(ws, date), today);
  return (
    <Sheet title={`${fullDate(date, today)} \u00b7 ${L.skipped}`} onClose={onClose}>
      <p className="p3-note">{DATE_COPY.breakBody}</p>
      <div className="p3-stack-s" data-testid="p3-date-actions">
        <ActionChoice row={row} busy={busy} onPick={() => void go(PLAN.unskip(date), { text: DATE_COPY.done.unskip, undo: null })} />
      </div>
      <Err error={error} />
    </Sheet>
  );
}

/**
 * A row of C3 `dayown`: this date's own value, or the usual one. `why` (W3b-2): the row cannot
 * change here, said instead of a live link (a festival's name, photos, price; a team-set list).
 * It greys "use usual" too: clearing the value is a change (fix round 1).
 */
function OwnRow({ label, own, usual, testId, busy, why = null, onEdit, onUsual }: {
  label: string; own: string | null; usual: string | null; testId: string; busy: boolean; why?: string | null; onEdit: () => void; onUsual: () => void;
}) {
  return (
    <div className="p3-row p3-row-col" data-testid={testId} data-enabled={!why}>
      <span className="p3-row-t">{label} <span className="p3-chip">{own ? L.onlyThis : L.sameUsual}</span></span>
      <span className="p3-row-s p3-plain">{own ?? usual ?? L.notSet}</span>
      {own && (
        <span className="p3-row-s">{L.usually}: {usual ?? DATE_COPY.usuallyNothing} &middot;{' '}
          <button type="button" className="p3-link" disabled={busy || !!why} aria-describedby={why ? `${testId}-why` : undefined} onClick={onUsual}
            data-testid={`${testId}-usual`}>{L.useUsual}</button>
        </span>
      )}
      {why ? <span className="p3-row-s" id={`${testId}-why`} data-testid={`${testId}-why`}>{why}</span>
        : <button type="button" className="p3-link" disabled={busy} onClick={onEdit} data-testid={`${testId}-edit`}>{L.changeForDate}</button>}
    </div>
  );
}

type OneDateProps = React.ComponentProps<typeof OneDateSteps>;
/** The date sheet with the questions of a venue change drawn over it. */
function OneDateSheet(props: Omit<OneDateProps, 'venue'>) {
  const venue = useVenueChange();
  return <><OneDateSteps {...props} venue={venue} />{venue.node}</>;
}

/** The C3 date sheet (`date`, `dtime`, `skip`, `resetdate`, `dayown`, `cancelnext` recurring wording) for one stored date. */
function OneDateSteps({ ws, d, detail, today, onDone: finish, onClose, onCancelEvent, refresh, gen, start: startStep, venue }: {
  venue: VenueChange; start?: 'cancel'; ws: EventWorkspace; d: WorkspaceDate; detail: DateDetail | null; today: string;
  onDone: (x: Done) => void; onClose: () => void; onCancelEvent: () => void;
  /** W-35: re-read this date and the event (fresh versions); resolves to the date as it is now. */
  refresh: () => Promise<DateDetail>;
  /** Bumped by each re-read: a field sheet remounts on it, from the fresh value. */
  gen: number;
}) {
  const [step, setStep] = useState<Step>(startStep ?? 'list');
  const [reason, setReason] = useState<string | null>(null);
  const [text, setText] = useState('');
  /** Q10: set when the server refused a move because people are on the date; the counts, or null when none parsed. */
  const [people, setPeople] = useState<{ counts: PeopleCounts | null } | null>(null);
  const venues = useVenueOptions();
  const venueNow = detail?.venueOverride ?? ws.series.default_venue_id;
  /** The write on its way changes the venue and not the flyer: the old flyer is asked about before the sheet closes. */
  const venueSent = useRef(false);
  /** The photo step was opened to replace a hidden flyer. */
  const newFlyer = useRef(false);
  /** `addFlyer` as last drawn: `onDone` needs it before `startAgain` and `to` exist. */
  const addFlyerNow = useRef<() => void>(() => undefined);
  const onDone = (x: Done) => {
    if (!venueSent.current) { finish(x); return; }
    venueSent.current = false;
    void venue.offerFlyer({
      target: { occurrenceId: d.id }, fromId: venueNow,
      // the venue save moved the date's version: read it again before the picture goes
      onAdd: () => addFlyerNow.current(),
      onDone: (problem) => finish(problem ? { ...x, text: `${x.text} ${problem}` } : x),
    });
  };
  const { go, busy, error, sheetError, setError, conflict, setConflict, gated, forget } = useGo(ws, onDone);
  /** One write that changes this date's venue: asked first. null = saved or kept (nothing sent), else the error. */
  const goVenue = async (plan: DatePlan, to2: string | null, words: Done, keepsFlyer: boolean, picked?: PickedVenue): Promise<string | null> => {
    const a = await venue.ask({ target: { occurrenceId: d.id }, venueId: to2, fromId: venueNow, picked, dateWords: shortDay(d.occurrence_date) });
    if (a.go === false) { if (step === 'edit-where') setStep('details'); return a.error; }
    venueSent.current = keepsFlyer;
    const failed = await go(plan, words);
    if (failed !== null) venueSent.current = false;
    return failed;
  };
  // W-35: what the person had typed when they started again, offered back (About / Ticket).
  const [kept, setKept] = useState<string | null>(null);
  const [restarting, setRestarting] = useState(false);
  const startAgain = async (): Promise<DateDetail | null> => {
    setRestarting(true);
    try {
      const fresh = await refresh();
      setError(null);
      setConflict(false);
      return fresh;
    } catch (e) {
      // still in conflict: Save stays held, Start again stays the retry
      setError(gated(e, commandErrorMessage));
      return null;
    } finally {
      setRestarting(false);
    }
  };
  const facts = dateFactsOf(ws, d, detail);
  const rows = dateRowsOf(ws, d, detail, facts, today);
  const day = fullDate(d.occurrence_date, today);
  const start = localAsZTime(d.materialised_start_utc) ?? detail?.start ?? null;
  const done = (action: DateAction, words: string): Done => ({ text: words, ...undoFor(action, d, d.occurrence_date) });
  const to = (s: Step, value = '') => { setError(null); setConflict(false); setKept(null); setPeople(null); setText(value); setStep(s); };
  function addFlyer() {
    newFlyer.current = true;
    void startAgain().then((ok) => (ok ? to('edit-photo') : venue.flyerFailed()));
  }
  useEffect(() => { addFlyerNow.current = addFlyer; });
  /** Send the move; a first-time or repeat `date_has_people` opens (or refreshes) the confirm step instead of an error. */
  const sendMove = (acknowledge: boolean) => {
    const plan = PLAN.move(d, text, acknowledge);
    // A confirmed resend is a NEW write: never reuse the key of the refused one (or of an earlier confirm).
    if (acknowledge) forget(plan);
    setPeople(null);
    // "Moved to {day}.", plus who was emailed when the reply carries notices (never a claim without them).
    const words = (reply: unknown) => moveOutcomeCopy(moveNoticesOf(reply), DATE_COPY.done.move(fullDate(text, today))).done;
    void go(plan, (reply) => ({ text: words(reply), ...undoFor('move', d, d.occurrence_date) }), (e) => {
      const msg = e && typeof e === 'object' ? (e as { message?: unknown }).message : null;
      if (typeof msg !== 'string' || !DATE_HAS_PEOPLE.test(msg.trim())) return false;
      setPeople({ counts: peopleCountsOf(e) });
      return true;
    });
  };
  const s = ws.series;

  const pick = (a: DateAction) => {
    if (a === 'cancelEvent') return onCancelEvent();
    if (a === 'bringBack') return void go(PLAN.bringBack(d), done(a, DATE_COPY.done.bringBack));
    const next = CONFIRM_STEP[a];
    if (next) to(next, a === 'time' ? start ?? '' : '');
  };
  const saveDetail = (patch: OverridePatch) => void go(PLAN.details(d, patch), done('details', DATE_COPY.done.details));
  const back = () => to(step.startsWith('edit-') ? 'details' : 'list');
  const backLink = <button type="button" className="p3-link" onClick={back}>&larr; Back</button>;

  if (step === 'cancel') {
    return (
      <Sheet title={DATE_COPY.cancelTitle(s.name.trim() || L.noName, day)} onClose={onClose}>
        {backLink}
        <p className="p3-note">{DATE_COPY.cancelBody(day)}</p>
        <ReasonPick picked={reason} busy={busy} onPick={(r) => { setError(null); setReason(r); }} />
        <Err error={error} />
        <Buttons>
          <button type="button" className="p3-btn p3-btn-danger" disabled={!reason || busy} data-testid="p3-date-cancel-go"
            onClick={() => reason && void go(PLAN.cancel(d, reason), done('cancel', DATE_COPY.done.cancel))}>
            {reason ? DATE_COPY.cancelGo : DATE_COPY.pick}
          </button>
          <button type="button" className="p3-btn p3-btn-line" onClick={onClose}>{DATE_COPY.keep}</button>
        </Buttons>
      </Sheet>
    );
  }
  if (step === 'move') {
    const problem = text ? pickDayProblem(text, today, takenDays(ws)) : null;
    if (people) {
      const body = MOVE_PEOPLE_COPY.body(people.counts);
      return (
        <Sheet title={DATE_COPY.moveTitle(day)} onClose={onClose}>
          <div className="p3-stack-s" data-testid="p3-move-people">
            <p className="p3-row-t" data-testid="p3-move-people-title">{MOVE_PEOPLE_COPY.title(people.counts?.total ?? null)}</p>
            {body && <p className="p3-note" data-testid="p3-move-people-body">{body}</p>}
            <p className="p3-warn" data-testid="p3-move-people-tell">{MOVE_PEOPLE_COPY.tell(people.counts)}</p>
          </div>
          <Err error={error} />
          <Buttons>
            <button type="button" className="p3-btn min-h-[44px]" disabled={busy} data-testid="p3-move-anyway" onClick={() => sendMove(true)}>
              {MOVE_PEOPLE_COPY.anyway}
            </button>
            <button type="button" className="p3-btn p3-btn-line min-h-[44px]" disabled={busy} data-testid="p3-move-another" onClick={() => setPeople(null)}>
              {MOVE_PEOPLE_COPY.another}
            </button>
          </Buttons>
        </Sheet>
      );
    }
    return (
      <Sheet title={DATE_COPY.moveTitle(day)} onClose={onClose}>
        {backLink}
        <label className="p3-field" htmlFor="p3-move-day">{L.dateAct.move[0]}</label>
        <input id="p3-move-day" className="p3-in" type="date" min={today} value={text} onChange={(e) => setText(e.target.value)} data-testid="p3-move-day" />
        <p className="p3-note">{DATE_COPY.moveHint}</p>
        {problem && <p className="p3-warn" role="alert">{problem}</p>}
        <Err error={error} />
        <Buttons>
          <button type="button" className="p3-btn" disabled={!text || !!problem || busy} data-testid="p3-move-go"
            onClick={() => sendMove(false)}>
            {DATE_COPY.moveGo}
          </button>
        </Buttons>
      </Sheet>
    );
  }
  if (step === 'time') {
    const ok = /^([01]\d|2[0-3]):[0-5]\d$/.test(text) && text !== start;
    return (
      <Sheet title={DATE_COPY.timeTitle(day)} onClose={onClose}>
        {backLink}
        <p className="p3-note">{DATE_COPY.timeBody}</p>
        <label className="p3-field" htmlFor="p3-time-start">{DATE_COPY.startsAt}</label>
        <input id="p3-time-start" className="p3-in" type="time" step={900} value={text} onChange={(e) => setText(e.target.value)} data-testid="p3-time-start" />
        <p className="p3-note">{DATE_COPY.now(start)}</p>
        <Err error={error} />
        <Buttons>
          <button type="button" className="p3-btn" disabled={!ok || busy} data-testid="p3-time-go"
            onClick={() => void go(PLAN.time(d, text), done('time', DATE_COPY.done.time(text)))}>
            {L.saveOne}
          </button>
        </Buttons>
      </Sheet>
    );
  }
  if (step === 'skip' || step === 'resetNormal') {
    const plan = step === 'skip' ? PLAN.skip(d) : resetNormalPlan(d, detail);
    const title = step === 'skip' ? DATE_COPY.skipTitle(day) : DATE_COPY.resetTitle;
    const words = step === 'skip' ? DATE_COPY.done.skip : DATE_COPY.done.resetNormal;
    return (
      <Sheet title={title} onClose={onClose}>
        {backLink}
        {step === 'skip' && <p className="p3-note">{DATE_COPY.skipBody}</p>}
        {step === 'skip' && facts.ownDetails && <p className="p3-warn">{DATE_COPY.skipOwn}</p>}
        {step === 'skip' && <p className="p3-note">{DATE_COPY.skipHint}</p>}
        {step === 'resetNormal' && <p className="p3-note">{DATE_COPY.resetBody(day)}</p>}
        {step === 'resetNormal' && detail?.cancelled && fieldsOwned(detail) && <p className="p3-warn" data-testid="p3-reset-cancelled">{L.dateFieldsCancelled}</p>}
        <Err error={error} />
        <Buttons>
          <button type="button" className="p3-btn" disabled={!plan || busy} data-testid={`p3-${step}-go`}
            onClick={() => plan && void (step === 'resetNormal' && detail?.venueOverride ? goVenue(plan, s.default_venue_id, done(step, words), !detail.coverImageOverride) : go(plan, done(step, words)))}>
            {step === 'skip' ? DATE_COPY.skipGo : DATE_COPY.resetGo}
          </button>
          <button type="button" className="p3-btn p3-btn-line" onClick={back}>{step === 'resetNormal' ? DATE_COPY.keepMine : DATE_COPY.keepIt}</button>
        </Buttons>
      </Sheet>
    );
  }
  if (step === 'details') {
    const usualPlace = venueName(venues.data, s.default_venue_id);
    const ownPlace = detail?.venueOverride ? venueName(venues.data, detail.venueOverride) ?? detail.venueOverride : null;
    const fieldsWhy = dateFieldsWhy(ws);
    const usualPrices = datePricesLock(ws, null) ? L.pricesLockedCount(passCount(ws)) : pricesWord(datePriceRows(ws, null));
    const ownPrices = datePricesLock(ws, detail) ? L.pricesLockedCount(detail?.passesOverride?.length ?? 0) : pricesWord(datePriceRows(ws, detail));
    return (
      <Sheet title={DATE_COPY.detailsTitle(day)} onClose={onClose}>
        {backLink}
        <p className="p3-note">{DATE_COPY.detailsBody}</p>
        <div className="p3-card p3-tight p3-list" data-testid="p3-dayown">
          <OwnRow label={L.where} own={ownPlace} usual={usualPlace} testId="p3-own-where" busy={busy}
            onEdit={() => to('edit-where')} onUsual={() => void goVenue(PLAN.details(d, { venue_id: null, city_id: null }), s.default_venue_id, done('details', DATE_COPY.done.details), true)} />
          <OwnRow label={L.aboutDate} own={detail?.descriptionOverride ?? null} usual={s.default_description} testId="p3-own-about" busy={busy}
            onEdit={() => to('edit-about', detail?.descriptionOverride ?? s.default_description ?? '')} onUsual={() => saveDetail({ description: null })} />
          <OwnRow label={L.ticket} own={detail?.ticketUrlOverride ?? null} usual={s.default_ticket_url} testId="p3-own-ticket" busy={busy}
            onEdit={() => to('edit-ticket', detail?.ticketUrlOverride ?? '')} onUsual={() => saveDetail({ ticket_url: null })} />
          <OwnRow label={L.photo} own={detail?.coverImageOverride ? L.onlyThis : null} usual={s.default_cover_image_url ? L.sameUsual : null} testId="p3-own-photo" busy={busy}
            onEdit={() => to('edit-photo')} onUsual={() => saveDetail({ cover_image_url: null })} />
          {/* W3b-2: name, photos, price (occurrence.set_override title / gallery / passes) */}
          <OwnRow label={L.dateName} own={detail?.titleOverride ?? null} usual={s.name.trim() || L.noName} testId="p3-own-name" busy={busy} why={fieldsWhy}
            onEdit={() => to('edit-name')} onUsual={() => saveDetail({ title: null })} />
          <OwnRow label={L.datePhotos} own={detail?.galleryOverride != null ? photosWord(detail.galleryOverride.length) : null}
            usual={photosWord(dateGalleryOf(ws, null).length)} testId="p3-own-photos" busy={busy} why={fieldsWhy}
            onEdit={() => to('edit-photos')} onUsual={() => saveDetail({ gallery: null })} />
          <OwnRow label={L.datePrice} own={detail?.passesOverride != null ? ownPrices : null} usual={usualPrices} testId="p3-own-price" busy={busy}
            why={fieldsWhy ?? datePricesLock(ws, detail)} onEdit={() => to('edit-price')} onUsual={() => saveDetail({ passes: null })} />
        </div>
        <Err error={error} />
      </Sheet>
    );
  }
  if (step === 'edit-where') {
    // saves at once for this date; a failure goes back to the sheet, which keeps what was typed (P2)
    const saveWhere = async (venueId: string | null, c?: PickedVenue) => {
      try {
        const patch = await venueOverridePatch(venueId, venueId ? venueListFor(venueId, c, venues.data) : venues.data);
        const failed = await goVenue(PLAN.details(d, patch), venueId ?? s.default_venue_id, done('details', DATE_COPY.done.details), true, c);
        return failed === null ? { ok: true } : { ok: false, error: failed };
      } catch {
        return { ok: false, error: null };
      }
    };
    return (
      <VenueFind mode="night" dateWords={day} current={detail?.venueOverride ?? s.default_venue_id} changed={!!detail?.venueOverride}
        onSave={(id, c) => saveWhere(id === s.default_venue_id ? null : id, c)} onBack={() => saveWhere(null)} onClose={back} />
    );
  }
  if (step === 'edit-about' || step === 'edit-ticket') {
    const about = step === 'edit-about';
    const was = (about ? detail?.descriptionOverride ?? s.default_description : detail?.ticketUrlOverride ?? '') ?? '';
    const problem = !about && text.trim() ? ticketProblem(text.trim()) : null;
    const changed = text.trim() !== was.trim() && !!text.trim();
    return (
      <Sheet title={about ? L.aboutDate : L.ticket} onClose={onClose}>
        {backLink}
        <label className="p3-field" htmlFor="p3-own-text">{about ? L.aboutDate : L.ticket}</label>
        {about
          ? <textarea id="p3-own-text" className="p3-in" value={text} onChange={(e) => setText(e.target.value)} data-testid="p3-own-text" />
          : <input id="p3-own-text" className="p3-in" type="url" inputMode="url" value={text} onChange={(e) => setText(e.target.value)} data-testid="p3-own-text" />}
        {!about && <p className="p3-note">{DATE_COPY.ticketHint}</p>}
        {problem && <p className="p3-warn" role="alert">{problem}</p>}
        {kept !== null && <KeptOffer onPut={() => { setText(kept); setKept(null); }} onDrop={() => setKept(null)} />}
        <Err error={sheetError} />
        {conflict && (
          <ConflictNote busy={restarting} onStart={async () => {
            const mine = text;
            const fresh = await startAgain();
            if (!fresh) return;
            const now = (about ? fresh.descriptionOverride ?? s.default_description : fresh.ticketUrlOverride ?? '') ?? '';
            setText(now);
            setKept(mine.trim() !== now.trim() ? mine : null);
          }} />
        )}
        <Buttons>
          <button type="button" className="p3-btn" disabled={!changed || !!problem || busy || conflict} data-testid="p3-own-save"
            onClick={() => saveDetail(about ? { description: text } : { ticket_url: text })}>
            {L.saveOne}
          </button>
        </Buttons>
      </Sheet>
    );
  }
  if (step === 'edit-name' || step === 'edit-photos' || step === 'edit-price') {
    return (
      <DateFieldSheet step={step} gen={gen} ws={ws} detail={detail} busy={busy || restarting} error={sheetError} onSave={saveDetail} onBack={back} onClose={onClose}
        conflict={conflict} restarting={restarting} onStartAgain={async () => !!(await startAgain())} />
    );
  }
  if (step === 'edit-photo') {
    const upload = async (file: File | undefined) => {
      if (!file) return;
      const quick = checkFlyerFile(file);
      if (quick) return setError(FLYER_PROBLEM_COPY[quick]);
      setError(null);
      setText(DATE_COPY.uploading);
      try {
        const bad = await checkFlyerBytes(file);
        if (bad) throw new FlyerError(bad);
        const url = await uploadFlyer(s.id, await reencodeFlyer(file));
        setText('');
        if (await go(PLAN.details(d, { cover_image_url: url }), done('details', DATE_COPY.done.details)) !== null && newFlyer.current) venue.flyerFailed();
      } catch (e) {
        setText('');
        if (newFlyer.current) venue.flyerFailed();
        setError(e instanceof FlyerError ? FLYER_PROBLEM_COPY[e.problem] : commandErrorMessage(e));
      }
    };
    return (
      <Sheet title={L.photo} onClose={onClose}>
        {backLink}
        <label className="p3-field" htmlFor="p3-own-photo">{L.photo}</label>
        <input id="p3-own-photo" className="p3-in" type="file" accept={FLYER_ACCEPT} disabled={busy || !!text}
          onChange={(e) => void upload(e.target.files?.[0])} data-testid="p3-own-photo-file" />
        <p className="p3-note">{text || DATE_COPY.photoHint}</p>
        <Err error={error} />
      </Sheet>
    );
  }

  const cancelled = facts.state === 'cancelled';
  return (
    <Sheet title={start && !cancelled ? `${day}, ${timeWord(start)}` : day} onClose={onClose}>
      <p className="p3-note" data-testid="p3-date-state">
        {cancelled ? DATE_COPY.cancelledBody(detail?.cancellationReason ?? null) : facts.ownDetails ? L.ownChanges : L.sameUsual}
      </p>
      <div className="p3-stack-s" data-testid="p3-date-actions">
        {rows.map((r) => <ActionChoice key={r.action} row={r} busy={busy} onPick={pick} />)}
      </div>
      <Err error={error} />
      {!cancelled && <NightReminderRow occurrenceId={d.id} />}
      <P3NightGoing seriesId={ws.series.id} seriesName={ws.series.name.trim() || L.noName} nightKey={{ occurrenceId: d.id }} testId="p3-date-going" />
      {/* W2d: this date's sessions (organiser_get_occurrence_programme_v1), each opening the session sheet on "Just this date" */}
      <DateSessions ws={ws} today={today} date={d} onDone={onDone} />
    </Sheet>
  );
}

/** A cancelled date still holding its own name, photos or price: the owner arm refuses those keys until it is back. */
const fieldsOwned = (d: DateDetail) => d.titleOverride !== null || d.galleryOverride !== null || d.passesOverride !== null;

function StoredDate({ ws, id, today, onDone, onClose, onCancelEvent, start }: {
  start?: 'cancel'; ws: EventWorkspace; id: string; today: string; onDone: (d: Done) => void; onClose: () => void; onCancelEvent: () => void;
}) {
  // A write that committed but lost its response (a skip removes the date) reloads the page
  // under the error: keep the date the sheet opened on, so the error and its retry (the same
  // keys, a replay) stay on screen instead of the sheet vanishing.
  const live = ws.dates.find((x) => x.id === id);
  const [seen, setSeen] = useState<WorkspaceDate | undefined>(live);
  if (live && live !== seen) setSeen(live);
  const d = live ?? (seen?.id === id ? seen : undefined);
  const detail = useDateDetail(d ? id : null);
  const qc = useQueryClient();
  const [gen, setGen] = useState(0);
  // W-35 Start again: the date (its own values) and the event (the date's version, older pages too), read again.
  const refresh = async (): Promise<DateDetail> => {
    const [r] = await Promise.all([
      detail.refetch(),
      qc.refetchQueries({ queryKey: eventWorkspaceQueryKey(ws.series.id) }, { throwOnError: true }),
    ]);
    if (r.isError || !r.data) throw r.error ?? new Error('This date didn\u2019t load.');
    setGen((g) => g + 1);
    return r.data;
  };
  if (!d) return null;
  if (!detail.data && (detail.isPending || detail.isError)) {
    return (
      <Sheet title={fullDate(d.occurrence_date, today)} onClose={onClose}>
        {detail.isPending ? <p className="p3-note">{DATE_COPY.loading}</p> : (
          <div className="p3-stack-s">
            <p className="p3-error" role="alert">{DATE_COPY.loadError}</p>
            <button type="button" className="p3-btn p3-btn-line" onClick={() => void detail.refetch()}>Try again</button>
          </div>
        )}
      </Sheet>
    );
  }
  return <OneDateSheet ws={ws} d={d} detail={detail.data} today={today} onDone={onDone} onClose={onClose} onCancelEvent={onCancelEvent} refresh={refresh} gen={gen} start={start} />;
}

/**
 * Every date sheet of a page (event page Coming rows, All dates). A one-off's "Cancel the
 * event" opens THE W2c CancelEventSheet (series.cancel_one_off): one control, one mapping.
 */
export function DateSheets({ ws, today, open, onClose, onDone }: {
  ws: EventWorkspace; today: string; open: DateOpen; onClose: () => void; onDone: (d: Done) => void;
}) {
  const [oneOff, setOneOff] = useState(false);
  const once = useSendOnce(ws.series.id);
  const sendOnce: SendOnce = (command, key) => once(command, ws.series.version, key);
  const plan = cancelPlan(ws, today);
  const close = () => { setOneOff(false); onClose(); };
  const done = (d: Done) => { setOneOff(false); onDone(d); };
  if (!open) return null;
  if (oneOff && plan) return <CancelEventSheet name={ws.series.name.trim() || L.noName} plan={plan} send={sendOnce} onDone={done} onClose={close} />;
  if (open.kind === 'add') return <AddDateSheet ws={ws} today={today} onDone={done} onClose={close} />;
  if (open.kind === 'break') return <BreakSheet ws={ws} date={open.date} today={today} onDone={done} onClose={close} />;
  return <StoredDate ws={ws} id={open.id} start={open.start} today={today} onDone={done} onClose={close} onCancelEvent={() => setOneOff(true)} />;
}
