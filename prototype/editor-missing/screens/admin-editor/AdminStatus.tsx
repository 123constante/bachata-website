// MOCKUP ONLY, and a NEW part that moves into src unchanged once built. Presentational: state comes in as props.
// One sheet with every move allowed now (each says what dancers will see), "take it off the site" with one question,
// delete for ever (draft or archived, name typed; K4), and the bring-back card for ended and archived events (K3).
import { useState } from 'react';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';

export type LifeState = 'draft' | 'live' | 'paused' | 'ended' | 'archived';
export const STATE_WORD: Record<LifeState, string> = { draft: 'Draft', live: 'Live', paused: 'Paused', ended: 'Ended', archived: 'Off the site' };

export type Move = 'live' | 'live-anyway' | 'pause' | 'draft' | 'end' | 'stop' | 'off' | 'delete';
const MOVES: Record<Move, [string, string]> = {
  live: ['Put it live', 'Dancers can find it and book.'],
  'live-anyway': ['Put live anyway', 'Goes live with things missing. You give a reason.'],
  pause: ['Pause', 'The page says it is paused until your date.'],
  draft: ['Back to draft', 'Dancers no longer see it. Nothing is lost.'],
  end: ['End the event', 'You pick the last night. Past nights stay.'],
  stop: ['Stop repeating', 'You keep the dates you pick. No new ones.'],
  off: ['Take it off the site', 'You choose whether past nights stay.'],
  delete: ['Delete for ever', 'Cannot be undone.'],
};

export function movesFor(state: LifeState, repeats: boolean): Move[] {
  if (state === 'draft') return ['live', 'live-anyway', 'delete'];
  if (state === 'live') return ['pause', 'draft', 'end', ...(repeats ? ['stop' as const] : []), 'off'];
  if (state === 'paused') return ['live', 'end', 'off'];
  if (state === 'ended') return ['off'];
  return ['delete'];
}

export function StatusSheet({ state, repeats, onMove, onClose }: { state: LifeState; repeats: boolean; onMove: (m: Move) => void; onClose: () => void }) {
  return (
    <V2Sheet open title={`Status: ${STATE_WORD[state]}`} onClose={onClose} closeWord="Close" className="as-sheet">
      {movesFor(state, repeats).map((m) => (
        <button key={m} type="button" className={`as-move${m === 'delete' ? ' as-red' : ''}`} onClick={() => onMove(m)} data-testid={`as-${m}`}>
          <strong>{MOVES[m][0]}</strong>
          <span>{MOVES[m][1]}</span>
        </button>
      ))}
    </V2Sheet>
  );
}

export function TakeOffSheet({ ended, booked, onDone, onClose }: { ended: boolean; booked: string | null; onDone: () => void; onClose: () => void }) {
  const [keep, setKeep] = useState<boolean | null>(ended ? false : null);
  return (
    <V2Sheet open title="Take it off the site" onClose={onClose} closeWord="Close" className="as-sheet">
      {!ended && (
        <>
          <p className="as-ask">Should past nights stay on dancers' profiles?</p>
          <button type="button" className="as-move" aria-pressed={keep === true} onClick={() => setKeep(true)} data-testid="as-keep">
            <strong>Keep past nights</strong><span>Coming dates go. What already happened stays.</span>
          </button>
        </>
      )}
      <button type="button" className="as-move" aria-pressed={keep === false} onClick={() => setKeep(false)} data-testid="as-hide">
        <strong>Hide everything</strong><span>Past and coming nights are hidden. An admin can bring it back.</span>
      </button>
      {keep && booked && <p className="as-note" role="alert">{booked} has people booked. Cancel that date first, then take the event off.</p>}
      <button type="button" className="as-go" disabled={keep === null || (keep && booked !== null)} onClick={onDone} data-testid="as-off-go">Take it off</button>
    </V2Sheet>
  );
}

export function DeleteSheet({ name, booked, onDone, onClose }: { name: string; booked: string | null; onDone: () => void; onClose: () => void }) {
  const [typed, setTyped] = useState('');
  return (
    <V2Sheet open title="Delete for ever" onClose={onClose} closeWord="Close" className="as-sheet">
      {booked ? (
        <p className="as-note" role="alert">{booked} has tickets or orders, so this event cannot be deleted. Take it off the site instead.</p>
      ) : (
        <>
          <p className="as-ask">This removes the event, who went, its guest lists and its promotion log. It cannot be undone.</p>
          <label className="as-field">Type "{name}" to delete
            <input value={typed} onChange={(e) => setTyped(e.target.value)} data-testid="as-name" />
          </label>
          <button type="button" className="as-go as-go-red" disabled={typed.trim() !== name} onClick={onDone} data-testid="as-delete-go">Delete for ever</button>
        </>
      )}
    </V2Sheet>
  );
}

export function BringBackCard({ state, onBack }: { state: 'ended' | 'archived'; onBack: (to: 'ended' | 'draft' | 'live') => void }) {
  const [ran, setRan] = useState<boolean | null>(null);
  return (
    <div className="as-card" data-testid="as-bring-card">
      <p className="as-card-title">{state === 'ended' ? 'This event has ended.' : 'This event is off the site.'}</p>
      {state === 'ended' ? (
        <button type="button" className="as-go" onClick={() => onBack('live')} data-testid="as-bring">Bring it back</button>
      ) : (
        <>
          <p className="as-ask">Did tonight happen?</p>
          <div className="as-row">
            <button type="button" className="as-choice" aria-pressed={ran === true} onClick={() => setRan(true)} data-testid="as-ran">Yes, it ran</button>
            <button type="button" className="as-choice" aria-pressed={ran === false} onClick={() => setRan(false)}>No</button>
          </div>
          <button type="button" className="as-go" disabled={ran === null} onClick={() => onBack('ended')} data-testid="as-bring-ended">Show it as finished</button>
          <button type="button" className="as-quiet" disabled={ran === null} onClick={() => onBack('draft')}>Back to draft, then set dates</button>
        </>
      )}
    </div>
  );
}
