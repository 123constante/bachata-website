import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { fullDate } from '@/modules/organiser/shared/dateWords';
import { SAVE_TIMEOUT_MS, withTimeout } from '../../shared/venueAdd';
import { flags } from '@/lib/featureFlags';
import { useCancelReasons } from '../screens/CancelEventSheet';
import { V2 } from './copy';
import { V2Sheet } from './V2Sheet';
import { CancelOnlyNote, RemoveExtraLink, useRemoveExtra } from './RemoveExtra';
import './cancelSheets.css';

export interface CancelResult { ok: boolean; error: string | null }

/** The label sent for "Venue not available": the reasons-list label matching it (any case), else the first label. */
export function venueReasonLabel(labels: readonly string[]): { label: string | null; exact: boolean } {
  const hit = labels.find((l) => l.trim().toLowerCase() === V2.reasonVenue.toLowerCase());
  return hit ? { label: hit, exact: true } : { label: labels[0] ?? null, exact: false };
}

/** The label sent for "No reason": the loaded cancellation_reasons row with key no_reason, else null (the button stays disabled). Never hard-coded. */
export function noReasonLabel(rows: readonly { key: string; label: string }[]): string | null {
  return rows.find((r) => r.key === 'no_reason')?.label ?? null;
}

/** SH-CANCELN-03: only when tickets are sold on this night. */
export function SoldWarning({ soldCount }: { soldCount: number }) {
  if (!soldCount || soldCount < 1) return null;
  return <p className="warn" data-testid="cancel-sold">{V2.soldWarn(soldCount)}</p>;
}

/**
 * A course gets an extra class at the end when one is cancelled: the server's dry run names the date.
 * Not a course, or no date: nothing. While it loads, Cancel waits. A failed check (no signal too) says so and blocks nothing.
 */
function useExtraClassLine(id: string | undefined): { line: string | null; checking: boolean } {
  const { data, isError, isPending, fetchStatus } = useQuery({
    queryKey: ['course-cancel-preview', id],
    enabled: !!id,
    staleTime: 0,
    gcTime: 0, // each opening of the sheet checks again
    retry: false,
    networkMode: 'always', // no signal fails at once instead of waiting in silence
    queryFn: async () => {
      // A time limit: a request that never answers would keep Cancel waiting for ever.
      const { data: preview, error } = await withTimeout(supabase.rpc('course_cancel_preview_v1', { p_occurrence_id: id as string }), SAVE_TIMEOUT_MS);
      if (error) throw error;
      return preview as { is_course?: boolean; extra_date?: string | null } | null;
    },
  });
  const failed = 'We could not check whether an extra class will be added.';
  if (!id) return { line: null, checking: false };
  if (isError || fetchStatus === 'paused') return { line: failed, checking: false };
  if (isPending) return { line: 'Checking the extra class\u2026', checking: true };
  if (!data?.is_course || !data.extra_date) return { line: null, checking: false };
  return { line: `An extra class will be added on ${fullDate(data.extra_date).replace(/ \d{4}$/, '')}.`, checking: false };
}

/** Words for the new cancel sheets (flag organiserMatchEventPage). Kept here, not in v2/copy.ts. */
const CN = {
  close: 'Close',
  askTitle: (d: string) => `Cancel ${d}?`,
  askBody: 'Dancers will see this date is cancelled.',
  sold: (n: number) => (n === 1 ? '1 ticket sold.' : `${n} tickets sold.`),
  seeBuyers: 'See buyers',
  yes: 'Yes, cancel it',
  waiting: 'Checking the reasons list\u2026',
  noReasonRow: 'The \u201CNo reason\u201D choice is not available right now, so this date cannot be cancelled yet. Try again in a moment.',
  why: 'Why is it off?',
  whySub: 'Dancers see your reason.',
  whyFailed: 'We could not load the reasons. Try again.',
  whyEmpty: 'There are no reasons to pick from yet. Try again in a moment.',
  tryAgain: 'Try again',
  oneTitle: (d: string) => `Cancel the event on ${d}?`,
  oneSees: 'Dancers will see:',
  oneCancelled: 'Cancelled',
  oneYes: 'Yes, cancel the event',
  back: 'Back',
  isCancelled: 'This date is cancelled.',
  dancersSee: (r: string) => `Dancers see: ${r}`,
  putBack: (d: string) => `Put ${d} back on`,
  backOn: 'Back on.',
  failed: 'That did not work. Nothing has changed.',
} as const;

/** "Cancel Fri 11 Dec" (the page's word) -> "Fri 11 Dec"; a long date is shortened the same way. */
export function shortDate(cancelLabel: string | undefined, dateLong: string): string {
  if (cancelLabel) return cancelLabel.replace(/^Cancel /, '');
  const w = dateLong.split(' ');
  return w.length >= 3 ? `${w[0].slice(0, 3)} ${w[1]} ${w[2].slice(0, 3)}` : dateLong;
}

function NewSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <V2Sheet open title={title} onClose={onClose} closeWord={CN.close} className="cn1">{children}</V2Sheet>;
}

function SoldBlock({ soldCount, busy, onSeeBuyers }: { soldCount: number; busy?: boolean; onSeeBuyers?: () => void }) {
  if (!soldCount || soldCount < 1) return null;
  return (
    <>
      <p className="cn1-sold" data-testid="cancel-sold">{CN.sold(soldCount)}</p>
      {onSeeBuyers && <button type="button" className="cn1-ghost" data-testid="cancel-buyers" disabled={busy} onClick={onSeeBuyers}>{CN.seeBuyers}</button>}
    </>
  );
}

/** Runs one cancel send: disabled while it runs, the error kept where the person sees it. */
function useSend(onCancel: (reason: string) => Promise<CancelResult>) {
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const send = async (reason: string) => {
    if (sending) return;
    setError(null); setSending(true);
    try { const r = await onCancel(reason); if (!r.ok) setError(r.error ?? CN.failed); }
    catch (e) { setError(e instanceof Error && e.message ? e.message : CN.failed); }
    finally { setSending(false); }
  };
  return { error, sending, send, clear: () => setError(null) };
}

/** One weekly date, new look: no reason choice, saves "No reason". Disabled with a line when that row is not loaded. */
function CancelDateSheetNew({ courseDateId, dateShort, soldCount, busy, onKeep, onCancel, onSeeBuyers }: {
  courseDateId?: string; dateShort: string; soldCount: number; busy?: boolean; onKeep: () => void; onSeeBuyers?: () => void;
  onCancel: (reason: string) => Promise<CancelResult>;
}) {
  const reasons = useCancelReasons();
  const extraClass = useExtraClassLine(courseDateId);
  const { error, sending, send } = useSend(onCancel);
  const reason = noReasonLabel(reasons.data ?? []);
  const off = !!busy || sending;
  const why = reasons.isPending ? CN.waiting : reason === null ? CN.noReasonRow : null;
  return (
    <NewSheet title={CN.askTitle(dateShort)} onClose={() => { if (!off) onKeep(); }}>
      <p className="cn1-p">{CN.askBody}</p>
      {extraClass.line && <p className="cn1-why" role="status" data-testid="cancel-extra">{extraClass.line}</p>}
      <SoldBlock soldCount={soldCount} busy={off} onSeeBuyers={onSeeBuyers} />
      {why && <p className="cn1-why" role="status" data-testid="cancel-why-disabled">{why}</p>}
      {error && <p className="cn1-err" role="alert" data-testid="cancel-error">{error}</p>}
      <button type="button" className="cn1-main" data-testid="cancel-go" disabled={off || reason === null || extraClass.checking} onClick={() => reason !== null && void send(reason)}>{CN.yes}</button>
    </NewSheet>
  );
}

/**
 * One-off event, new look: "Why is it off?" (the cancellation_reasons list), then a confirm step with Back.
 * The one-off body mounts it through NightCancelArea's `oneOff` prop.
 */
export function OneOffCancelSheet({ night, dateLong, soldCount, busy, onKeep, onCancel, onSeeBuyers }: {
  /** Nights of a repeating event ("When is it?"): its own words, the booked line and Keep it. Absent: a one-off, as before. */
  night?: { title: string; body: string; yes: string; booked: boolean; soldNote?: string };
  dateLong: string; soldCount: number; busy?: boolean; onKeep: () => void; onSeeBuyers?: () => void;
  onCancel: (reason: string) => Promise<CancelResult>;
}) {
  const reasons = useCancelReasons();
  const [pick, setPick] = useState<{ key: string; label: string } | null>(null);
  const { error, sending, send, clear } = useSend(onCancel);
  const off = !!busy || sending;
  if (pick === null) {
    const rows = reasons.data ?? [];
    return (
      <NewSheet title={night?.title ?? CN.why} onClose={onKeep}>
        {night && (
          <>
            <p className="cn1-p">{night.body}</p>
            <SoldBlock soldCount={soldCount} onSeeBuyers={onSeeBuyers} />
            {night.booked && soldCount < 1 && <p className="cn1-sold" data-testid="cancel-booked">People have booked this night.</p>}
            <p className="cn1-p"><b>{CN.why}</b></p>
          </>
        )}
        <p className="cn1-why">{CN.whySub}</p>
        {reasons.isPending && <p className="cn1-why" role="status">{CN.waiting}</p>}
        {reasons.isError && (
          <>
            <p className="cn1-err" role="alert">{CN.whyFailed}</p>
            <button type="button" className="cn1-ghost" onClick={() => void reasons.refetch()}>{CN.tryAgain}</button>
          </>
        )}
        {reasons.data && rows.length === 0 && (
          <>
            <p className="cn1-why" role="status">{CN.whyEmpty}</p>
            <button type="button" className="cn1-ghost" onClick={() => void reasons.refetch()}>{CN.tryAgain}</button>
          </>
        )}
        {rows.map((r) => (
          <button key={r.key} type="button" className="cn1-row" data-testid="cancel-reason" onClick={() => { clear(); setPick({ key: r.key, label: r.label }); }}>
            <b>{r.label}</b><i aria-hidden="true">&rsaquo;</i>
          </button>
        ))}
        {night && <button type="button" className="cn1-ghost" data-testid="cancel-keep" onClick={onKeep}>Keep it</button>}
      </NewSheet>
    );
  }
  return (
    <NewSheet title={night?.title ?? CN.oneTitle(dateLong)} onClose={() => { if (!off) onKeep(); }}>
      <p className="cn1-p">{CN.oneSees}</p>
      <div className="cn1-note"><b>{CN.oneCancelled}</b>{pick.key !== 'no_reason' && pick.label.trim() ? <span data-testid="cancel-picked">{pick.label}</span> : null}</div>
      <SoldBlock soldCount={soldCount} busy={off} onSeeBuyers={onSeeBuyers} />
      {night?.soldNote && soldCount > 0 && <p className="cn1-p" data-testid="cancel-sold-note">{night.soldNote}</p>}
      {error && <p className="cn1-err" role="alert" data-testid="cancel-error">{error}</p>}
      <button type="button" className="cn1-main gap" data-testid="cancel-go" disabled={off} onClick={() => void send(pick.label)}>{night ? (error ? CN.tryAgain : night.yes) : CN.oneYes}</button>
      <button type="button" className="cn1-ghost" data-testid="cancel-back" disabled={off} onClick={() => { clear(); setPick(null); }}>{CN.back}</button>
    </NewSheet>
  );
}

function CancelNightSheet({ courseDateId, open, dateLong, soldCount, busy, onKeep, onCancel }: {
  courseDateId?: string; open: boolean; dateLong: string; soldCount: number; busy?: boolean; onKeep: () => void;
  onCancel: (reason: string) => Promise<CancelResult>;
}) {
  const reasons = useCancelReasons();
  const [pick, setPick] = useState<'venue' | 'none'>('venue');
  const [error, setError] = useState<string | null>(null);
  const extraClass = useExtraClassLine(courseDateId);
  const venue = venueReasonLabel((reasons.data ?? []).map((r) => r.label));
  const reason = pick === 'none' ? noReasonLabel(reasons.data ?? []) : venue.label;
  const go = async () => {
    if (reason === null) return;
    setError(null);
    const r = await onCancel(reason);
    if (!r.ok) setError(r.error);
  };
  return (
    <V2Sheet open={open} title={V2.cancelTitle(dateLong)} onClose={() => { if (!busy) onKeep(); }}>
      <p className="txt">{V2.cancelSheetText}</p>
      <SoldWarning soldCount={soldCount} />
      {extraClass.line && <p className="hint" role="status" data-testid="cancel-extra">{extraClass.line}</p>}
      <div role="radiogroup" aria-label="Reason">
        <label className="radio"><input type="radio" name="reason" value="venue" checked={pick === 'venue'} disabled={busy} onChange={() => setPick('venue')} /> {V2.reasonVenue}</label>
        <label className="radio"><input type="radio" name="reason" value="" checked={pick === 'none'} disabled={busy} onChange={() => setPick('none')} /> {V2.reasonNone}</label>
      </div>
      <p className="hint">{V2.cancelNow}</p>
      {error && <p className="hint" role="alert" data-testid="cancel-error" style={{ color: '#B42318' }}>{error}</p>}
      <button type="button" className="btn dan solid" data-testid="cancel-go" disabled={busy || reason === null || extraClass.checking} onClick={() => void go()}>{V2.cancelNight}</button>
      <button type="button" className="btn sec" data-testid="cancel-keep" disabled={busy} onClick={onKeep}>{V2.keepNight}</button>
    </V2Sheet>
  );
}

export function BringBackSheet({ open, dateLong, busy, onKeep, onBack }: {
  open: boolean; dateLong: string; busy?: boolean; onKeep: () => void; onBack: () => Promise<CancelResult>;
}) {
  const [error, setError] = useState<string | null>(null);
  const go = async () => { setError(null); const r = await onBack(); if (!r.ok) setError(r.error); };
  return (
    <V2Sheet open={open} title={V2.bringTitle(dateLong)} onClose={() => { if (!busy) onKeep(); }}>
      <p className="txt">{V2.bringText}</p>
      {error && <p className="hint" role="alert" data-testid="bring-error" style={{ color: '#B42318' }}>{error}</p>}
      <button type="button" className="btn pri" data-testid="bring-go" disabled={busy} onClick={() => void go()}>{V2.bringGo}</button>
      <button type="button" className="btn sec" data-testid="bring-keep" disabled={busy} onClick={onKeep}>{V2.bringKeep}</button>
    </V2Sheet>
  );
}

/** "Back on." under the date row (frame ev-c-back-on). NightBody draws it, so it survives the reload after a put back. */
export function BackOnNote() {
  return <div className="cn1-back-on" role="status" data-testid="bring-done">{CN.backOn}</div>;
}

/** Reads the reasons list only where the line can show, so other night pages never mount the query. */
function CancelledReason({ reason }: { reason?: string | null }) {
  const reasons = useCancelReasons();
  const realReason = !!reason && !!reasons.data && reason !== noReasonLabel(reasons.data);
  return realReason ? <p className="cn1-why">{CN.dancersSee(reason)}</p> : null;
}

/** The button and line at the bottom of the facts (N-27..N-30). The whole event cancelled: a line only, never a button. */
export function NightCancelArea({ courseDateId, onPutBack, onSeeBuyers, oneOff, cancelLabel, eventCancelled, eventReason, nightCancelled, nightReason, dateLong, soldCount = 0, busy, noButtons, onCancelNight, onBringBack }: {
  /** A course's date: the cancel sheet then names the extra class the server will add. */
  courseDateId?: string;
  /** Night page (flag organiserMatchEventPage): a full-width text button with this word instead of the red button. */
  cancelLabel?: string;
  /** New look only: called once a put back has saved (the page then shows "Back on."). */
  onPutBack?: () => void;
  /** New look only: opens the buyers list. Absent: "See buyers" is left out. */
  onSeeBuyers?: () => void;
  /** New look only: a one-off event asks "Why is it off?" first. */
  oneOff?: boolean;
  eventCancelled: boolean; eventReason?: string | null; nightCancelled: boolean; nightReason?: string | null;
  dateLong: string; soldCount?: number; busy?: boolean;
  /** Lines only, no Cancel or Bring back button (the server refuses both on an ended series). */
  noButtons?: boolean;
  onCancelNight: (reason: string) => Promise<CancelResult>; onBringBack: () => Promise<CancelResult>;
}) {
  const [sheet, setSheet] = useState<'cancel' | 'bring' | null>(null);
  const [putBackError, setPutBackError] = useState<string | null>(null);
  const [putting, setPutting] = useState(false);
  const wide = flags.organiserMatchEventPage;
  const extra = useRemoveExtra();
  if (eventCancelled) return <div className="why" data-testid="cancel-area-event">{V2.eventCancelledLine(eventReason)}</div>;
  const close = () => setSheet(null);
  const short = shortDate(cancelLabel, dateLong);
  const putBack = async () => {
    if (putting || busy) return;
    setPutBackError(null); setPutting(true);
    try {
      const r = await onBringBack();
      if (r.ok) onPutBack?.(); else setPutBackError(r.error ?? CN.failed);
    } catch (e) { setPutBackError(e instanceof Error && e.message ? e.message : CN.failed); }
    finally { setPutting(false); }
  };
  if (wide && !noButtons && nightCancelled) {
    return (
      <div className="cn1-area" data-testid="cancel-area">
        <p className="cn1-p"><b>{CN.isCancelled}</b></p>
        <CancelledReason reason={nightReason} />
        {putBackError && <p className="cn1-err" role="alert" data-testid="bring-error">{putBackError}</p>}
        <button type="button" className="cn1-ghost" data-testid="bring-open" disabled={putting || !!busy} onClick={() => void putBack()}>{CN.putBack(short)}</button>
        {extra?.removable && <RemoveExtraLink dateLong={dateLong} />}
      </div>
    );
  }
  if (noButtons) return nightCancelled ? <div className="why" data-testid="cancel-area">{V2.nightCancelledLine(nightReason)}</div> : null;
  return (
    <div data-testid="cancel-area">
      {nightCancelled ? (
        <>
          <button type="button" className="btn sec" data-testid="bring-open" onClick={() => setSheet('bring')}>{V2.bringBackNight}</button>
          <div className="why">{V2.nightCancelledLine(nightReason)}</div>
          {extra?.removable && <RemoveExtraLink dateLong={dateLong} />}
        </>
      ) : extra?.removable ? <RemoveExtraLink dateLong={dateLong} /> : (
        <>
          <CancelOnlyNote />
          {cancelLabel
            ? <button type="button" className="nb-cancel" data-testid="cancel-open" onClick={() => setSheet('cancel')}>{cancelLabel}</button>
            : <><button type="button" className="btn dan fcan" data-testid="cancel-open" onClick={() => setSheet('cancel')}>{V2.cancelNight}</button>
              <div className="why">{V2.dancersSeeCancelled}</div></>}
        </>
      )}
      {wide && sheet === 'cancel' && (oneOff
        ? <OneOffCancelSheet dateLong={dateLong} soldCount={soldCount} busy={busy} onKeep={close} onSeeBuyers={onSeeBuyers}
            onCancel={async (r) => { const x = await onCancelNight(r); if (x.ok) close(); return x; }} />
        : <CancelDateSheetNew courseDateId={courseDateId} dateShort={short} soldCount={soldCount} busy={busy} onKeep={close} onSeeBuyers={onSeeBuyers}
            onCancel={async (r) => { const x = await onCancelNight(r); if (x.ok) close(); return x; }} />)}
      {!wide && sheet === 'cancel' && <CancelNightSheet courseDateId={courseDateId} open dateLong={dateLong} soldCount={soldCount} busy={busy} onKeep={close}
        onCancel={async (r) => { const x = await onCancelNight(r); if (x.ok) close(); return x; }} />}
      {!wide && <BringBackSheet open={sheet === 'bring'} dateLong={dateLong} busy={busy} onKeep={close}
        onBack={async () => { const x = await onBringBack(); if (x.ok) close(); return x; }} />}
    </div>
  );
}
