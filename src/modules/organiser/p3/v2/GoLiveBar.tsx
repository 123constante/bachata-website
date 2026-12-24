import { useRef, useState } from 'react';
import type { EventWorkspace } from '../../events/eventModel';
import { eventBlockers, goLiveLabel } from '../../shared/goLiveKeys';
import { useGoLiveCheck } from '../../shared/goLiveCheck';
import { useToast } from '../screens/Toast';
import { goLiveFixOn, type V2FixTarget } from './goLiveFixV2';
import { londonTodayKey } from '@/lib/londonDate';
import { fullDate } from '../../shared/dateWords';
import { lifecycleCommand } from '../../shared/seriesCommands';
import { jumpToPlace, useLeft } from './leftMarks';
import { putLiveLabel, type PlaceKey } from './whatsLeft';
import { flags } from '@/lib/featureFlags';
import { FD } from './FirstDateSheet';
import { commandErrorMessage } from '../../shared/selfServeErrors';
import './firstDate.css';
export const WAYS_IN_REASON = 'Pick a way in: online ticket, door, link or free.';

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

export function DraftNote() {
  return <p role="note" data-testid="draft-note" style={{ margin: '8px 0', padding: '10px 12px', background: '#FFF1E8', border: '1px solid #F5D5C3', borderRadius: 8, color: '#9A3412', fontSize: 14 }}>{DRAFT_NOTE}</p>;
}

/**
 * Sticky bar on a draft. Something left: "Put it live · N things left" jumps to the first red place.
 * Nothing left: one tap goes live, from the next coming date when the first one has passed.
 */
export function GoLiveBar({ ws, onFix }: { ws: EventWorkspace; onFix?: (target: V2FixTarget) => boolean | void }) {
  const id = ws.series.id;
  const check = useGoLiveCheck(id, isDraftEvent(ws));
  const toast = useToast(id, ws.series.version);
  const { places, autoFrom } = useLeft();
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  if (!isDraftEvent(ws)) return live && flags.organiserMatchEventPage ? <div className="fd-done" role="status" data-testid="live-note">{FD.live}</div> : null;
  const n = places.length;
  const canGo = !!check.data && n === 0 && (check.data.ready === true || !!autoFrom);
  const goLive = async () => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    try {
      await toast.run([lifecycleCommand('live')], ws.series.version);
      setLive(true);
    } catch (e) { setError(commandErrorMessage(e)); } finally { sending.current = false; setBusy(false); }
  };
  const jump = (key: PlaceKey) => {
    if (jumpToPlace(key) || key === 'other') return;
    onFix?.(key === 'class' || key.startsWith('class:') ? 'prog' : (key as V2FixTarget));
  };
  const line = error ?? (check.isError ? 'Could not check what is left. Try again.'
    : !check.data ? 'Checking what is left\u2026'
    : places.find((p) => p.key === 'other')?.words ?? (autoFrom ? `Goes live from ${fullDate(autoFrom, londonTodayKey())}` : n === 0 && !canGo ? 'Finish your profile before it can go live.' : null));
  const active = canGo || n > 0;
  return (
    <>
      <div data-testid="golive-bar" style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 20, background: '#FFFFFF', borderTop: '1px solid #E9E9E9', padding: '10px 16px calc(10px + env(safe-area-inset-bottom))' }}>
        <button type="button" className="v2-btn" data-testid="golive-btn" disabled={!active || busy} onClick={() => (n > 0 ? jump(places[0].key) : void goLive())} style={active ? undefined : { background: '#E5E5E5', color: '#696969' }}>{putLiveLabel(n)}</button>
        {line && <p data-testid="golive-reason" role={error ? 'alert' : undefined} style={{ margin: '6px 0 0', fontSize: 13, textAlign: 'center', color: error ? '#c62828' : '#464646' }}>{line}</p>}
      </div>
      {toast.node}
    </>
  );
}
