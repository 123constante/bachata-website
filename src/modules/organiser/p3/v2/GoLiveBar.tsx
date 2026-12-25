import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { EventWorkspace } from '../../events/eventModel';
import { eventBlockers, goLiveLabel, showsProfileRow } from '../../shared/goLiveKeys';
import { goLiveFixHref, useGoLiveCheck } from '../../shared/goLiveCheck';
import { useV2Save } from './SaveBar';
import type { WriteStep } from './editorModel';
import { useGatedCopy } from '../onboarding/gate';
import { v2FixFor, type V2FixTarget } from './goLiveFixV2';
import { londonTodayKey } from '@/lib/londonDate';
import { fullDate } from '../../shared/dateWords';
import { lifecycleCommand, restartFromCommand } from '../../shared/seriesCommands';
import { jumpToPlace, useLeft } from './leftMarks';
import { putLiveLabel, type PlaceKey } from './whatsLeft';
import { flags } from '@/lib/featureFlags';
import { FD } from './FirstDateSheet';
import { commandErrorMessage, isOnboardingRefusal } from '../../shared/selfServeErrors';
import './firstDate.css';

export const DRAFT_PILL = 'Draft';
export const DRAFT_NOTE = 'Not live yet. Dancers can\u2019t see this event.';
export const COVER_REASON = 'Add a cover photo in Name and details.';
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

/** Refusals of series.restart_from (the code is in the message text) in plain words; null for any other error. */
const RESTART_REFUSALS: readonly [string, string][] = [
  ['date_in_past', FD.inPast], ['date_too_far', FD.tooFar], ['date_not_on_rule', FD.notOnRule], ['date_taken', FD.taken],
  ['series_has_sales', FD.hasSales], ['series_was_live', FD.wasLive], ['series_not_draft', FD.wasLive], ['no_past_date', FD.notPassed],
];
export function restartRefusal(e: unknown): string | null {
  const m = e && typeof e === 'object' ? String((e as { message?: unknown }).message ?? '') : '';
  return RESTART_REFUSALS.find(([code]) => m.includes(code))?.[1] ?? null;
}

export function DraftNote() {
  return <p role="note" data-testid="draft-note" style={{ margin: '8px 0', padding: '10px 12px', background: '#FFF1E8', border: '1px solid #F5D5C3', borderRadius: 8, color: '#9A3412', fontSize: 14 }}>{DRAFT_NOTE}</p>;
}

function LiveNote() {
  const at = useRef<HTMLDivElement>(null);
  useEffect(() => { at.current?.scrollIntoView?.({ block: 'center' }); }, []);
  return <div ref={at} className="fd-done" role="status" data-testid="live-note">{FD.live}</div>;
}

/**
 * Sticky bar on a draft. Something left: "Put it live \u00B7 N things left" jumps to the first red place.
 * Nothing left: one tap goes live, from the next coming date when the first one has passed.
 * Keep it mounted after the event stops being a draft: it then says the event is live.
 */
export function GoLiveBar({ ws, onFix }: { ws: EventWorkspace; onFix?: (target: V2FixTarget) => boolean | void }) {
  const id = ws.series.id;
  const check = useGoLiveCheck(id, isDraftEvent(ws));
  const save = useV2Save(id, ws.series.version);
  const gated = useGatedCopy();
  const navigate = useNavigate();
  const { places, autoFrom, refuseAuto } = useLeft();
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  if (!isDraftEvent(ws)) return live && flags.organiserMatchEventPage ? <LiveNote /> : null;
  const n = places.length;
  // A read waiting for signal never fails by itself: it counts as could not check.
  const unread = check.isError || check.fetchStatus === 'paused';
  const checking = !check.data && !unread;
  const canGo = !!check.data && n === 0 && (check.data.ready === true || (!!autoFrom && !showsProfileRow(check.data)));
  const goLive = async () => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    try {
      const step = (command: WriteStep['command']): WriteStep => ({ part: PUT_LIVE, target: 'series', id, version: null, command, order: 0, ...(autoFrom ? { together: true as const } : {}) });
      // The new first date and going live are one save: a refused go live moves no date.
      if (!(await save.run([...(autoFrom ? [step(restartFromCommand(autoFrom))] : []), step(lifecycleCommand('live'))], ws.series.version))) throw save.thrown.current;
      // Stays locked: the page still reads as a draft until its reload lands, and a second tap must send nothing.
      setLive(true);
    } catch (e) {
      const refused = autoFrom ? restartRefusal(e) : null;
      // Asking for the same date again cannot work: the organiser picks one.
      if (refused && !/no_past_date|series_not_draft/.test(String((e as { message?: unknown }).message))) refuseAuto?.();
      // The pair call's DETAIL names the refused command, not the page to finish: say it when there is only one.
      const onlyPage = autoFrom && isOnboardingRefusal(e) && ws.organiserIds?.length === 1 ? ws.organiserIds[0] : null;
      setError(refused ?? gated(onlyPage ? { message: (e as { message: string }).message, details: JSON.stringify({ organiser_id: onlyPage }) } : e, commandErrorMessage));
      void check.refetch?.();
      sending.current = false;
    } finally { setBusy(false); }
  };
  const blockers = eventBlockers(check.data?.eventMissing ?? []);
  const jump = (key: PlaceKey) => {
    if (jumpToPlace(key)) return;
    const target = key === 'class' || key.startsWith('class:') ? 'prog' : (key as V2FixTarget);
    if (onFix && onFix(target) !== false) return;
    const item = blockers.find((i) => v2FixFor(i.code) === target);
    const to = item ? goLiveFixHref(item.section, id, item.code) : null;
    if (to) navigate(to);
  };
  // A gap this page does not know: the screen for the server's section when there is one, else ask the server again.
  const other = places.find((p) => p.key === 'other');
  const openOther = () => {
    const item = blockers.find((i) => !v2FixFor(i.code));
    const to = item ? goLiveFixHref(item.section, id, item.code) : null;
    if (to) navigate(to); else void check.refetch?.();
  };
  const tap = () => {
    if (unread) { setError(null); void check.refetch?.(); } else if (n > 0) jump(places[0].key); else void goLive();
  };
  const line = error ?? (unread ? 'Could not check what is left. Try again.'
    : checking ? 'Checking what is left\u2026'
    : autoFrom ? `Goes live from ${fullDate(autoFrom, londonTodayKey())}` : n === 0 && !canGo ? 'Finish your profile before it can go live.' : null);
  const active = !unread && (canGo || n > 0) && !live;
  const shell = flags.organiserMatchEventPage;
  return (
    <>
      {other && <button type="button" className="left-box" data-testid="left-other" data-left="other" onClick={openOther}>{other.words}</button>}
      <div data-testid="golive-bar" style={{ ...(shell ? { position: 'fixed', left: 0, right: 0, bottom: 0 } : { position: 'sticky', bottom: 'calc(var(--tabbar-h, 64px) + env(safe-area-inset-bottom, 0px))' }), zIndex: 20, background: '#FFFFFF', borderTop: '1px solid #E9E9E9', padding: '10px 16px calc(10px + env(safe-area-inset-bottom))' }}>
        <button type="button" className="v2-btn" data-testid="golive-btn" disabled={busy || (!active && !unread)} aria-busy={busy} onClick={tap} style={active ? undefined : { background: '#E5E5E5', color: '#696969' }}>{putLiveLabel(n)}</button>
        {line && <p data-testid="golive-reason" role={error ? 'alert' : undefined} style={{ margin: '6px 0 0', fontSize: 13, textAlign: 'center', color: error ? '#c62828' : '#464646' }}>{line}</p>}
      </div>
    </>
  );
}
