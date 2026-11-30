import { useState, type KeyboardEvent } from 'react';
import QrCode from '@/modules/tickets/TicketQrCode';
import { doorCodeText } from '@/modules/tickets/myTicketsModel';
import { ticketQrShown, ticketStatusAt, ticketStatusLine, type TicketStatus } from '@/modules/tickets/ticketCardStatus';
import { ticketDoorCode } from '@/modules/organiser/p3/door/doorFlags';
import type { CardTicket } from '../../tickets/model';
import './posterStubs.css';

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
export default function PosterStubs({ tickets, ghost }: { tickets: CardTicket[]; ghost?: boolean }) {
  const firstValid = tickets.find((t) => ticketQrShown(stubStatusAt(t))) ?? tickets[0];
  const hasVoid = tickets.some((t) => !ticketQrShown(stubStatusAt(t)));
  const [fannedByUser, setFanned] = useState(false);
  if (ghost) return <GhostStub />;
  const n = tickets.length;
  if (n === 0) return null;
  if (n === 1) {
    return <div className="stubs"><Stub t={tickets[0]} i={1} of={1} /></div>;
  }
  // Any non-valid ticket forces the fan (the valid one must be visible) and there is nothing to fold back to.
  const fanned = fannedByUser || hasVoid;
  const toggle = () => setFanned((f) => !f);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFanned(true); }
  };
  return (
    <div className="stubs" data-fanned={fanned ? 'true' : 'false'}>
      {fanned ? (
        <div className="fan">
          {tickets.map((t, k) => <Stub key={t.ticketId} t={t} i={k + 1} of={n} />)}
        </div>
      ) : (
        <div className="pile" role="button" tabIndex={0} aria-label={`${n} tickets. Tap to see each ticket`} onClick={() => setFanned(true)} onKeyDown={onKey}>
          <Stub t={firstValid} i={1} of={n} count={n} pile />
        </div>
      )}
      {!hasVoid && (
        <button type="button" className="fanbtn" aria-expanded={fanned} onClick={toggle}>
          {fanned ? 'Fold back to one stub' : `Show all ${n} tickets`}
        </button>
      )}
    </div>
  );
}
