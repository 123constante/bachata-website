import type { CSSProperties } from 'react';
import type { CancelPlan } from '../data/eventPage';
import { Sheet } from '../screens/Sheet';
import { useCancelReasons, useCancelSend, type SendOnce } from '../screens/CancelEventSheet';
import type { Done } from '../screens/StatusSheet';
import { CANCEL_R4_COPY } from './r4NightModel';

/** Cancel sheet, new look (flag organiserLookNight). Same hooks, same command and same SendOnce as R4CancelSheet. All styles inline. */
const BTN: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 52, border: 0, borderRadius: 15, fontSize: 17, fontWeight: 600, fontFamily: 'inherit', boxSizing: 'border-box', cursor: 'pointer' };
const NOTE: CSSProperties = { fontSize: 16, color: '#5f5248', margin: '8px 0 0' };

export function R4CancelSheetV2({ name, plan, sold, send, onDone, onClose }: {
  name: string; plan: CancelPlan; /** tickets sold, from the door read; null when there is no read (no number is drawn) */ sold: number | null;
  send: SendOnce; onDone: (d: Done) => void; onClose: () => void;
}) {
  const { pick, busy, error, choose, go } = useCancelSend(plan, send, onDone);
  const reasons = useCancelReasons();
  return (
    <Sheet title={CANCEL_R4_COPY.title(name)} onClose={onClose} locked={busy}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, color: '#1d0a03' }} data-testid="r4-cancel" data-v2="1">
        <p style={{ ...NOTE, margin: 0 }} data-testid="r4-cancel-day">{CANCEL_R4_COPY.day(plan.day)}</p>
        {sold !== null && sold > 0 && <p style={{ ...NOTE, margin: 0 }} data-testid="r4-cancel-sold">{sold === 1 ? '1 person has a ticket.' : `${sold} people have tickets.`}</p>}
        <div>
          <div style={{ color: '#5f5248', fontSize: 14, fontWeight: 600 }} id="r4-cancel-why">Why?</div>
          {reasons.isPending && <p style={NOTE}>Loading the reasons&hellip;</p>}
          {(reasons.isError || (reasons.data && reasons.data.length === 0)) && (
            <div>
              <p style={NOTE} role="alert">{CANCEL_R4_COPY.noReasons}</p>
              <button type="button" style={{ ...BTN, background: '#fff', border: '1px solid #e4dbd2', color: '#1d0a03', marginTop: 12 }} onClick={() => void reasons.refetch()}>Try again</button>
            </div>
          )}
          {reasons.data && reasons.data.length > 0 && (
            <div role="group" aria-labelledby="r4-cancel-why" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }} data-testid="r4-cancel-reasons">
              {reasons.data.map((r) => (
                <button key={r.key} type="button" aria-pressed={pick?.reason === r.label} disabled={busy} onClick={() => choose(r.label)}
                  style={{ minHeight: 44, padding: '0 16px', borderRadius: 22, border: '1px solid #e4dbd2', fontSize: 16, fontFamily: 'inherit', cursor: 'pointer', background: pick?.reason === r.label ? '#fde8dc' : '#fff', color: '#1d0a03' }}>{r.label}</button>
              ))}
            </div>
          )}
        </div>
        {error && <p style={{ ...NOTE, margin: 0, color: '#b3261e' }} role="alert" data-testid="r4-cancel-error">{error}</p>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <button type="button" style={{ ...BTN, background: '#f0703a', color: '#1d0a03' }} disabled={busy} onClick={onClose} data-testid="r4-cancel-keep">Keep the night</button>
          <button type="button" style={{ ...BTN, background: '#fff', border: '1px solid #e4dbd2', color: '#b3261e', opacity: !pick || busy ? 0.5 : 1 }} disabled={!pick || busy} aria-describedby={pick ? undefined : 'r4-cancel-help'}
            onClick={() => void go()} data-testid="r4-cancel-go">{busy ? <>Cancelling&hellip;</> : 'Cancel the night'}</button>
          {!pick && <p id="r4-cancel-help" style={{ ...NOTE, margin: 0, textAlign: 'center' }} data-testid="r4-cancel-help">Pick a reason first.</p>}
        </div>
      </div>
    </Sheet>
  );
}
