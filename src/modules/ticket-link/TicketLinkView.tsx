// The page a phone's own camera opens from a ticket QR (/t/<code>). Shows only: data comes in as props.
// One layout for every state: an answer card (coloured band, then who), one line saying what to do, one big button.
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Check, Clock, Loader2, Lock, Ticket, WifiOff, X } from 'lucide-react';
import { RESULT_TABLE, personOf, type CheckIn, type DoorResult } from '@/modules/organiser/p3/door/model';
import './ticketLink.css';

export interface TicketFacts { eventName: string; night: string; ticketType: string; buyer: string | null }
export interface OpenDoor { id: string; eventName: string; night: string }
export type TicketLinkState =
  | { kind: 'loading' }
  | { kind: 'load_error' }
  | { kind: 'staff'; ticket: TicketFacts; doorPath: string; already?: { at: string }; otherNight?: boolean; notYet?: boolean; checking?: boolean }
  | { kind: 'helper'; doors: OpenDoor[]; checking?: boolean }
  | { kind: 'public'; signedIn: boolean; signInWords: { title: string; why: string } }
  | { kind: 'result'; result: DoorResult; checkIn: CheckIn | null; doorPath: string; canUndo?: boolean; undoing?: boolean; undoNote?: string | null };

/** go = let in, ask = stop and ask, stop = do not let in, wait = the page could not answer. */
type Tone = 'go' | 'ask' | 'stop' | 'wait';
const TONE: Record<string, Tone> = { ok: 'go', warn: 'ask', bad: 'stop', grey: 'wait' };
const ICON = { size: 30, strokeWidth: 3 } as const;
const MARK: Record<Tone, ReactNode> = { go: <Check {...ICON} />, ask: <AlertTriangle {...ICON} strokeWidth={2.5} />, stop: <X {...ICON} />, wait: <Lock {...ICON} strokeWidth={2.5} /> };

/** The answer card: the coloured band says the answer; `children` is who the ticket is for. */
function Answer({ tone, icon, title, sub, state, children }: { tone: Tone; icon?: ReactNode; title: string; sub?: ReactNode; state?: string; children?: ReactNode }) {
  return (
    <section className="tl-card" data-tone={tone} data-state={state}>
      <div className="tl-band">
        <span className="tl-badge" aria-hidden="true">{icon ?? MARK[tone]}</span>
        <div className="tl-band-words">
          <h1 className="tl-h">{title}</h1>
          {sub && <p className="tl-sub">{sub}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

/** Who the ticket is for: first name big (or the ticket type when there is no name), then where it is for. */
function Who({ name, meta, kicker, where }: { name: string | null; meta?: string | null; kicker?: string; where?: { eventName: string; night: string } }) {
  return (
    <div className="tl-who">
      {kicker && <p className="tl-kicker">{kicker}</p>}
      <p className="tl-name">{name || meta}</p>
      {name && meta && <p className="tl-meta">{meta}</p>}
      {where && <p className="tl-where"><b>{where.eventName}</b>{where.night}</p>}
    </div>
  );
}

const Busy = () => <><Loader2 className="tl-spin" size={22} aria-hidden="true" />Checking&hellip;</>;

export function TicketLinkView({ state, signIn, onCheckIn, onRetry, onUndo }: { state: TicketLinkState; signIn: ReactNode; onCheckIn: (doorId?: string) => void; onRetry: () => void; onUndo: () => void }) {
  return (
    <div className="tl" data-testid="ticket-link" data-state={state.kind}>
      <div className="tl-col">
        {state.kind === 'loading' && <Loading />}
        {state.kind === 'load_error' && (
          <>
            <div role="alert"><Answer tone="wait" icon={<WifiOff {...ICON} strokeWidth={2.5} />} title="COULD NOT LOAD" sub={<>We couldn&rsquo;t load this ticket.</>} /></div>
            <button type="button" className="tl-btn tl-btn-main" onClick={onRetry}>Try again</button>
          </>
        )}
        {state.kind === 'staff' && <Staff s={state} onCheckIn={onCheckIn} />}
        {state.kind === 'helper' && <Helper s={state} onCheckIn={onCheckIn} />}
        {state.kind === 'public' && <Public s={state} signIn={signIn} />}
        {state.kind === 'result' && <Result s={state} onRetry={onRetry} onUndo={onUndo} />}
      </div>
    </div>
  );
}

function Loading() {
  return (
    <div role="status" aria-busy="true" className="tl-col">
      <div className="tl-card">
        <div className="tl-who">
          <span className="tl-bone" style={{ width: 64, height: 12 }} />
          <span className="tl-bone" style={{ width: '55%', height: 34, marginTop: 10 }} />
          <span className="tl-bone" style={{ width: '40%', height: 16, marginTop: 10 }} />
          <span className="tl-bone" style={{ width: '70%', height: 14, marginTop: 28 }} />
        </div>
      </div>
      <span className="tl-bone" style={{ height: 64, borderRadius: 16 }} />
      <p className="tl-note tl-center">Loading&hellip;</p>
    </div>
  );
}

function Staff({ s, onCheckIn }: { s: Extract<TicketLinkState, { kind: 'staff' }>; onCheckIn: () => void }) {
  const { ticket, already } = s;
  const who = <Who name={ticket.buyer} meta={ticket.ticketType} where={ticket} />;
  const door = <Link className="tl-btn" to={s.doorPath}>Open door screen</Link>;
  if (already) return <><Answer tone="ask" title={RESULT_TABLE.already_in.headline} sub={<>Checked in at {already.at}</>}>{who}</Answer>{door}</>;
  if (s.notYet) return <><Answer tone="wait" icon={<Clock {...ICON} strokeWidth={2.5} />} title="NOT OPEN YET" sub={<>Check in opens on {ticket.night}.</>}>{who}</Answer>{door}</>;
  if (s.otherNight) return <><Answer tone="stop" title={RESULT_TABLE.wrong_night.headline} sub={<>This ticket is for {ticket.night}, not tonight.</>}>{who}</Answer>{door}</>;
  return (
    <>
      <section className="tl-card"><Who kicker="Ticket" name={ticket.buyer} meta={ticket.ticketType} where={ticket} /></section>
      <button type="button" className="tl-btn tl-btn-main" disabled={s.checking} aria-busy={s.checking || undefined} onClick={() => onCheckIn()}>
        {s.checking ? <Busy /> : 'Check in'}
      </button>
      <Link className="tl-quiet" to={s.doorPath}>Open door screen</Link>
    </>
  );
}

function Helper({ s, onCheckIn }: { s: Extract<TicketLinkState, { kind: 'helper' }>; onCheckIn: (doorId?: string) => void }) {
  if (s.doors.length === 0) {
    return (
      <>
        <Answer tone="wait" icon={<Clock {...ICON} strokeWidth={2.5} />} title="NO DOOR OPEN" sub="No door is open for you right now." />
        <p className="tl-do">Your door opens at midnight on the night. Ask the organiser if this is wrong.</p>
      </>
    );
  }
  return (
    <>
      <div className="tl-plain">
        <span className="tl-badge" aria-hidden="true"><Ticket size={32} strokeWidth={2.25} /></span>
        <h1 className="tl-h">This is a ticket</h1>
        {s.doors.length > 1 && <p className="tl-note">Which door are you on?</p>}
      </div>
      {s.doors.map((d) => (
        <button key={d.id} type="button" className="tl-btn tl-btn-main tl-btn-door" disabled={s.checking} aria-busy={s.checking || undefined} onClick={() => onCheckIn(d.id)}>
          <span>{s.checking ? <>Checking&hellip;</> : 'Check in'}</span>
          <small>{d.eventName} &middot; {d.night}</small>
        </button>
      ))}
    </>
  );
}

function Public({ s, signIn }: { s: Extract<TicketLinkState, { kind: 'public' }>; signIn: ReactNode }) {
  const [asking, setAsking] = useState(false);
  const staffDoor = !s.signedIn;
  return (
    <>
      <div className="tl-plain">
        <span className="tl-badge" aria-hidden="true"><Ticket size={32} strokeWidth={2.25} /></span>
        <h1 className="tl-h">This is a ticket</h1>
      </div>
      {staffDoor && !asking && <button type="button" className="tl-btn tl-btn-main" onClick={() => setAsking(true)}>I am door staff</button>}
      {staffDoor && asking && (
        <div className="tl-box">
          <p className="tl-box-h">{s.signInWords.title}</p>
          <p className="tl-note">{s.signInWords.why}</p>
          {signIn}
        </div>
      )}
      <Link className={staffDoor ? 'tl-btn' : 'tl-btn tl-btn-main'} to="/account/my-tickets">My tickets</Link>
      <p className="tl-note tl-center">Bought without an account? Your tickets are in your email.</p>
    </>
  );
}

function Result({ s, onRetry, onUndo }: { s: Extract<TicketLinkState, { kind: 'result' }>; onRetry: () => void; onUndo: () => void }) {
  const row = RESULT_TABLE[s.result];
  const who = personOf(s.checkIn);
  const again = s.result === 'no_signal' ? 'Try again' : s.result === 'not_allowed' ? 'Check again' : null;
  return (
    <>
      <Answer tone={TONE[row.band] ?? 'wait'} icon={s.result === 'no_signal' ? <WifiOff {...ICON} strokeWidth={2.5} /> : undefined} title={row.headline} sub={row.sub(s.checkIn)} state={s.result}>
        {who && <Who name={who.name} meta={who.meta} />}
      </Answer>
      <p className="tl-do">{row.detail(s.checkIn)}</p>
      {again && <button type="button" className="tl-btn tl-btn-main" onClick={onRetry}>{again}</button>}
      <Link className="tl-btn" to={s.doorPath}>Open door screen</Link>
      {s.result === 'ok' && s.canUndo && <button type="button" className="tl-quiet" disabled={s.undoing} aria-busy={s.undoing || undefined} onClick={onUndo}>{s.undoing ? <>Undoing&hellip;</> : 'Undo check-in'}</button>}
      {s.undoNote && <p role="alert" className="tl-note tl-center">{s.undoNote}</p>}
    </>
  );
}
