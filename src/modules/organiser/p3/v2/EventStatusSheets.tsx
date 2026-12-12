import { useState, type ReactNode } from 'react';
import { V2Sheet } from './V2Sheet';
import { REMOVE_STAYS_SUB, removeBlocked } from '../data/eventPage';
import {
  EVS, blockedNextStep, blockedSoldLine, endParts, nextTwoDates, refusalKind, soldCount, soldReady,
  type SoldState, type StatusDate, type TonightAnswer,
} from './eventStatusModel';
import './eventStatus.css';

/** Props every status sheet shares. A sheet never closes itself on confirm: the parent does, after a saved change. */
export interface EventStatusCommon {
  /** The series name. */
  name: string;
  error?: string | null;
  busy?: boolean;
  onClose: () => void;
}

/** The day before a YYYY-MM-DD key. */
function dayBefore(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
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
  onConfirm: (pick: { last: string | null; answer: TonightAnswer | null }) => void;
  onPause: () => void;
  onCancelAll: () => void;
  onRemove: () => void;
}

export function EndSheet(p: EndSheetProps) {
  const [last, setLast] = useState<string | null>(null);
  const [answer, setAnswer] = useState<TonightAnswer | null>(null);
  const parts = endParts({ weekly: p.weekly, tonight: p.tonight, paused: p.paused, last, answer });
  // The frames offer tonight as a last night (Fri 11 Dec, Fri 18 Dec on Fri 11 Dec): coming = today onward, so look after the day before.
  const next = nextTwoDates(p.dates, dayBefore(p.today));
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
      <button type="button" className="evs-ghost" style={{ marginTop: 10 }} data-testid="evs-keep" onClick={p.onClose}>{EVS.pauseKeep}</button>
    </Sheet>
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
      <button type="button" className="evs-ghost" style={{ marginTop: 10 }} data-testid="evs-keep" onClick={p.onClose}>{EVS.back}</button>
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
      <button type="button" className="evs-ghost" style={{ marginTop: 10 }} data-testid="evs-keep" onClick={p.onClose}>{EVS.removeKeep}</button>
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
