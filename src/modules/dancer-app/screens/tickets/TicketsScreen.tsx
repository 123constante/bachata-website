import { Suspense } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronRight, Lock } from 'lucide-react';
import { ORGANISER_AREA_HOME_PATH } from '@/lib/accountRouting';
import { photoScreenHref } from '@/lib/authRouting';
import { BUYER_ONBOARDING_ENABLED } from '@/lib/buyerOnboardingFlag';
import { POSTPAY_TICKETS_TAB_ENABLED } from '@/lib/postpayTicketsTabFlag';
import { flags } from '@/lib/featureFlags';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { questionsHref } from '@/modules/setup-profile/questionOrder';
import { useProfileSheet } from '../../shell/profileSheet';
import { DANCER_HOME } from '../../shell/routes';
import { DANCER_LAYOUT_C_ENABLED } from '../home/layoutCFlag';
import { AccountLinkPanel } from './AccountLinkPanel';
const TicketsEmailEntry = lazyWithRetry(() => import('./TicketsEmailEntry'));
import PhotoNudgeCard from '../photo/PhotoNudgeCard';
import { CARD_COPY, POSTER_COPY } from './model';
import { TicketRoleCard } from './TicketRoleCard';
import { useThingsLeft, type ThingsLeft } from './useThingsLeft';
import { useTicketCard } from './useTicketCard';

// Lazy: the QR generator must never land on a first load (it rides with the card only).
const TicketCard = lazyWithRetry(() => import('./TicketCard'));
const PosterTickets = lazyWithRetry(() => import('./TicketCard').then((m) => ({ default: m.PosterTickets })));

export const FINISH_BAR = 'Finish your profile to unlock the rest';
const BOOKED_BAR = 'You\u2019re booked';
const BOOKED_PROCESSING = 'Confirming your booking\u2026';
export const ORGANISER_CARD = 'Set up your organiser page';

/**
 * Buyer onboarding B: the person picked Organiser in "What are you?" and has no organiser
 * page yet (other_roles has no 'organising'). The card is a link to the EXISTING organiser
 * flow, nothing else. `person` is null with the flag OFF, so it never shows then.
 */
export const showOrganiserCard = (person: { buyer_roles: readonly string[]; other_roles: readonly string[] } | null): boolean =>
  Boolean(person && person.buyer_roles.includes('organiser') && !person.other_roles.includes('organising'));

/**
 * /app/tickets (Option A, flags.publicTicketing). Top: the QR card. Under it: one slim
 * amber bar, only for an unfinished profile. The rest: a blurred, view-only picture of Home;
 * tapping it opens the same "What are you?" sheet. Fits 390x844 with no scroll.
 */
export default function TicketsScreen() {
  // Flag first: with ticketing off nothing below runs (no order read, the stored id kept).
  if (!flags.publicTicketing) return <Navigate to={DANCER_HOME} replace />;
  return flags.dancerSignupPoster ? <PosterTicketsBody /> : <TicketsBody left={null} />;
}

/** Sign-up poster on: what is still unanswered decides the box (and the small QR above it). View-only is asked nothing. */
function PosterTicketsBody() {
  const { viewOnly, incomplete } = useProfileSheet();
  const { search } = useLocation();
  const left = useThingsLeft(!viewOnly);
  // Layout C has no Tickets tab: with nothing left to answer Home carries the ticket card (the query, e.g. ?o=, kept).
  if (DANCER_LAYOUT_C_ENABLED && !viewOnly && !incomplete && left === null) return <Navigate to={`${DANCER_HOME}${search}`} replace />;
  return <TicketsBody left={left ?? null} />;
}

function TicketsBody({ left }: { left: ThingsLeft | null }) {
  const sheet = useProfileSheet();
  const { view, retry } = useTicketCard();
  const [params] = useSearchParams();
  // Sign-up poster: a buyer with an unanswered basic or must sees a small QR first, then the box. Flag OFF = the screen below.
  if (flags.dancerSignupPoster && (sheet.incomplete || left)) {
    return (
      <div className="dt-screen dt-poster" data-testid="tickets-screen" data-poster="on">
        <h1 className="sr-only">Tickets</h1>
        {POSTPAY_TICKETS_TAB_ENABLED && params.has('o') && <BookedBar kind={view.kind} title={view.kind === 'tickets' ? view.tickets[0]?.eventTitle ?? null : null} />}
        <Suspense fallback={<section className="dt-quiet-load" data-testid="tickets-card" data-state="loading"><div className="dt-skel" aria-hidden="true" /><p className="dt-state-line">{POSTER_COPY.loading}</p></section>}>
          <PosterTickets view={view} retry={retry} copy={CARD_COPY} />
        </Suspense>
        {(view.kind === 'tickets' || view.kind === 'none') && <TicketRoleCard />}
        {left && <ProfileBox left={left} ticket={view.kind === 'tickets'} />}
        {sheet.incomplete && POSTPAY_TICKETS_TAB_ENABLED && params.has('o') && <button type="button" className="dt-peek dt-peek-poster" onClick={sheet.open} aria-label="Home preview, locked: finish your profile to unlock" data-testid="tickets-home-peek">
          <span aria-hidden="true">{'\u{1F512}'} Home</span>
        </button>}
      </div>
    );
  }
  return (
    <div className="dt-screen" data-testid="tickets-screen">
      <h1 className="sr-only">Tickets</h1>
      {POSTPAY_TICKETS_TAB_ENABLED && params.has('o') && <BookedBar kind={view.kind} title={view.kind === 'tickets' ? view.tickets[0]?.eventTitle ?? null : null} />}
      <Suspense fallback={<section className="dt-card dt-card-state" data-testid="tickets-card" data-state="loading"><p className="dt-state-line">{CARD_COPY.loading}</p></section>}>
        <TicketCard view={view} retry={retry} copy={CARD_COPY} />
      </Suspense>
      {showOrganiserCard(sheet.person) && (
        <Link to={ORGANISER_AREA_HOME_PATH} className="dt-org-card" data-testid="tickets-organiser-card">
          <span>{ORGANISER_CARD}</span>
          <ChevronRight aria-hidden="true" style={{ width: 16, height: 16 }} />
        </Link>
      )}
      {/* Duplicate-account linking: build flag first (no RPC at all when off), then the DB flag inside. */}
      {BUYER_ONBOARDING_ENABLED && !POSTPAY_TICKETS_TAB_ENABLED && (flags.severalEmails ? <Suspense fallback={null}><TicketsEmailEntry onLinked={retry} orderInView={params.has('o')} /></Suspense> : <AccountLinkPanel onLinked={retry} orderInView={params.has('o')} />)}
      {sheet.incomplete && (
        <div className="dt-bar" data-testid="tickets-finish-bar">
          <span className="dt-bar-text">{FINISH_BAR}</span>
          <button type="button" className="dt-btn dt-btn-small" onClick={sheet.open} data-testid="tickets-finish-start">Start</button>
        </div>
      )}
      {sheet.incomplete && (
        <button type="button" className="dt-peek" onClick={sheet.open} aria-label="Home preview, locked: finish your profile to unlock" data-testid="tickets-home-peek">
          <span className="dt-blur" aria-hidden="true">
            <span className="dt-peek-line dt-w60" />
            <span className="dt-peek-grid"><span /><span /><span /></span>
            <span className="dt-peek-line dt-w80" />
            <span className="dt-peek-line dt-w40" />
            <span className="dt-peek-grid"><span /><span /><span /></span>
          </span>
          <span className="dt-peek-lock" aria-hidden="true"><Lock style={{ width: 16, height: 16 }} /> Home</span>
        </button>
      )}
    </div>
  );
}

/**
 * Sign-up poster box: how many things are left and the next question. Start opens the questions and comes
 * back to this page; no question is asked here. Also used by the My tickets page. Only the photo missing: the one
 * "Add your photo" card instead (no "Not now" here); a save lands on Home, Back returns to these tickets.
 */
export function ProfileBox({ left, ticket = false }: { left: ThingsLeft; /** A ticket is on the page: only then may the box say it is ready. */ ticket?: boolean }) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const here = `${pathname}${search}`;
  if (left.kind === 'photo') return <PhotoNudgeCard to={photoScreenHref(DANCER_HOME, here)} flush />;
  return (
    <div className="dt-join" data-testid="tickets-profile-box">
      <h2 className="dt-join-title">{ticket ? 'Your ticket is ready' : left.left === 1 ? '1 thing left' : `${left.left} things left`}</h2>
      <p className="dt-join-body">{ticket ? <>Finish your dancer profile ({left.left === 1 ? '1 quick question' : `${left.left} quick questions`}).</> : left.next}</p>
      <button type="button" className="dt-go" onClick={() => navigate(questionsHref(here))} data-testid="tickets-profile-start">{POSTER_COPY.start}</button>
    </div>
  );
}

/** Spec A, top bar: "You're booked" once tickets are in; spinner + wait line while the order is still confirming. */
function BookedBar({ kind, title }: { kind: string; title: string | null }) {
  if (kind === 'tickets' || kind === 'paid_email') {
    return (
      <div className="dt-bar" role="status" data-testid="tickets-booked-bar" data-state="booked">
        <span className="dt-bar-text">{BOOKED_BAR}{title ? ` \u2014 ${title}` : ''}</span>
      </div>
    );
  }
  if (kind === 'pending' || kind === 'processing' || kind === 'loading') {
    return (
      <div className="dt-bar" role="status" aria-busy="true" data-testid="tickets-booked-bar" data-state="processing">
        <span className="dt-spin" aria-hidden="true" />
        <span className="dt-bar-text">{BOOKED_PROCESSING}</span>
      </div>
    );
  }
  return null;
}
