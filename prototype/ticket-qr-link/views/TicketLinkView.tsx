// The page a phone's own camera opens from a ticket QR (/t/<code>). Shows only: data comes in as props.
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { RESULT_TABLE, personOf, type CheckIn, type DoorResult } from '@/modules/organiser/p3/door/model';
import { lookV2Root } from '@/modules/organiser/p3/door/DoorLookV2';
import '@/modules/organiser/p3/theme/week.css';

export interface TicketFacts { eventName: string; night: string; ticketType: string; buyer: string | null }
export interface OpenDoor { id: string; eventName: string; night: string }
export type TicketLinkState =
  | { kind: 'loading' }
  | { kind: 'load_error' }
  | { kind: 'staff'; ticket: TicketFacts; already?: { at: string }; otherNight?: boolean; notYet?: boolean; checking?: boolean }
  | { kind: 'helper'; doors: OpenDoor[]; checking?: boolean }
  | { kind: 'public'; signedIn: boolean; signInWords: { title: string; why: string } }
  | { kind: 'result'; result: DoorResult; checkIn: CheckIn | null; doorPath: string; canUndo?: boolean };

const BAND: Record<string, string> = { ok: '#17713a', warn: '#b9481a', bad: '#b3261e', grey: '#6b5f57' };
const H = { fontSize: 22, fontWeight: 600, margin: '0 0 8px' } as const;

export function TicketLinkView({ state, signIn, onCheckIn, onRetry }: { state: TicketLinkState; signIn: ReactNode; onCheckIn: (doorId?: string) => void; onRetry: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <div style={{ ...lookV2Root, minHeight: '70vh', paddingBottom: 32 }} data-testid="ticket-link" data-state={state.kind}>
    <div className="ev2 ev2-look evs-page wk wk-door"><div className="nb-root" style={{ padding: 16 }}>
      {state.kind === 'loading' && <p role="status" aria-busy="true">Loading&hellip;</p>}
      {state.kind === 'load_error' && (
        <>
          <p role="alert">We couldn&rsquo;t load this ticket.</p>
          <button type="button" className="wk-wide wk-door-dark" onClick={onRetry}>Try again</button>
        </>
      )}
      {state.kind === 'staff' && <Staff s={state} onCheckIn={onCheckIn} />}
      {state.kind === 'helper' && (
        <>
          <h1 style={H}>This is a ticket</h1>
          {state.doors.length === 0 && <p className="nb-why">No door is open for you right now. Your door opens at midnight on the night. Ask the organiser if this is wrong.</p>}
          {state.doors.map((d) => (
            <button key={d.id} type="button" className="wk-wide wk-door-dark" disabled={state.checking} onClick={() => onCheckIn(d.id)}>
              {state.checking ? <>Checking&hellip;</> : <>Check in &middot; {d.eventName}, {d.night}</>}
            </button>
          ))}
        </>
      )}
      {state.kind === 'public' && (
        <>
          <h1 style={H}>This is a ticket</h1>
          {!state.signedIn && !asking && <button type="button" className="wk-wide wk-door-dark" onClick={() => setAsking(true)}>I am door staff</button>}
          {!state.signedIn && asking && (
            <>
              <p style={{ fontSize: 17, fontWeight: 500, margin: '12px 0 8px' }}>{state.signInWords.title}</p>
              <p className="nb-why">{state.signInWords.why}</p>
              {signIn}
            </>
          )}
          <Link className="wk-wide" to="/account/my-tickets">My tickets</Link>
          <p className="nb-why">Bought without an account? Your tickets are in your email.</p>
        </>
      )}
      {state.kind === 'result' && <Result s={state} onRetry={onRetry} />}
    </div></div>
    </div>
  );
}

function Staff({ s, onCheckIn }: { s: Extract<TicketLinkState, { kind: 'staff' }>; onCheckIn: () => void }) {
  const { ticket, already } = s;
  return (
    <>
      <h1 style={H}>{ticket.eventName}</h1>
      <p style={{ margin: '0 0 4px' }}>{ticket.night}</p>
      <p className="nb-why">{ticket.ticketType}</p>
      {ticket.buyer && <p className="wk-door-who">{ticket.buyer}</p>}
      {already ? (
        <section className="wk-door-res" style={{ borderLeftColor: BAND.warn }}>
          <p>Checked in at {already.at}</p>
        </section>
      ) : s.notYet ? (
        <section className="wk-door-res" style={{ borderLeftColor: BAND.warn }}>
          <p>Check in opens on {ticket.night}.</p>
        </section>
      ) : s.otherNight ? (
        <section className="wk-door-res" style={{ borderLeftColor: BAND.warn }}>
          <p>This ticket is for {ticket.night}, not tonight.</p>
        </section>
      ) : (
        <button type="button" className="wk-wide wk-door-dark" disabled={s.checking} onClick={() => onCheckIn()}>
          {s.checking ? <>Checking&hellip;</> : 'Check in'}
        </button>
      )}
      <Link className="wk-wide" to="/door/made-up">Open door screen</Link>
    </>
  );
}

function Result({ s, onRetry }: { s: Extract<TicketLinkState, { kind: 'result' }>; onRetry: () => void }) {
  const row = RESULT_TABLE[s.result];
  const who = personOf(s.checkIn);
  return (
    <section className="wk-door-res" data-state={s.result} style={{ borderLeftColor: BAND[row.band] ?? BAND.grey }}>
      <h2 className="wk-door-h">{row.headline}</h2>
      <p className="nb-why">{row.sub(s.checkIn)}</p>
      {who && <><p className="wk-door-who">{who.name}</p>{who.meta && <p className="nb-why">{who.meta}</p>}</>}
      <p>{row.detail(s.checkIn)}</p>
      {s.result === 'ok' && s.canUndo && <button type="button" className="wk-wide">Undo check-in</button>}
      {s.result === 'no_signal' && <button type="button" className="wk-wide wk-door-dark" onClick={onRetry}>Try again</button>}
      {s.result === 'not_allowed' && <button type="button" className="wk-wide wk-door-dark" onClick={onRetry}>Check again</button>}
      <Link className="wk-wide" to={s.doorPath}>Open door screen</Link>
    </section>
  );
}
