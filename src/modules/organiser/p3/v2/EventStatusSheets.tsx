import { useState, type ReactNode } from 'react';
import { V2Sheet } from './V2Sheet';
import { PauseCalendar } from './PauseCalendar';
import { addDaysToKey } from '@/lib/londonDate';
import { REMOVE_STAYS_SUB, removeBlocked } from '../data/eventPage';
import {
  EVS, PAUSE_UNTIL, dayMonth, pauseFailure, pausePicks, shortDay, blockedNextStep, blockedSoldLine, endParts, comingTwoDates, refusalKind, soldCount, soldReady,
  type SoldState, type StatusDate, type TonightAnswer,
} from './eventStatusModel';
import { WEEKDAY_NAMES } from '../../shared/dateWords';
import './eventStatus.css';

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
  weekly: boolean;
  tonight: boolean;
  paused: boolean;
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
      <button type="button" className="evs-main" style={{ marginTop: parts.mainTop }} data-testid="evs-confirm"
        disabled={p.busy || parts.needsAnswer} onClick={() => p.onConfirm({ last, answer: parts.showAsk ? answer : null })}>{EVS.endGo}</button>
      {parts.showPause && <button type="button" className="evs-ghost pri" style={{ marginTop: 10 }} data-testid="evs-pause-instead" onClick={p.onPause}>{EVS.pauseInstead}</button>}
      {parts.showCancelAll && <button type="button" className="evs-quiet" data-testid="evs-cancelall-instead" onClick={p.onCancelAll}>{EVS.cancelAllInstead(p.weekday)}</button>}
      <button type="button" className="evs-quiet" data-testid="evs-remove-instead" onClick={p.onRemove}>{EVS.removeInstead}</button>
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
  /** Coming nights that run (not cancelled), YYYY-MM-DD. The only dates the picker offers. */
  nights: readonly string[];
  today: string;
  /** The refusal of the last try (raw, never shown), or null. */
  failure: { text: string; network: boolean } | null;
  /** back_on (YYYY-MM-DD) or null for Not sure yet. ONE call per tap. */
  onConfirm: (backOn: string | null) => void;
  /** Clears the last refusal (Back, Pick another day). */
  onClearFailure: () => void;
  onSeeDates?: () => void;
}

function PU({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <V2Sheet open title={title} onClose={onClose} closeWord={EVS.close} className="evs-sheet evs-pu">{children}</V2Sheet>;
}

export function PauseUntilSheet(p: PauseUntilSheetProps) {
  const T = PAUSE_UNTIL;
  const [pick, setPick] = useState<string | null>(null);
  const [cal, setCal] = useState(false);
  /** "Not sure yet" is a CHOICE (no date); nothing saves until Pause. */
  const [noDate, setNoDate] = useState(false);
  const picks = pausePicks(p.nights, p.today);
  const fail = p.failure ? pauseFailure(p.failure) : null;
  const ready = !!pick || noDate;
  const go = () => { if (!p.busy && ready) p.onConfirm(pick); };
  const goLabel = p.busy ? T.pausing : pick ? T.go(dayMonth(pick)) : noDate ? T.goNoDateBtn : T.pickPrompt;
  const back = () => { p.onClearFailure(); };
  const target = pick ? <div className="pu-target" data-testid="evs-kept"><b>{T.backOn(shortDay(pick))}</b></div> : null;

  if (fail?.kind === 'blocked') {
    return (
      <PU onClose={p.onClose} title={T.blockedTitle}>
        <div className="pu-card pu-red">
          <b data-testid="evs-blocked-head">{T.blockedHead(fail.nights.length, pick ? dayMonth(pick) : null)}</b>
          <ul className="pu-sub pu-dates" data-testid="evs-blocked-nights">{fail.nights.map((d) => <li key={d}>{shortDay(d)}</li>)}</ul>
        </div>
        <p className="pu-help">{T.blockedHelp}</p>
        <button type="button" className="pu-go" data-testid="evs-see-dates" onClick={p.onSeeDates ?? p.onClose}>{T.goToDates}</button>
        <button type="button" className="pu-btn" data-testid="evs-pick-another" onClick={back}>{T.pickAnother}</button>
      </PU>
    );
  }

  if (fail) {
    const offline = fail.kind === 'offline';
    return (
      <PU onClose={p.onClose} title={T.title(p.name)}>
        {offline
          ? <div className="pu-toast" role="alert" data-testid="evs-error">{T.noSignal}</div>
          : <div className="pu-card pu-red" role="alert"><b>{T.errTitle}</b><p className="pu-sub" data-testid="evs-error">{fail.line}</p></div>}
        {target}
        {(offline || fail.retry) && (
          <button type="button" className="pu-go" data-testid="evs-confirm" disabled={p.busy}
            onClick={() => { if (!p.busy) p.onConfirm(pick); }}>{p.busy ? T.pausing : offline ? (pick ? T.go(dayMonth(pick)) : T.goNoDateBtn) : T.tryAgain}</button>
        )}
        <button type="button" className="pu-btn" data-testid="evs-back" onClick={back}>{T.back}</button>
      </PU>
    );
  }

  if (cal) {
    return (
      <PU onClose={p.onClose} title={T.pickDate}>
        <PauseCalendar min={addDaysToKey(p.today, 1)} max={addDaysToKey(p.today, 365)} value={pick}
          onPick={(d) => { setPick(d); setNoDate(false); setCal(false); }} />
        <button type="button" className="pu-btn" data-testid="evs-back" onClick={() => setCal(false)}>{T.back}</button>
      </PU>
    );
  }

  return (
    <PU onClose={p.onClose} title={T.title(p.name)}>
      {p.busy ? (
        <div className="pu-skel-wrap" aria-hidden="true" data-testid="evs-skeleton">
          <div className="pu-skel pu-skel-wide" />
          <div className="pu-grid">{[0, 1, 2, 3].map((i) => <div key={i} className="pu-skel" />)}</div>
        </div>
      ) : (
        <>
          <h3 className="pu-h2">{T.ask}</h3>
          <div className="pu-grid" role="group" aria-label={T.ask}>
            {picks.map((o) => (
              <button key={o.label} type="button" className="pu-tile" data-testid="evs-quick" aria-pressed={pick === o.date}
                onClick={() => { setPick(o.date); setNoDate(false); }}><span>{o.label}</span><span className="pu-sub">{shortDay(o.date)}</span></button>
            ))}
            <button type="button" className="pu-tile" data-testid="evs-cal" onClick={() => setCal(true)}><span>{T.pickDate}</span></button>
          </div>
          <button type="button" className="pu-btn pu-quiet" data-testid="evs-not-sure" aria-pressed={noDate} onClick={() => { setPick(null); setNoDate(true); }}>{T.notSure}</button>
          {pick && (
            <div className="pu-target" data-testid="evs-back-on-box">
              <b>{T.backOn(shortDay(pick))}</b>
              <p className="pu-sub">{T.hiddenLine}</p>
            </div>
          )}
          {noDate && !pick && <p className="pu-sub" data-testid="evs-no-date-line">{T.noDateLine}</p>}
        </>
      )}
      {p.busy && <p className="pu-sub" role="status" data-testid="evs-loading">{T.loading}</p>}
      <button type="button" className="pu-go" data-testid="evs-confirm" disabled={p.busy || !ready} onClick={go}>{goLabel}</button>
      <button type="button" className="pu-btn" data-testid="evs-keep" onClick={p.onClose}>{T.back}</button>
      <p className="pu-sub">{T.backNote}</p>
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
