import { lazy, Suspense, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { flags } from '@/lib/featureFlags';
import { V2Sheet } from './V2Sheet';
import { PauseCalendar } from './PauseCalendar';
import { REMOVE_STAYS_SUB, removeBlocked } from '../data/eventPage';
import {
  EVS, PAUSE_UNTIL, dayMonth, inPauseWindow, longDay, pauseFailure, pausePicks, blockedNextStep, blockedSoldLine, endParts, comingTwoDates, refusalKind, soldCount, soldReady,
  type SoldState, type StatusDate, type TonightAnswer,
} from './eventStatusModel';
import { WEEKDAY_NAMES } from '../../shared/dateWords';
import { changeBlocksKey, fetchChangeBlocks, type ChangeBlocks } from '../../shared/selfServeApi';
import { AdminStatusDraft } from './GapSheets';
import type { EventWorkspace } from '../../events/eventModel';
import { endPick, useRepeatDryRun } from './useRepeatDryRun';
import './eventStatus.css';
import './adminBar.css';

const TicketsEntry = lazy(() => import('../tickets/TicketsEntry').then((m) => ({ default: m.TicketsEntry })));

/**
 * W8b fix 2: where a day-tickets-only row of the blocked sheet leads. The orders list with its refund sheet (startOn orders), the
 * same overlay TicketList opens, so it works with ticketEditorV3 on or off. Both hosts of the blocked sheet use it. Off (no
 * organiserTicketing) = no orders list, so the row stays plain text. Closing returns to the event screen: the overlay unmounts.
 */
export const canOpenDayOrders = (): boolean => flags.organiserTicketing;
export function DayTicketOrders({ seriesId, onClose }: { seriesId: string; onClose: () => void }) {
  return <Suspense fallback={null}><TicketsEntry seriesId={seriesId} startOn="orders" onOrdersClose={onClose} /></Suspense>;
}

/** Props every status sheet shares. A sheet never closes itself on confirm: the parent does, after a saved change. */
export interface EventStatusCommon {
  /** The series name. */
  name: string;
  error?: string | null;
  busy?: boolean;
  onClose: () => void;
}

function Alert({ error }: { error?: string | null }) {
  return error ? <p className="evs-alert" role="alert" data-testid="evs-error">{error}</p> : null;
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <V2Sheet open title={title} onClose={onClose} closeWord={EVS.close} className="evs-sheet">{children}</V2Sheet>;
}

function Ask({ answer, onAnswer }: { answer: TonightAnswer | null; onAnswer: (a: TonightAnswer) => void }) {
  return (
    <div className="evs-group" data-testid="evs-ask">
      <p className="evs-ask">{EVS.tonightAsk}</p>
      <div className="evs-row" role="group" aria-label={EVS.tonightAsk}>
        <button type="button" className="evs-choice" aria-pressed={answer === 'ran'} onClick={() => onAnswer('ran')}>{EVS.tonightRan}</button>
        <button type="button" className="evs-choice" aria-pressed={answer === 'not_running'} onClick={() => onAnswer('not_running')}>{EVS.tonightOff}</button>
      </div>
    </div>
  );
}

// ---- End ---------------------------------------------------------------------------------

export interface EndSheetProps extends EventStatusCommon {
  /** Repeating events: keep some coming dates and stop the rule. */
  onStop?: () => void;
  weekly: boolean;
  tonight: boolean;
  paused: boolean;
  /** A picked last night is checked (dry run) against this before it saves; absent = no check. */
  ws?: EventWorkspace;
  /** The series dates and today (YYYY-MM-DD): the next two not-cancelled coming dates are offered as last night. */
  dates: readonly StatusDate[];
  today: string;
  /** Weekday word for the quiet link, e.g. Friday. */
  weekday: string;
  /** The series rule weekday (0-6) from seriesRuleDay: the only weekday offered as a last night. */
  ruleDay: number;
  onConfirm: (pick: { last: string | null; answer: TonightAnswer | null }) => void;
  onPause: () => void;
  onCancelAll: () => void;
  onRemove: () => void;
}

export function EndSheet(p: EndSheetProps) {
  const [last, setLast] = useState<string | null>(null);
  const [answer, setAnswer] = useState<TonightAnswer | null>(null);
  const parts = endParts({ weekly: p.weekly, tonight: p.tonight, paused: p.paused, last, answer });
  // Coming = today onward; only dates on the series rule weekday (the end command refuses any other).
  const next = comingTwoDates(p.dates, p.today, p.ruleDay);
  const dry = useRepeatDryRun(p.ws, p.weekly && p.ws ? endPick(p.ws, last, p.ruleDay, p.today) : null);
  return (
    <Sheet title={parts.title(p.name)} onClose={p.onClose}>
      <p className="evs-p">{EVS.endBody}</p>
      {parts.showLast && (
        <div className="evs-group" data-testid="evs-last">
          <p className="evs-label">{EVS.lastNight}</p>
          <div className="evs-row" role="group" aria-label={EVS.lastNight}>
            <button type="button" className="evs-choice" aria-pressed={last === null} onClick={() => setLast(null)}>{EVS.noMore}</button>
            {next.map((d) => (
              <button key={d.key} type="button" className="evs-choice" aria-pressed={last === d.key} onClick={() => setLast(d.key)}>{d.label}</button>
            ))}
          </div>
        </div>
      )}
      {parts.showAsk && <Ask answer={answer} onAnswer={setAnswer} />}
      <Alert error={p.error} />
      {dry.lines('evs')}
      <button type="button" className="evs-main" style={{ marginTop: parts.mainTop }} data-testid="evs-confirm"
        disabled={p.busy || parts.needsAnswer || dry.off} onClick={() => { if (!dry.hold()) p.onConfirm({ last, answer: parts.showAsk ? answer : null }); }}>{EVS.endGo}</button>
      {parts.showPause && <button type="button" className="evs-ghost pri" style={{ marginTop: 10 }} data-testid="evs-pause-instead" onClick={p.onPause}>{EVS.pauseInstead}</button>}
      {p.onStop && <button type="button" className="evs-quiet" data-testid="evs-stop-repeating" onClick={p.onStop}>Stop repeating</button>}
      {parts.showCancelAll && <button type="button" className="evs-quiet" data-testid="evs-cancelall-instead" onClick={p.onCancelAll}>{EVS.cancelAllInstead(p.weekday)}</button>}
      <button type="button" className="evs-quiet" data-testid="evs-remove-instead" onClick={p.onRemove}>{EVS.removeInstead}</button>
    </Sheet>
  );
}

// ---- The admin's one status sheet ----------------------------------------------------------

export type AdminMove = 'live' | 'pause' | 'draft' | 'end' | 'stop' | 'off';
const MOVES: Record<AdminMove, [string, string]> = {
  live: ['Put it live', 'Dancers can find it and book.'],
  pause: ['Pause', 'Dancers stop seeing coming dates until it is back on.'],
  draft: ['Back to draft', 'Dancers no longer see it. Nothing is lost.'],
  end: ['End the event', 'Coming dates go. Past nights stay.'],
  stop: ['Stop repeating', 'You keep the dates you pick. No new ones.'],
  off: ['Take it off the site', 'You choose whether past nights stay.'],
};

/** Only the moves the server takes from this status. `repeats`: a repeating event with a rule (a running course must keep its schedule). */
export function adminMoves(status: string, repeats: boolean): AdminMove[] {
  if (status === 'live') return ['pause', 'draft', 'end', ...(repeats ? ['stop' as const] : []), 'off'];
  if (status === 'paused') return ['live', 'draft', 'end', ...(repeats ? ['stop' as const] : []), 'off'];
  if (status === 'ended') return ['live', 'off'];
  return status === 'archived' ? [] : ['live'];
}

/** Why it cannot go back to draft: who is booked on coming dates; null = nobody. There is no way past it. */
export function draftBlockWords(b: ChangeBlocks, paused: boolean): string | null {
  const n = (count: number, one: string, many: string) => (count > 0 ? [`${count} ${count === 1 ? one : many}`] : []);
  const parts = [
    ...n(b.paid, 'person has paid', 'people have paid'), ...n(b.passes, 'has a pass', 'have a pass'),
    ...n(b.guestList, 'is on the guest list', 'are on the guest list'), ...n(b.raffle, 'is in the raffle', 'are in the raffle'),
  ];
  if (!parts.length) return null;
  const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
  // the first count names who it counts, whichever it is
  const first = b.paid > 0 ? list : list.replace(/^\d+/, (d) => `${d} ${d === '1' ? 'person' : 'people'}`);
  return `${first} for coming dates. ${paused ? 'Keep it paused' : 'Pause it'} instead, so nobody new can book.`;
}

/** Back to draft: who has booked is read each time it opens, and nothing can be sent until that read is in. */
export function DraftSheet(p: { seriesId: string; paused: boolean; error: string | null; busy: boolean; onDraft: () => void; onClose: () => void }) {
  const q = useQuery({ queryKey: changeBlocksKey(p.seriesId), queryFn: () => fetchChangeBlocks(p.seriesId), staleTime: 0, gcTime: 0, retry: 1 });
  return (
    <AdminStatusDraft checking={q.isPending || (q.isFetching && !p.busy && !p.error)} checkFailed={q.isError} onRetryCheck={() => void q.refetch()}
      blocked={q.data ? draftBlockWords(q.data, p.paused) : null} busy={p.busy} failed={p.error ?? false} onDraft={p.onDraft} onClose={p.onClose} />
  );
}

export function StatusMovesSheet(p: { status: string; word: string; repeats: boolean; error: string | null; busy: boolean; onMove: (m: AdminMove) => void; onClose: () => void }) {
  return (
    <Sheet title={`Status: ${p.word}`} onClose={p.onClose}>
      {adminMoves(p.status, p.repeats).map((m) => (
        <button key={m} type="button" className="as-move" disabled={p.busy} onClick={() => p.onMove(m)} data-testid={`as-${m}`}>
          <strong>{m === 'live' && p.status === 'ended' ? 'Bring it back' : MOVES[m][0]}</strong>
          <span>{m === 'live' && p.status === 'ended' ? 'It is live again. Add its dates after: it does not start repeating by itself.' : MOVES[m][1]}</span>
        </button>
      ))}
      <Alert error={p.error} />
    </Sheet>
  );
}

export function TakeOffSheet(p: { ended: boolean; tonight: boolean; booked: string | null; error: string | null; busy: boolean; onKeepPast: (a: TonightAnswer | null) => void; onHide: () => void; onClose: () => void }) {
  const [keep, setKeep] = useState<boolean | null>(p.ended ? false : null);
  const [answer, setAnswer] = useState<TonightAnswer | null>(null);
  const ask = keep === true && p.tonight;
  return (
    <Sheet title="Take it off the site" onClose={p.onClose}>
      {!p.ended && (
        <>
          <p className="as-ask">Should past nights stay on dancers&rsquo; profiles?</p>
          <button type="button" className="as-move" aria-pressed={keep === true} onClick={() => setKeep(true)} data-testid="as-keep">
            <strong>Keep past nights</strong><span>Coming dates go. What already happened stays.</span>
          </button>
        </>
      )}
      <button type="button" className="as-move" aria-pressed={keep === false} onClick={() => setKeep(false)} data-testid="as-hide">
        <strong>Hide everything</strong><span>Past and coming nights are hidden. An admin can bring it back.</span>
      </button>
      {p.booked && <p className="as-note" data-testid="as-booked">{p.booked}</p>}
      {ask && <Ask answer={answer} onAnswer={setAnswer} />}
      <Alert error={p.error} />
      <button type="button" className="as-go" disabled={p.busy || keep === null || (ask && answer === null)} data-testid="as-off-go"
        onClick={() => (keep ? p.onKeepPast(ask ? answer : null) : p.onHide())}>Take it off</button>
    </Sheet>
  );
}

// ---- Pause -------------------------------------------------------------------------------

export interface PauseSheetProps extends EventStatusCommon { onConfirm: () => void }

export function PauseSheet(p: PauseSheetProps) {
  return (
    <Sheet title={EVS.pauseTitle(p.name)} onClose={p.onClose}>
      <p className="evs-p">{EVS.pauseBody}</p>
      <Alert error={p.error} />
      <button type="button" className="evs-main" data-testid="evs-confirm" disabled={p.busy} onClick={p.onConfirm}>{EVS.pauseGo}</button>
      <button type="button" className="evs-ghost" data-testid="evs-keep" onClick={p.onClose}>{EVS.pauseKeep}</button>
    </Sheet>
  );
}

// ---- Pause until a date (flag pauseUntil; the plain PauseSheet above stays for flag OFF) ---

export interface PauseUntilSheetProps extends EventStatusCommon {
  /**
   * The event's REAL coming nights, YYYY-MM-DD, from pauseNights(): not cancelled, not in series.removed_dates,
   * tomorrow onward (Europe/London). The quick picks land on these and the calendar enables ONLY these days
   * (to the last night or today+365, whichever is earlier). null = dates not loaded yet: the sheet shows the skeleton.
   */
  nights: readonly string[] | null;
  today: string;
  /** The refusal of the last try (raw, never shown), or null. */
  failure: { text: string; network: boolean } | null;
  /** back_on (YYYY-MM-DD) or null for Not sure yet. ONE call per tap. */
  onConfirm: (backOn: string | null) => void;
  /** Clears the last refusal (Back, Pick another day). */
  onClearFailure: () => void;
  onSeeDates?: () => void;
  /** W8b: a blocked row with no night (day tickets only) opens the series' tickets screen. Absent = the row is plain text. */
  onSeeTickets?: () => void;
  /** W10 Push back: the current back-on date; the quick picks count from it (1 week after it, ...). Absent = from today. */
  pickFrom?: string | null;
  /** Paused card > Change the date: same picker, words say Change, not Pause. */
  change?: boolean;
}

function PU({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <V2Sheet open title={title} onClose={onClose} closeWord={EVS.close} className="evs-sheet evs-pu">{children}</V2Sheet>;
}

export function PauseUntilSheet(p: PauseUntilSheetProps) {
  const T = PAUSE_UNTIL;
  const title = p.change ? T.changeTitle : T.title(p.name);
  const goWord = (d: string) => (p.change ? T.changeGo(d) : T.go(d));
  const noDateWord = p.change ? T.changeNoDate : T.goNoDateBtn;
  const [pick, setPick] = useState<string | null>(null);
  const [cal, setCal] = useState(false);
  /** "Not sure yet" is a CHOICE (no date); nothing saves until Pause. */
  const [noDate, setNoDate] = useState(false);
  /** The back_on of the last confirm (undefined = nothing sent yet): a refusal shows and resends THIS date. */
  const [sent, setSent] = useState<string | null | undefined>(undefined);
  const picks = pausePicks(p.nights ?? [], p.today, p.pickFrom);
  const fail = p.failure ? pauseFailure(p.failure) : null;
  /** "Pick a date" looks chosen only when a calendar day is the pick, never merely because the calendar is open. */
  const customPick = !!pick && !picks.some((o) => o.date === pick);
  const ready = !!pick || noDate;
  const hasNight = (p.nights ?? []).some((k) => inPauseWindow(k, p.today));
  const send = (d: string | null) => { if (p.busy) return; setSent(d); p.onConfirm(d); };
  const go = () => { if (ready) send(pick); };
  const goLabel = p.busy ? (p.change ? T.changeSaving : T.pausing) : pick ? goWord(dayMonth(pick)) : noDate ? noDateWord : T.pickPrompt;
  const back = () => { setSent(undefined); p.onClearFailure(); };
  const kept = sent === undefined ? pick : sent;
  const target = kept ? <div className="pu-target" data-testid="evs-kept"><b>{T.backOn(longDay(kept, p.today))}</b></div> : null;

  if (p.nights === null && !p.busy) {
    return (
      <PU onClose={p.onClose} title={title}>
        <div className="pu-card pu-skel-wide" data-testid="evs-skeleton" aria-hidden="true" />
        <div className="pu-grid" aria-hidden="true">{[0, 1, 2, 3].map((i) => <div key={i} className="pu-card pu-skel-tile" />)}</div>
        <p className="pu-sub pu-loading" role="status" data-testid="evs-loading">{T.loading}</p>
      </PU>
    );
  }

  if (fail?.kind === 'blocked') {
    const dayOnly = fail.nights.filter((n) => n.occurrenceId === null).length;
    const allDayOnly = dayOnly > 0 && dayOnly === fail.nights.length;
    const blockedHelp = dayOnly === 0 ? (p.change ? T.changeBlockedHelp : T.blockedHelp)
      : allDayOnly ? (p.change ? T.changeBlockedHelpDayOnly : T.blockedHelpDayOnly)
      : (p.change ? T.changeBlockedHelpMixed : T.blockedHelpMixed);
    return (
      <PU onClose={p.onClose} title={p.change ? T.changeBlockedTitle : T.blockedTitle}>
        <div className="pu-card pu-red">
          <b data-testid="evs-blocked-head">{T.blockedHead(fail.nights.length, kept ? longDay(kept, p.today).slice(4) : null)}</b>
          <ul className="pu-sub pu-dates" data-testid="evs-blocked-nights">{fail.nights.map((n, i) => (n.occurrenceId === null
            ? <li key={`d${i}`} data-testid="evs-blocked-day-only">{p.onSeeTickets
              ? <button type="button" data-testid="evs-blocked-tickets" onClick={p.onSeeTickets} style={{ display: 'block', width: '100%', minHeight: '44px', padding: 0, background: 'none', border: 0, color: 'inherit', font: 'inherit', textAlign: 'left', textDecoration: 'underline', cursor: 'pointer' }}>{longDay(n.date, p.today)} &middot; {T.dayTicketsOnly}</button>
              : <>{longDay(n.date, p.today)} &middot; {T.dayTicketsOnly}</>}</li>
            : <li key={`n${i}`}>{longDay(n.date, p.today)}</li>))}</ul>
        </div>
        <p className="pu-help">{blockedHelp}</p>
        {allDayOnly ? null : <button type="button" className="pu-go" data-testid="evs-see-dates" onClick={p.onSeeDates ?? p.onClose}>{T.goToDates}</button>}
        <button type="button" className="pu-btn" data-testid="evs-pick-another" onClick={back}>{T.pickAnother}</button>
      </PU>
    );
  }

  if (fail) {
    const offline = fail.kind === 'offline';
    return (
      <PU onClose={p.onClose} title={title}>
        {offline
          ? <div className="pu-toast" role="alert" data-testid="evs-error">{T.noSignal}</div>
          : <div className="pu-card pu-red" role="alert"><b>{p.change ? T.changeErrTitle : T.errTitle}</b><p className="pu-sub" data-testid="evs-error">{fail.line}</p></div>}
        {target}
        {(offline || fail.retry) && (
          <button type="button" className="pu-go" data-testid="evs-confirm" disabled={p.busy}
            onClick={() => send(kept)}>{p.busy ? (p.change ? T.changeSaving : T.pausing) : offline ? (kept ? goWord(dayMonth(kept)) : noDateWord) : T.tryAgain}</button>
        )}
        <button type="button" className="pu-btn" data-testid="evs-back" onClick={back}>{T.back}</button>
      </PU>
    );
  }

  return (
    <PU onClose={p.onClose} title={title}>
      <h3 className="pu-h2">{T.ask}</h3>
      <div className="pu-grid" role="group" aria-label={T.ask}>
        {picks.map((o) => (
          <button key={o.label} type="button" className="pu-tile" data-testid="evs-quick" aria-pressed={pick === o.date} disabled={p.busy}
            onClick={() => { setPick(o.date); setNoDate(false); setCal(false); }}><span>{o.label}</span><span className="pu-sub">{longDay(o.date, p.today)}</span></button>
        ))}
        <button type="button" className="pu-tile" data-testid="evs-cal" aria-pressed={customPick} disabled={p.busy} onClick={() => setCal(!cal)}><span>{T.pickDate}</span></button>
      </div>
      <button type="button" className="pu-btn pu-quiet" data-testid="evs-not-sure" aria-pressed={noDate} disabled={p.busy} onClick={() => { setPick(null); setNoDate(true); setCal(false); }}>{T.notSure}</button>
      {cal && (hasNight
        ? <PauseCalendar nights={p.nights ?? []} today={p.today} value={pick} busy={p.busy} onPick={(d) => { setPick(d); setNoDate(false); }} />
        : <div className="pu-card pu-note" data-testid="evs-no-nights">{T.noNights} Tap Not sure yet to pause with no date.</div>)}
      {pick && (
        <div className="pu-target" data-testid="evs-back-on-box">
          <b>{T.backOn(longDay(pick, p.today))}</b>
          <p className="pu-hidden-line">{T.hiddenLine}</p>
        </div>
      )}
      {noDate && !pick && <div className="pu-card pu-note" data-testid="evs-no-date-line">{T.noDateLine}</div>}
      {p.busy && <p className="pu-sub" role="status" data-testid="evs-loading">{T.loading}</p>}
      <button type="button" className="pu-go" data-testid="evs-confirm" disabled={p.busy || !ready} onClick={go}>{goLabel}</button>
      <button type="button" className="pu-btn" data-testid="evs-keep" onClick={p.onClose}>{T.back}</button>
      <p className="pu-sub">{p.change ? T.changeNote : T.backNote}</p>
    </PU>
  );
}

// ---- Cancel all --------------------------------------------------------------------------

export interface CancelAllSheetProps extends EventStatusCommon {
  weekday: string;
  sold: SoldState;
  onRetrySold: () => void;
  onSeeBuyers: () => void;
  onConfirm: () => void;
}

export function CancelAllSheet(p: CancelAllSheetProps) {
  const n = soldCount(p.sold);
  return (
    <Sheet title={EVS.cancelAllTitle(p.weekday)} onClose={p.onClose}>
      <p className="evs-p">{EVS.cancelAllBody}</p>
      {p.sold.kind === 'loading' && <p className="evs-p" role="status" data-testid="evs-sold-loading">{EVS.soldLoading}</p>}
      {p.sold.kind === 'failed' && (
        <>
          <p className="evs-p" role="status" data-testid="evs-sold-failed">{EVS.soldFailed}</p>
          <button type="button" className="evs-ghost" data-testid="evs-sold-retry" onClick={p.onRetrySold}>{EVS.tryAgain}</button>
        </>
      )}
      {n > 0 && (
        <>
          <p className="evs-p evs-red" data-testid="evs-sold">{EVS.sold(n)}</p>
          <button type="button" className="evs-ghost" data-testid="evs-buyers" onClick={p.onSeeBuyers}>{EVS.seeBuyers}</button>
        </>
      )}
      <Alert error={p.error} />
      <button type="button" className="evs-main evs-red-bg" style={{ marginTop: 12 }} data-testid="evs-confirm"
        disabled={p.busy || !soldReady(p.sold)} onClick={p.onConfirm}>{EVS.cancelAllGo}</button>
      <button type="button" className="evs-ghost" data-testid="evs-keep" onClick={p.onClose}>{EVS.back}</button>
    </Sheet>
  );
}

// ---- Remove ------------------------------------------------------------------------------

export interface RemoveSheetProps extends EventStatusCommon {
  /** removePlan(...).stays: dates that stay on the page, so the "moves to Finished" words. */
  stays: boolean;
  /** removePlan(...).tonight: tonight's question must be answered. */
  tonight: boolean;
  onConfirm: (answer: TonightAnswer | null) => void;
}

export function RemoveSheet(p: RemoveSheetProps) {
  const [answer, setAnswer] = useState<TonightAnswer | null>(null);
  const needs = p.tonight && answer === null;
  return (
    <Sheet title={EVS.removeTitle(p.name)} onClose={p.onClose}>
      <p className="evs-p">{p.stays ? REMOVE_STAYS_SUB : EVS.removeBody}</p>
      {p.tonight && <Ask answer={answer} onAnswer={setAnswer} />}
      <Alert error={p.error} />
      <button type="button" className="evs-main evs-red-bg" style={{ marginTop: 12 }} data-testid="evs-confirm"
        disabled={p.busy || needs} onClick={() => p.onConfirm(p.tonight ? answer : null)}>{EVS.removeGo}</button>
      <button type="button" className="evs-ghost" data-testid="evs-keep" onClick={p.onClose}>{EVS.removeKeep}</button>
    </Sheet>
  );
}

// ---- Remove blocked ----------------------------------------------------------------------

export interface RemoveBlockedSheetProps extends EventStatusCommon {
  /** The server's refusal message. */
  message: string;
  today: string;
  /** Tickets sold across the series, when known. */
  soldCount?: number | null;
  /** Every ticket price is 0: "Cancel those dates first." instead of "Refund the buyers first." */
  allFree?: boolean;
  onSeeBuyers: () => void;
}

export function RemoveBlockedSheet(p: RemoveBlockedSheetProps) {
  const refusal = refusalKind(p.message);
  const keep = (
    <button type="button" className="evs-ghost" style={{ marginTop: 10 }} data-testid="evs-keep" onClick={p.onClose}>{EVS.removeKeep}</button>
  );
  if (refusal.kind === 'tickets') {
    return (
      <Sheet title={EVS.removeTitle(p.name)} onClose={p.onClose}>
        <p className="evs-p evs-red evs-bold" data-testid="evs-blocked-sold">{blockedSoldLine(p.soldCount)}</p>
        <p className="evs-p">{blockedNextStep(!!p.allFree)}</p>
        <button type="button" className="evs-main" data-testid="evs-buyers" onClick={p.onSeeBuyers}>{EVS.seeBuyers}</button>
        {keep}
      </Sheet>
    );
  }
  return (
    <Sheet title={EVS.removeTitle(p.name)} onClose={p.onClose}>
      <p className="evs-p" data-testid="evs-blocked-other">{removeBlocked(p.message, p.today) ?? 'That did not work. Nothing has changed.'}</p>
      {keep}
    </Sheet>
  );
}
