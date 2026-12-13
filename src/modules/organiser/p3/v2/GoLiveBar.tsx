import { useState } from 'react';
import { useInRouterContext, useNavigate } from 'react-router-dom';
import type { EventWorkspace } from '../../events/eventModel';
import { useSendOnce } from '../../shared/runCommands';
import { eventBlockers, goLiveLabel } from '../../shared/goLiveKeys';
import { goLiveFixHref, useGoLiveCheck } from '../../shared/goLiveCheck';
import { londonTodayKey } from '@/lib/londonDate';
import { eventPageOf } from '../data/eventPage';
import type { SendOnce } from '../screens/CancelEventSheet';
import { StatusSheet, type Send } from '../screens/StatusSheet';
import { useToast } from '../screens/Toast';
import { goLiveFixOn, v2FixFor, type V2FixTarget } from './goLiveFixV2';
import { HowToPaySheet } from './HowToPaySheet';
import { flags } from '@/lib/featureFlags';
import { P3_PATHS } from '../shell/paths';
import { FD, FirstDateSheet, shortDate } from './FirstDateSheet';
import { V2Sheet } from './V2Sheet';
import { commandErrorMessage } from '../../shared/selfServeErrors';
import { restartFromCommand } from '../../shared/seriesCommands';
import './firstDate.css';
export const WAYS_IN_REASON = 'Pick a way in: online ticket, door, link or free.';

export const DRAFT_PILL = 'Draft';
export const DRAFT_NOTE = 'Not live yet. Dancers can\u2019t see this event.';
export const COVER_REASON = 'Add a cover photo in Name and details.';
/** Server refusals of series.restart_from (the code is in the message text) in plain words. */
function restartErrorMessage(e: unknown): string {
  const m = e && typeof e === 'object' ? String((e as { message?: unknown }).message ?? '') : '';
  if (m.includes('date_in_past')) return FD.inPast;
  if (m.includes('date_too_far')) return FD.tooFar;
  if (m.includes('date_not_on_rule')) return FD.notOnRule;
  if (m.includes('series_has_sales')) return FD.hasSales;
  if (m.includes('series_was_live') || m.includes('series_not_draft')) return FD.wasLive;
  return commandErrorMessage(e);
}
export const PUT_LIVE = 'Put it live';
/** Search param a non-Every screen sets so the Every tab opens the matching sheet on arrival. */
export const goLiveFixParam = 'fix';

/** Only a draft gets the new behaviour; every other state renders as it always did. */
export const isDraftEvent = (ws: EventWorkspace): boolean => ws.series.lifecycle_status === 'draft';

/** The first thing still missing, in the server's order, in words that say where to fix it. */
export function firstGoLiveReason(items: readonly { code: string; section: string }[]): string | null {
  const first = eventBlockers(items)[0];
  if (!first) return null;
  return first.code === 'cover' || first.code === 'no_flyer' ? COVER_REASON : goLiveLabel(first.code);
}

export function DraftNote() {
  return <p role="note" data-testid="draft-note" style={{ margin: '8px 0', padding: '10px 12px', background: '#FFF1E8', border: '1px solid #F5D5C3', borderRadius: 8, color: '#9A3412', fontSize: 14 }}>{DRAFT_NOTE}</p>;
}

/** The reason line as a button: opens the fix for the first blocker. Inside a Router only (it may navigate). */
function FixLine({ reason, section, code, target, seriesId, onFix, onPay }: { reason: string; section: string; code: string; target: V2FixTarget; seriesId: string; onFix?: (t: V2FixTarget) => boolean | void; onPay: () => void }) {
  const navigate = useNavigate();
  const tap = () => {
    if (target === 'pay' && flags.waysInV2) { navigate(`${P3_PATHS.event(seriesId)}/tickets`); return; }
    if (target === 'pay') { onPay(); return; }
    if (onFix && onFix(target) !== false) return;
    const to = goLiveFixHref(section, seriesId, code);
    if (to) navigate(to);
  };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, margin: '6px 0 0' }}>
      <p data-testid="golive-reason" style={{ margin: 0, fontSize: 13, color: '#464646' }}>
        <button type="button" data-testid="golive-fix" onClick={tap} className="v2-fixline" style={{ minHeight: 44, padding: 0, background: 'none', border: 0, textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit' }}>{reason}</button>
      </p>
      <span aria-hidden="true" style={{ fontSize: 13, color: '#464646' }}>{'\u203A'}</span>
    </div>
  );
}

/** Sticky "Put it live" on a draft: greyed with the first reason until series_go_live_check_v1 says ready; opens the old screen's StatusSheet. */
export function GoLiveBar({ ws, onFix }: { ws: EventWorkspace; onFix?: (target: V2FixTarget) => boolean | void }) {
  const id = ws.series.id;
  const check = useGoLiveCheck(id, isDraftEvent(ws));
  const toast = useToast(id, ws.series.version);
  const once = useSendOnce(id);
  const [open, setOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const inRouter = useInRouterContext();
  const [gaps, setGaps] = useState(false);
  const [fixing, setFixing] = useState(false);
  const [changed, setChanged] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  if (!isDraftEvent(ws)) return live && flags.organiserMatchEventPage ? <div className="fd-done" role="status" data-testid="live-note">{FD.live}</div> : null;
  const today = londonTodayKey();
  const send: Send = (commands, version) => toast.run(commands, version);
  const sendOnce: SendOnce = (command, key) => once(command, ws.series.version, key);
  const ready = check.data?.ready === true;
  const firstCode = check.data && !ready ? eventBlockers(check.data.eventMissing)[0]?.code : undefined;
  const reason = ready ? null
    : check.isError ? 'Could not check what is left. Try again.'
    : check.data ? (flags.waysInV2 && firstCode === 'no_payment' ? WAYS_IN_REASON : firstGoLiveReason(check.data.eventMissing) ?? 'Finish your profile before it can go live.')
    : 'Checking what is left\u2026';
  const first = check.data && !ready ? eventBlockers(check.data.eventMissing)[0] : undefined;
  const target = first ? v2FixFor(first.code) : null;
  const fixable = goLiveFixOn() && !!first && !!target && inRouter;
  const firstPast = flags.organiserMatchEventPage && !!check.data && check.data.eventMissing.some((i) => i.code === 'first_date_past');
  const dates = ws.dates ?? [];
  const pastScheduled = dates.filter((d) => d.lifecycle_status === 'scheduled' && d.occurrence_date < today).sort((x, y) => x.occurrence_date.localeCompare(y.occurrence_date));
  const firstDate = pastScheduled[0];
  const moveFirst = async (to: string): Promise<string | null> => {
    try {
      await toast.run([restartFromCommand(to)], ws.series.version);
      setChanged(FD.changed(shortDate(to)));
      void check.refetch?.();
      return null;
    } catch (e) { return restartErrorMessage(e); }
  };
  if (firstPast) {
    const gapItems = eventBlockers(check.data!.eventMissing);
    return (
      <>
        <div className="fd-red" data-testid="firstpast-note"><b>{FD.past}</b><span>{FD.pastWhy}</span></div>
        <div data-testid="golive-bar" style={{ position: 'sticky', bottom: 'calc(var(--tabbar-h, 64px) + env(safe-area-inset-bottom, 0px))', zIndex: 5, background: '#FFFFFF', borderTop: '1px solid #E8E2DC', padding: '10px 16px 14px' }}>
          <button type="button" className="fd-golive" data-testid="golive-btn" onClick={() => setGaps(true)}>{PUT_LIVE}</button>
        </div>
        {toast.node}
        {gaps && (
          <V2Sheet open title={FD.gapsTitle} onClose={() => setGaps(false)} className="fd-sheet fd-nox">
            <p className="fd-why" style={{ marginTop: 0 }}>{gapItems.length === 1 ? FD.gapsOne : FD.gapsMany(gapItems.length)}</p>
            {gapItems.map((g) => {
              const isFirst = g.code === 'first_date_past';
              const t = v2FixFor(g.code);
              const why = isFirst ? (firstDate ? null : FD.noDate) : (t && onFix ? null : FD.notHere);
              return (
                <button key={g.code} type="button" className="fd-rowb" data-testid="gap-row" disabled={isFirst ? !firstDate : !(t && onFix)}
                  onClick={() => { if (isFirst) { setGaps(false); setFixing(true); } else if (t && onFix) { setGaps(false); onFix(t); } }}>
                  <span>{goLiveLabel(g.code)}{why && <small className="fd-small" data-testid="gap-why">{why}</small>}</span><span aria-hidden="true">{'\u203A'}</span>
                </button>
              );
            })}
            <button type="button" className="fd-ghost" data-testid="gap-back" onClick={() => setGaps(false)}>{FD.back}</button>
          </V2Sheet>
        )}
        {fixing && firstDate && <FirstDateSheet date={firstDate.occurrence_date} today={today} onSave={moveFirst} onClose={() => setFixing(false)} />}
      </>
    );
  }
  return (
    <>
      {changed && flags.organiserMatchEventPage && <div className="fd-done" role="status" data-testid="firstdate-changed">{changed}</div>}
      <div data-testid="golive-bar" style={{ position: 'sticky', bottom: 'calc(var(--tabbar-h, 64px) + env(safe-area-inset-bottom, 0px))', zIndex: 5, background: '#FFFFFF', borderTop: '1px solid #E9E9E9', padding: '8px 12px' }}>
        <button type="button" className={ready && changed && flags.organiserMatchEventPage ? 'fd-golive' : 'v2-btn'} data-testid="golive-btn" disabled={!ready} onClick={() => setOpen(true)} style={ready ? undefined : { background: '#E5E5E5', color: '#696969' }}>{PUT_LIVE}</button>
        {reason && (fixable
          ? <FixLine reason={reason} section={first!.section} code={first!.code} target={target!} seriesId={id} onFix={onFix} onPay={() => setPaying(true)} />
          : <p data-testid="golive-reason" style={{ margin: '6px 0 0', fontSize: 13, color: '#464646' }}>{reason}</p>)}
      </div>
      {toast.node}
      {paying && <HowToPaySheet ws={ws} send={send} onClose={() => setPaying(false)} />}
      {open && (
        <StatusSheet ws={ws} today={today} status={eventPageOf(ws, today).status} send={send} sendOnce={sendOnce} onClose={() => setOpen(false)}
          onDone={(d) => { setOpen(false); setLive(true); toast.show(d); }} />
      )}
    </>
  );
}
