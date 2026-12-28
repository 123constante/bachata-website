import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import DoorCodeLine from '@/modules/tickets/DoorCodeLine';
import QrCode from '@/modules/tickets/TicketQrCode';
import { doorCodeText } from '@/modules/tickets/myTicketsModel';
import { ticketDoorCode } from '@/modules/organiser/p3/door/doorFlags';
import { doorDate, stepTicket, ticketCountLine } from './cardKit';
import { BUYER_ONBOARDING_ENABLED } from '@/lib/buyerOnboardingFlag';
import { POSTPAY_TICKETS_TAB_ENABLED } from '@/lib/postpayTicketsTabFlag';
import { partRefundLine, ticketGreyed, ticketQrShown, ticketStatusAt, ticketStatusLines, ticketStatusTag } from '@/modules/tickets/ticketCardStatus';
import { POSTER_COPY, moreTicketsLine, posterPlan } from './model';
import type { CARD_COPY as CardCopy, CardTicket, CardView } from './model';

// The copy arrives as a prop (type-only import above): importing the value would pull ./model into this lazy chunk.
type Copy = typeof CardCopy;

/**
 * The QR card at the top of the Tickets tab (its own lazy chunk: the QR generator never lands
 * on a first load). One QR at a time, arrows and "Ticket k of N" for ALL N. Tap the QR for the
 * full-screen door view, the only place the event name and date show. No buyer name or email.
 */
export default function TicketCard({ view, retry, copy }: { view: CardView; retry: () => void; copy: Copy }) {
  if (view.kind !== 'tickets') return <CardState view={view} retry={retry} copy={copy} />;
  return <TicketCarousel tickets={view.tickets} />;
}

function CardState({ view, retry, copy: CARD_COPY }: { view: Exclude<CardView, { kind: 'tickets' }>; retry: () => void; copy: Copy }) {
  const line =
    view.kind === 'loading' ? CARD_COPY.loading
      : view.kind === 'pending' ? (view.free ? CARD_COPY.pendingFree : CARD_COPY.pending)
        : view.kind === 'paid_email' ? CARD_COPY.paidEmail
        : view.kind === 'processing' ? CARD_COPY.processing
          : view.kind === 'failed' ? (view.free ? CARD_COPY.failedFree : CARD_COPY.failed)
            : view.kind === 'qr_error' ? CARD_COPY.qrError
              : CARD_COPY.none;
  return (
    <section className="dt-card dt-card-state" data-testid="tickets-card" data-state={view.kind} aria-busy={view.kind === 'loading' || view.kind === 'pending'}>
      <p className="dt-state-line" role="status">{line}</p>
      {view.kind === 'qr_error' && (
        <button type="button" className="dt-btn" onClick={retry} data-testid="tickets-card-retry">{CARD_COPY.retry}</button>
      )}
      {view.kind === 'failed' && view.eventId && (
        <Link to={view.eventPath ?? `/event/${encodeURIComponent(view.eventId)}`} className="dt-btn" data-testid="tickets-card-back-to-event">{CARD_COPY.failedLink}</Link>
      )}
    </section>
  );
}

function TicketCarousel({ tickets }: { tickets: CardTicket[] }) {
  const [index, setIndex] = useState(0);
  const [door, setDoor] = useState(false);
  const n = tickets.length;
  const at = Math.min(index, n - 1);
  const t = tickets[at];
  // Buyer onboarding ON: the one shared status mapping; a passed, cancelled, refunded or used ticket is greyed, no QR, no code.
  const status = BUYER_ONBOARDING_ENABLED ? ticketStatusAt({ date: t.eventDate, eventCancelled: t.eventCancelled, refunded: t.refunded, checkedIn: t.checkedIn }) : 'valid';
  const lines = ticketStatusLines(status, t.refundedPence);
  // A valid ticket always has a token (refunded rows are the only null ones); a missing one never draws a QR.
  const reason = lines.length > 0 || !t.qrToken;
  const tag = ticketStatusTag(status) ?? (t.checkedIn ? 'Checked in' : null);
  const partRefund = BUYER_ONBOARDING_ENABLED ? partRefundLine(t.refunded, t.refundedPence) : null;
  const code = ticketQrShown(status) ? doorCodeText(t.shortCode, ticketDoorCode) : null;
  return (
    <section className="dt-card" data-testid="tickets-card" data-state="tickets" data-ticket-status={status} style={ticketGreyed(status) ? { opacity: 0.6 } : undefined}>
      <div className="dt-card-top">
        {POSTPAY_TICKETS_TAB_ENABLED ? (
          <span className="dt-type" data-testid="tickets-card-type">
            {t.eventTitle ?? t.typeName}
            {doorDate(t.eventDate) ? <span data-testid="tickets-card-date" style={{ display: 'block', fontWeight: 400, fontSize: 13 }}>{doorDate(t.eventDate)}</span> : null}
          </span>
        ) : (
          <span className="dt-type" data-testid="tickets-card-type">{t.typeName}</span>
        )}
        {tag && <span className="dt-checked" data-testid="tickets-card-tag">{tag}</span>}
      </div>
      {reason || !t.qrToken ? (
        <div role="status" data-testid="tickets-card-status">
          {lines.map((l, i) => <p key={i} className="dt-state-line">{l}</p>)}
        </div>
      ) : (
        <button type="button" className="dt-qr" onClick={() => setDoor(true)} aria-label="Open the full-screen door view" data-testid="tickets-card-qr">
          <QrCode token={t.qrToken} />
        </button>
      )}
      {partRefund && <p className="dt-state-line" style={{ opacity: 0.75, fontSize: 12 }} data-testid="tickets-card-part-refund">{partRefund}</p>}
      {code && <DoorCodeLine code={code} checkedIn={t.checkedIn} testId="tickets-card-code" />}
      {n > 1 && (
        <div className="dt-steps">
          <button type="button" className="dt-icon-btn" onClick={() => setIndex((i) => stepTicket(i, -1, n))} aria-label="Previous ticket" data-testid="tickets-card-prev">
            <ChevronLeft aria-hidden="true" style={{ width: 20, height: 20 }} />
          </button>
          <span className="dt-count" aria-live="polite" data-testid="tickets-card-count">{ticketCountLine(at, n)}</span>
          <button type="button" className="dt-icon-btn" onClick={() => setIndex((i) => stepTicket(i, 1, n))} aria-label="Next ticket" data-testid="tickets-card-next">
            <ChevronRight aria-hidden="true" style={{ width: 20, height: 20 }} />
          </button>
        </div>
      )}
      {door && !reason && t.qrToken && <DoorView ticket={t} token={t.qrToken} code={code} onClose={() => setDoor(false)} />}
    </section>
  );
}

function DoorView({ ticket, token, code, onClose, poster = false }: { ticket: CardTicket; token: string; code: string | null; onClose: () => void; poster?: boolean }) {
  useEffect(() => {
    if (!poster) return;
    // Poster door view: focus moves to Close, and back to the small card when it closes.
    const back = document.activeElement as HTMLElement | null;
    document.querySelector<HTMLElement>('[data-testid="tickets-big-close"]')?.focus();
    return () => back?.focus();
  }, [poster]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  if (poster) {
    const short = shortDate(ticket.eventDate);
    return (
      <div className="dt-door-poster" role="dialog" aria-modal="true" aria-label="Door view" data-testid="tickets-door-view">
        <div className="dt-door-mid">
          <div className="dt-door-tk">
            <b>{ticket.eventTitle ?? ticket.typeName}</b>
            {short && <small data-testid="tickets-door-date">{short}</small>}
            <div className="dt-door-pqr"><QrCode token={token} /></div>
            <small>Show this at the door</small>
            {code && <DoorCodeLine code={code} checkedIn={ticket.checkedIn} testId="tickets-door-code" />}
          </div>
        </div>
        <button type="button" className="dt-door-go" onClick={onClose} aria-label="Close the door view" data-testid="tickets-big-close">Close</button>
      </div>
    );
  }
  const date = doorDate(ticket.eventDate);
  return (
    <div className="dt-door" role="dialog" aria-modal="true" aria-label="Door view" data-testid="tickets-door-view">
      <button type="button" className="dt-door-close" onClick={onClose} aria-label="Close the door view" data-testid="tickets-door-close">
        <X aria-hidden="true" style={{ width: 22, height: 22 }} />
      </button>
      {ticket.eventTitle && <p className="dt-door-title" data-testid="tickets-door-title">{ticket.eventTitle}</p>}
      {date && <p className="dt-door-date" data-testid="tickets-door-date">{date}</p>}
      <p className="dt-door-type">{ticket.typeName}</p>
      <div className="dt-door-qr"><QrCode token={token} /></div>
      {code && <DoorCodeLine code={code} checkedIn={ticket.checkedIn} testId="tickets-door-code" />}
    </div>
  );
}

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-12-19" -> "Sat 19 Dec"; null (no date) or any other text -> as given / null. */
function shortDate(date: string | null): string | null {
  if (!date) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return date;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return `${SHORT_DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${SHORT_MONTHS[d.getUTCMonth()]}`;
}

/** The small QR card (sign-up poster): one tap opens the existing full-screen DoorView, nothing to answer first. */
function MiniTicket({ ticket, testId }: { ticket: CardTicket; testId: string }) {
  const [door, setDoor] = useState(false);
  const token = ticket.qrToken;
  if (!token) return null;
  const date = shortDate(ticket.eventDate);
  const code = doorCodeText(ticket.shortCode, ticketDoorCode);
  return (
    <>
      <button type="button" className="dt-mini" onClick={() => setDoor(true)} data-testid={testId}>
        <span className="dt-mini-qr" aria-hidden="true"><QrCode token={token} /></span>
        <span className="dt-mini-text">
          <b>{ticket.eventTitle ?? ticket.typeName}</b>
          {date}
          <u>{POSTER_COPY.tapToShow}</u>
        </span>
      </button>
      {door && <DoorView ticket={ticket} token={token} code={code} onClose={() => setDoor(false)} poster />}
    </>
  );
}

function QuietCard({ title, line, testId, retry }: { title: string; line: string; testId: string; retry?: () => void }) {
  return (
    <>
      <section className="dt-quiet" data-testid="tickets-card" data-state={testId}>
        <b>{title}</b>
        {line && <small role="status">{line}</small>}
      </section>
      {retry && <button type="button" className="dt-quiet-btn" onClick={retry} data-testid="tickets-card-retry">{POSTER_COPY.retry}</button>}
    </>
  );
}

function SlowLoading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setSlow(true), 8000);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <section className="dt-quiet-load" data-testid="tickets-card" data-state={slow ? 'slow' : 'loading'} aria-busy="true">
      <div className="dt-skel" aria-hidden="true" />
      <p className="dt-state-line" role="status">{slow ? POSTER_COPY.slow : POSTER_COPY.loading}</p>
    </section>
  );
}

function MoreTickets({ others }: { others: CardTicket[] }) {
  const [open, setOpen] = useState(false);
  if (others.length === 0) return null;
  return (
    <>
      {!open && <button type="button" className="dt-more" onClick={() => setOpen(true)} data-testid="tickets-more">{moreTicketsLine(others.length)}</button>}
      {open && others.map((t) => <MiniTicket key={t.ticketId} ticket={t} testId={`tickets-mini-${t.ticketId}`} />)}
    </>
  );
}

/**
 * Sign-up poster, profile unfinished: the ticket area ABOVE the profile box. A buyer reaches the
 * QR in one tap. Order states that are not tickets (confirming, paid by email, failed) keep their
 * existing card.
 */
export function PosterTickets({ view, retry, copy }: { view: CardView; retry: () => void; copy: Copy }) {
  if (view.kind === 'loading') return <SlowLoading />;
  if (view.kind === 'none') return <QuietCard title={POSTER_COPY.none} line={POSTER_COPY.noneLine} testId="none" />;
  if (view.kind === 'qr_error') {
    const off = typeof navigator !== 'undefined' && navigator.onLine === false;
    return <QuietCard title={off ? POSTER_COPY.offline : copy.qrError} line={off ? POSTER_COPY.offlineLine : ''} testId="qr_error" retry={retry} />;
  }
  if (view.kind !== 'tickets') return <CardState view={view} retry={retry} copy={copy} />;
  const plan = posterPlan(view.tickets, (t) => ticketStatusAt({ date: t.eventDate, eventCancelled: t.eventCancelled, refunded: t.refunded, checkedIn: t.checkedIn }));
  if (plan.kind === 'quiet') return <QuietCard title={plan.title} line={plan.line} testId="quiet" />;
  return (
    <>
      <MiniTicket ticket={plan.first} testId="tickets-mini" />
      <MoreTickets others={plan.others} />
    </>
  );
}
