import { useState, type KeyboardEvent } from 'react';
import QrCode from '@/modules/tickets/TicketQrCode';
import { doorCodeText } from '@/modules/tickets/myTicketsModel';
import { ticketQrShown, ticketStatusAt, ticketStatusLine, type TicketStatus } from '@/modules/tickets/ticketCardStatus';
import { ticketDoorCode } from '@/modules/organiser/p3/door/doorFlags';
import type { CardTicket } from '../../tickets/model';
import { dateParts } from '../../nights/nightsDates';
import './posterStubs.css';

/** "Home ticket is one card": ON only when exactly 'true'. A function so tests can stub env. */
export const HOME_ONE_CARD_ENABLED = (): boolean => import.meta.env.VITE_ENABLE_HOME_ONE_CARD === 'true';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** "Sun 20 Dec", or null when the date is missing or not a real day (never "Invalid"). */
const shortDay = (d: string | null | undefined): string | null => {
  if (!d || !DAY.test(d)) return null;
  const p = dateParts(d);
  return p.weekday && p.month && Number.isFinite(p.day) ? `${p.weekday} ${p.day} ${p.month}` : null;
};

/** One stub's status: the shared ticket rule; no token means refunded. */
export const stubStatusAt = (t: CardTicket, now?: Date): TicketStatus =>
  t.qrToken === null
    ? 'refunded'
    : ticketStatusAt({ date: t.eventDate, eventCancelled: t.eventCancelled, refunded: t.refunded, checkedIn: t.checkedIn }, now);

type StubProps = { t: CardTicket; i: number; of: number; count?: number; pile?: boolean };

function Stub({ t, i, of, count, pile }: StubProps) {
  const status = stubStatusAt(t);
  const void_ = status === 'refunded' || status === 'event_cancelled';
  const usedLook = status === 'used' || status === 'passed';
  // Same rule as TicketCard: only a valid ticket shows the QR and door code.
  const showQr = ticketQrShown(status);
  const code = showQr ? doorCodeText(t.shortCode, ticketDoorCode) : null;
  const cls = `stub${void_ ? ' void' : usedLook ? ' used' : ''}`;
  return (
    <div className={cls} data-testid="poster-stub">
      {status === 'refunded' && <span className="vstamp">Refunded</span>}
      {status === 'event_cancelled' && <span className="vstamp">Cancelled</span>}
      {status === 'used' && <span className="vstamp ink">Used &middot; checked in</span>}
      {status === 'passed' && <span className="vstamp ink">Past</span>}
      <div className="q">{showQr && t.qrToken ? <QrCode token={t.qrToken} /> : null}</div>
      <div className="t">
        <div>
          {pile ? (
            <>
              <span className="count">{count} tickets</span>
              <div className="for" style={{ marginTop: 4 }}>This one is yours</div>
            </>
          ) : (
            <>
              <small>Admit one</small>
              <div className="n">{i}<span>/</span>{of}</div>
              <div className="for">{i === 1 ? 'for you' : 'for a friend'}</div>
            </>
          )}
          <div className="tt">{t.typeName}</div>
        </div>
        <div>
          {code && (
            <>
              <small>Door code</small>
              <div className="code" data-testid="poster-stub-code">{code}</div>
            </>
          )}
          {!showQr && <div className="vnote">{ticketStatusLine(status)}</div>}
        </div>
      </div>
    </div>
  );
}

type OneProps = { t: CardTicket; red?: string; todayKey?: string };

/** The one-card stub: red line, title, short date, ticket name, door code. No "Admit one", no 1/1. */
function OneStub({ t, red, todayKey }: OneProps) {
  const status = stubStatusAt(t);
  const void_ = status === 'refunded' || status === 'event_cancelled';
  const usedLook = status === 'used' || status === 'passed';
  const showQr = ticketQrShown(status);
  const code = showQr ? doorCodeText(t.shortCode, ticketDoorCode) : null;
  const day = shortDay(t.eventDate);
  const tonight = day !== null && !!todayKey && t.eventDate === todayKey && status === 'valid';
  return (
    <div className={`stub one${void_ ? ' void' : usedLook ? ' used' : ''}`} data-testid="poster-stub">
      {status === 'refunded' && <span className="vstamp">Refunded</span>}
      {status === 'event_cancelled' && <span className="vstamp">Cancelled</span>}
      {status === 'used' && <span className="vstamp ink">Used &middot; checked in</span>}
      {status === 'passed' && <span className="vstamp ink">Past</span>}
      <div className="q">{showQr && t.qrToken ? <QrCode token={t.qrToken} /> : null}</div>
      <div className="t">
        {red && <div className="of">{red}</div>}
        {t.eventTitle && <div className="ev">{t.eventTitle}</div>}
        {day && <div className="dt">{tonight && <><b>Tonight</b> &middot; </>}{day}</div>}
        <div className="tt">{t.typeName}</div>
        {code && (
          <>
            <small>Door code</small>
            <div className="code" data-testid="poster-stub-code">{code}</div>
          </>
        )}
        {!showQr && <div className="vnote">{ticketStatusLine(status)}</div>}
      </div>
    </div>
  );
}

function OneGhost() {
  return (
    <div className="stubs ghost one" aria-hidden="true" data-testid="poster-stubs-ghost">
      <div className="stub one">
        <div className="q"><div className="qph" /></div>
        <div className="t">
          <div className="bar0" style={{ width: '90%', height: 20 }} />
          <div className="bar0" style={{ width: '45%' }} />
          <div className="bar0" style={{ width: '60%' }} />
          <div className="bar0" style={{ width: '70%', height: 24 }} />
        </div>
      </div>
    </div>
  );
}

function GhostStub() {
  return (
    <div className="stubs ghost" aria-hidden="true" data-testid="poster-stubs-ghost">
      <div className="stub">
        <div className="q"><div className="qph" /></div>
        <div className="t">
          <div>
            <small>Admit one</small>
            <div className="bar0" style={{ width: '70%' }} />
            <div className="bar0" style={{ width: '90%' }} />
          </div>
          <div>
            <small>Door code</small>
            <div className="bar0" style={{ width: '80%', height: 18 }} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Ticket stubs for the poster look: one stub, a folded pile that fans out, or the greyed ghost. */
export default function PosterStubs({ tickets, ghost, todayKey, youreBooked }: { tickets: CardTicket[]; ghost?: boolean; todayKey?: string; youreBooked?: boolean }) {
  const firstValid = tickets.find((t) => ticketQrShown(stubStatusAt(t))) ?? tickets[0];
  const hasVoid = tickets.some((t) => !ticketQrShown(stubStatusAt(t)));
  const [fannedByUser, setFanned] = useState(false);
  const one = HOME_ONE_CARD_ENABLED();
  if (ghost) return one ? <OneGhost /> : <GhostStub />;
  const n = tickets.length;
  if (n === 0) return null;
  const booked = one && youreBooked ? <div className="booked">You&rsquo;re booked.</div> : null;
  if (n === 1) {
    if (one) return <div className="stubs one"><OneStub t={tickets[0]} todayKey={todayKey} />{booked}</div>;
    return <div className="stubs"><Stub t={tickets[0]} i={1} of={1} /></div>;
  }
  // Any non-valid ticket forces the fan (the valid one must be visible) and there is nothing to fold back to.
  const fanned = fannedByUser || hasVoid;
  const toggle = () => setFanned((f) => !f);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFanned(true); }
  };
  return (
    <div className={one ? 'stubs one' : 'stubs'} data-fanned={fanned ? 'true' : 'false'}>
      {fanned ? (
        <div className="fan">
          {tickets.map((t, k) => (one ? <OneStub key={t.ticketId} t={t} todayKey={todayKey} red={`${k + 1} of ${n}`} /> : <Stub key={t.ticketId} t={t} i={k + 1} of={n} />))}
        </div>
      ) : (
        <div className="pile" role="button" tabIndex={0} aria-label={`${n} tickets. Tap to see each ticket`} onClick={() => setFanned(true)} onKeyDown={onKey}>
          {one ? <OneStub t={firstValid} todayKey={todayKey} red={`${n} tickets \u00B7 this one\u2019s yours`} /> : <Stub t={firstValid} i={1} of={n} count={n} pile />}
        </div>
      )}
      {!hasVoid && (
        <button type="button" className="fanbtn" aria-expanded={fanned} onClick={toggle}>
          {fanned ? 'Fold back to one stub' : `Show all ${n} tickets`}
        </button>
      )}
      {booked}
    </div>
  );
}
