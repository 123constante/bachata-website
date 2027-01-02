import { closedWord } from '@/modules/tickets/ticketBars';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Navigation, Ticket, CalendarPlus, Share2 } from 'lucide-react';
import { recordEventLinkClick } from '@/lib/eventLinkClicks';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { flags } from '@/lib/featureFlags';
import { shareEvent } from '@/modules/event-page/bento/utils/eventActions';
import { primaryKind, type PrimaryKind } from '@/modules/event-page/bento/primaryKind';
import { PayBar } from '@/modules/event-page/bento/PayBar';
import type { ProbeState } from '@/modules/event-page/bento/InSiteTicketProbe';

// Lazy so the tickets module stays out of the event page's first load.
import type { LiveOffer } from '@/modules/tickets/ticketCheckoutApi';
const InSiteTicketProbe = lazyWithRetry(() => import('@/modules/event-page/bento/InSiteTicketProbe'));

type EventStickyActionBarProps = {
  /** Computer drawing: the side panel the bar renders into. */
  panel?: HTMLElement | null;
  eventId: string | null;
  /** The night on screen; the in-site probe reads that night's ticket types (S1a). */
  occurrenceId?: string | null;
  /** Maps target for "Get directions". When null, the button is hidden. */
  directionsUrl: string | null;
  /** External ticket page. When null, the Tickets button is hidden. */
  ticketUrl: string | null;
  /** True when the page may offer in-site tickets (flag on, bookable night). The bar then
   *  reads the series' ticket types itself; false never fetches. */
  inSiteTicketing?: boolean;
  /** Tells the page whether our Buy is live for this night (JSON-LD offer URL follows it). */
  onTicketingLive?: (live: boolean, occurrenceId: string | null, offers: LiveOffer[]) => void;
  /** Opens the Tickets page (replaces scrolling to the inline block). */
  onOpenTickets?: () => void;
  /** Title used for the native share sheet / fallback text. */
  shareTitle: string;
  /** Secondary line for the share sheet (date + venue). */
  shareSubtitle: string | null;
  /** The night the shared link opens (B31). */
  shareNight?: string | null;
  /** When false the calendar button is hidden (no usable start date). */
  canAddToCalendar: boolean;
  /** Opens the AddToCalendarChooser drawer (state owned by BentoPage). */
  onAddToCalendar: () => void;
  /** Override the primary CTA colour (hex). Defaults to yellow when omitted. */
  accentColor?: string;
  /** TICKET_FESTIVAL_IN_SITE: true while the probe has not answered for this night (the page
   *  hides the organiser's link in its own CTAs in that window, as this bar does). */
  onTicketingPending?: (pending: boolean, occurrenceId: string | null) => void;
  /** The event has "Pay at the door" ticked: a plain Sold out then reads as sold out online (flag waysInV2). */
  doorToo?: boolean;
  /** Called when the big button's kind changes (flag eventSheetBar: the page hides its small Directions). */
  onPrimaryKind?: (k: PrimaryKind) => void;
  /** 'block' = one edge-to-edge one-word block stuck to the bottom (event page only). Default = the classic pill bar (FestivalDetail). */
  variant?: 'default' | 'block';
  /** How-to-pay words for the orange bar (block variant). Opt-in: default null, so FestivalDetail is unchanged.
   *  Shown only when there is no ticket link and the probe gave a real `none` (or in-site ticketing is off). */
  payWords?: string | null;
  /** Words on her-link button. */
  ticketLabel?: string;
  /** A course to book first with no link: a button to the organiser's contact stands in for the pay words. */
  onAsk?: () => void;
};

const SOURCE = 'bento_action_bar';

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Ghost styling shared by the secondary Directions button and the two icon
// buttons. Translucent raised surface with a hairline border, matching the
// bento palette tokens used across the rest of the page.
const GHOST_STYLE: React.CSSProperties = {
  background: 'hsl(var(--bento-surface-raised))',
  color: 'hsl(var(--bento-fg))',
  border: '1px solid hsl(var(--bento-fg-muted) / 0.25)',
};

// Primary CTA fills. Tickets is the headline action (yellow); when there is no
// ticket link, Directions inherits the primary slot with the warmer gold fill.
const YELLOW_PRIMARY: React.CSSProperties = {
  background: 'linear-gradient(180deg, #FFD64B, #FFB200)',
  color: '#3A2603',
  boxShadow: '0 10px 26px -10px rgba(255, 190, 40, 0.6)',
};
const GOLD_PRIMARY: React.CSSProperties = {
  background: 'linear-gradient(180deg, #FFC24B, #FF7A2F)',
  color: '#3A1503',
  boxShadow: '0 10px 26px -10px rgba(255, 140, 60, 0.6)',
};

const PRIMARY_CLASS =
  'flex h-[48px] flex-1 items-center justify-center gap-2 rounded-full text-[14px] font-bold tracking-[0.01em]';
const SECONDARY_CLASS =
  'flex h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-semibold';
const ICON_CLASS = 'flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full';

/**
 * Sticky bottom action bar for the bento event page.
 *
 * Recreates the "03 The Night" CTA row from the El Grande mockups. Tickets is
 * the headline action -- the big yellow button -- with Directions, Add-to-
 * calendar and Share alongside. Replaces the standalone floating "Get Tickets"
 * pill so dancers get one consolidated bar.
 *
 * When the event has no ticket link, Directions is promoted into the primary
 * slot (gold) so the bar always leads with a real call to action.
 *
 * Fixed to the bottom edge with a gradient fade so scrolling content
 * dissolves beneath it. Rendered via a body portal to escape framer-motion
 * transform ancestors (same reason as the old StickyTicketButton).
 */
const PROBE_TIMEOUT_MS = 4000;
const NO_OFFERS: LiveOffer[] = [];

type SiteBarStateLite = 'buy' | 'quiet' | 'none';
// `failed` (query error) and `timeout` (no answer in 4s) are their own states, never a `none`.
type ProbeAnswer = { key: string; state: ProbeState | 'timeout'; label: string; timedOut: boolean; offers: LiveOffer[] };
/** The night a probe answer is about (series + night). */
function probeNightKey(seriesId: string | null, occurrenceId: string | null): string {
  return `${seriesId ?? ''}|${occurrenceId ?? ''}`;
}

export const EventStickyActionBar = ({
  eventId,
  occurrenceId = null,
  directionsUrl,
  ticketUrl,
  inSiteTicketing = false,
  onOpenTickets,
  onTicketingLive,
  shareTitle,
  shareSubtitle,
  shareNight,
  canAddToCalendar,
  onAddToCalendar,
  accentColor,
  onTicketingPending,
  doorToo = false,
  onPrimaryKind,
  variant = 'default',
  payWords = null,
  ticketLabel = 'TICKETS',
  onAsk,
  panel = null,
}: EventStickyActionBarProps) => {
  // This bar renders via a body portal (client-only) and, unlike the modals, is
  // shown unconditionally — so under SSR it must render nothing until mounted, or
  // the server (null) and the first client render (the portal) structurally
  // disagree and blow up hydration for the whole event page (React #418). Mount
  // the portal only after hydration.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // TICKET_LEAD_IN_SITE: same query key as the buy block, so one fetch serves both.
  // Every probe fact is stored WITH the night it is about (fix2 1c): a night switch makes the
  // stored answer stale at once, so the new night starts pending and never inherits the
  // previous night's live flag, quiet label or timeout. Nothing else in this bar is per night.
  const nightKey = probeNightKey(eventId, occurrenceId);
  // One answer per night, so an answer about another night can never overwrite this one's.
  const [answers, setAnswers] = useState<Record<string, ProbeAnswer>>({});
  // Read through a ref so the callback keeps one identity (the probe's effect depends on it).
  const hasLinkRef = useRef(!!ticketUrl);
  hasLinkRef.current = !!ticketUrl;
  const onProbe = useCallback((seriesId: string, night: string | null, st: ProbeState, label: string, offers: LiveOffer[]) => {
    const key = probeNightKey(seriesId, night);
    // After the timeout her link stays for this night: a late answer never swaps it (fix2 1b).
    // With no link there is nothing to swap, so a late answer is taken (the pay bar can then show).
    setAnswers((prev) => (prev[key]?.timedOut && hasLinkRef.current ? prev : { ...prev, [key]: { key, state: st, label, timedOut: false, offers } }));
  }, []);
  const current = answers[nightKey] ?? null;
  // If the probe never answers (chunk or network failure) her link must not stay hidden forever.
  useEffect(() => {
    if (!inSiteTicketing || !eventId || current) return;
    const t = setTimeout(() => {
      setAnswers((prev) => (prev[nightKey] ? prev : { ...prev, [nightKey]: { key: nightKey, state: 'timeout', label: '', timedOut: true, offers: [] } }));
    }, PROBE_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [inSiteTicketing, eventId, nightKey, current]);
  const barState: SiteBarStateLite = current?.state === 'buy' || current?.state === 'quiet' ? current.state : 'none';
  const baseLabel = current?.label || 'Sold out';
  const quietLabel = baseLabel === 'Closed'
    ? closedWord(!!doorToo)
    : flags.waysInV2 && doorToo && baseLabel === 'Sold out' ? 'Sold out online. Pay at the door.' : baseLabel;
  const live = inSiteTicketing && !!eventId && barState === 'buy';
  useEffect(() => {
    onTicketingLive?.(live, occurrenceId, live ? (current?.offers ?? NO_OFFERS) : NO_OFFERS);
  }, [onTicketingLive, live, occurrenceId, current]);
  const inSite = live;
  const quiet = inSiteTicketing && !!eventId && barState === 'quiet';
  // In-site ticketing is possible but the probe has not answered for THIS night: show neither
  // her link nor a primary action (a same-height placeholder), so her link never flashes and
  // then vanishes. Once the night resolved (any state, or timed out) this is false (fix2 1a).
  const pending = inSiteTicketing && !!eventId && !current;
  useEffect(() => {
    onTicketingPending?.(pending, occurrenceId);
  }, [onTicketingPending, pending, occurrenceId]);
  // The pay bar needs a real answer: in-site ticketing impossible, or the probe said `none` for this night.
  // Failed or timed out: no pay bar (we do not know the night has no tickets).
  const payAllowed = !inSiteTicketing || !eventId || current?.state === 'none';
  const kind = primaryKind({ inSite, quiet, quietLabel, pending, ticketUrl, payWords: payAllowed ? payWords : null, directionsUrl });
  useEffect(() => {
    onPrimaryKind?.(kind);
  }, [onPrimaryKind, kind]);
  // Flag eventSheetBar: one big button only; no button at all (and no bar element) when there is none.
  const oneButton = flags.eventSheetBar;
  if (!mounted || typeof document === 'undefined') return null;

  // Tickets owns the primary slot whenever a link exists; otherwise Directions
  // is promoted so the bar never leads with a mere icon.
  // When the event sells in-site, the in-site buy action leads and the external link
  // is hidden (TICKET_LEAD_IN_SITE): ours is the only way in. It returns when the night is
  // sold out, closed or not yet open (quiet).
  const directionsIsPrimary = kind === 'directions';

  const ticketPrimaryStyle: React.CSSProperties = accentColor
    ? {
        background: accentColor,
        color: '#000',
        boxShadow: `0 10px 26px -10px ${hexToRgba(accentColor, 0.6)}`,
      }
    : YELLOW_PRIMARY;

  const handleDirections = () => {
    if (!directionsUrl) return;
    recordEventLinkClick({
      eventId,
      linkType: 'other',
      targetUrl: directionsUrl,
      source: `${SOURCE}:directions`,
    });
  };

  const handleTicket = () => {
    if (!ticketUrl) return;
    recordEventLinkClick({
      eventId,
      linkType: 'ticket',
      targetUrl: ticketUrl,
      source: `${SOURCE}:ticket`,
    });
  };

  const handleBuyInSite = () => {
    if (onOpenTickets) {
      onOpenTickets();
      return;
    }
    const el = document.getElementById('tickets');
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleShare = () => {
    void shareEvent({ eventId, title: shareTitle, subtitle: shareSubtitle, night: shareNight, source: SOURCE });
  };

  if (variant === 'block') {
    const probe = inSiteTicketing && eventId ? (
      <Suspense fallback={null}>
        <InSiteTicketProbe seriesId={eventId} occurrenceId={occurrenceId} onResult={onProbe} />
      </Suspense>
    ) : null;
    // Ended, cancelled, paused (nothing to offer): no block at all.
    if (kind === 'none') return createPortal(<>{probe}</>, document.body);
    // How to pay: words only, its own approved bar (PayBar portals itself); the probe stays mounted.
    if (kind === 'pay' && !onAsk) return <>{createPortal(<>{probe}</>, document.body)}<PayBar words={payWords} panel={panel} /></>;
    const BLOCK_BASE: React.CSSProperties = {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '100%',
      height: 'calc(58px + env(safe-area-inset-bottom))',
      paddingBottom: 'env(safe-area-inset-bottom)',
      paddingLeft: 8,
      paddingRight: 8,
      border: 0,
      borderRadius: 0,
      fontFamily: 'Roboto, system-ui, sans-serif',
      fontWeight: 800,
      fontSize: 15,
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      textDecoration: 'none',
      whiteSpace: 'nowrap',
    };
    const GO: React.CSSProperties = { ...BLOCK_BASE, background: '#ffc21f', color: '#2c1d02', cursor: 'pointer' };
    const QUIET: React.CSSProperties = { ...BLOCK_BASE, background: '#243b36', color: '#d8ccb0', cursor: 'default' };
    // Long words ("Sold out online. Pay at the door.") must stay on one line at 390 wide.
    const longWords = quietLabel.length > 16;
    const QUIET_FIT: React.CSSProperties = longWords ? { ...QUIET, fontSize: 13, letterSpacing: '0.02em' } : QUIET;
    return createPortal(
      <>
        {probe}
        <div
          className="pointer-events-none fixed inset-x-0 bottom-0 z-40"
          data-sticky-action-bar="always"
          data-variant="block"
        >
          <div className="mx-auto w-full max-w-[430px]">
            {quiet && ticketUrl && (
              <div className="pointer-events-auto flex min-h-[44px] items-center justify-center" style={{ background: 'hsl(var(--bento-surface))' }}>
                <a
                  href={ticketUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleTicket}
                  data-testid="tickets-elsewhere"
                  className="underline"
                  style={{ color: 'hsl(var(--bento-fg-muted))', fontSize: 13 }}
                >
                  Tickets elsewhere
                </a>
              </div>
            )}
            <div className="pointer-events-auto">
              {kind === 'pay' && onAsk && (
                <button type="button" onClick={onAsk} data-testid="ask-to-book" data-primary="true" style={{ ...GO, fontSize: 14 }}>
                  Ask the organiser to book
                </button>
              )}
              {kind === 'buy' && (
                <button type="button" onClick={handleBuyInSite} data-testid="buy-in-site" data-primary="true" style={GO}>
                  TICKETS
                </button>
              )}
              {kind === 'ticket-link' && ticketUrl && (
                <a href={ticketUrl} target="_blank" rel="noopener noreferrer" onClick={handleTicket} data-primary="true" style={GO}>
                  {ticketLabel}
                </a>
              )}
              {kind === 'directions' && directionsUrl && (
                <a href={directionsUrl} target="_blank" rel="noopener noreferrer" onClick={handleDirections} data-primary="true" style={GO}>
                  DIRECTIONS
                </a>
              )}
              {kind === 'choose-night' && (
                <button
                  type="button"
                  onClick={() => onOpenTickets?.()}
                  disabled={!onOpenTickets}
                  data-testid="buy-choose-night"
                  style={QUIET_FIT}
                >
                  {quietLabel}
                </button>
              )}
              {kind === 'quiet' && (
                <button type="button" disabled data-testid="buy-quiet" style={QUIET_FIT}>
                  {quietLabel}
                </button>
              )}
              {kind === 'pending' && (
                <div aria-hidden="true" data-testid="buy-pending" style={{ ...BLOCK_BASE, background: '#243b36', opacity: 0.6 }} />
              )}
            </div>
          </div>
        </div>
      </>,
      panel ?? document.body,
    );
  }

  if (oneButton && kind === 'none') {
    return createPortal(
      <>
        {inSiteTicketing && eventId && (
          <Suspense fallback={null}>
            <InSiteTicketProbe seriesId={eventId} occurrenceId={occurrenceId} onResult={onProbe} />
          </Suspense>
        )}
      </>,
      document.body,
    );
  }

  return createPortal(
    <>
    {inSiteTicketing && eventId && (
      <Suspense fallback={null}>
        <InSiteTicketProbe seriesId={eventId} occurrenceId={occurrenceId} onResult={onProbe} />
      </Suspense>
    )}
    <div
      className="pointer-events-none fixed inset-x-0 z-40"
      // GlobalFooter clearance: index.css adds bottom padding to .site-footer
      // while any [data-sticky-action-bar] is mounted.
      data-sticky-action-bar="always"
      style={{ bottom: 'env(safe-area-inset-bottom)' }}
    >
      <div
        className="mx-auto w-full max-w-[430px] px-3 pb-2 pt-7"
        style={{
          background:
            'linear-gradient(180deg, hsl(var(--bento-surface) / 0) 0%, hsl(var(--bento-surface) / 0.94) 30%)',
        }}
      >
        {quiet && ticketUrl && (
          <div className="pointer-events-auto mb-1 text-center">
            <a
              href={ticketUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleTicket}
              data-testid="tickets-elsewhere"
              className="inline-block px-2 py-1 text-[12px] underline"
              style={{ color: 'hsl(var(--bento-fg-muted))' }}
            >
              Tickets elsewhere
            </a>
          </div>
        )}
        <div className="pointer-events-auto flex items-center gap-2">
          {kind === 'buy' && (
            <button
              type="button"
              onClick={handleBuyInSite}
              data-testid="buy-in-site"
              className={PRIMARY_CLASS}
              data-primary="true"
              style={ticketPrimaryStyle}
            >
              <Ticket className="h-[17px] w-[17px]" strokeWidth={2.2} />
              Buy tickets
            </button>
          )}

          {kind === 'choose-night' ? (
            // A per-night ticket and no night on screen: open the Tickets page, which lists the
            // nights (the Dates tile only exists for courses, so it is never the target).
            <button
              type="button"
              onClick={() => onOpenTickets?.()}
              // Without a Tickets page to open there is nowhere to choose a night: say so, do not pretend.
              disabled={!onOpenTickets}
              title={onOpenTickets ? undefined : 'Tickets cannot be bought on this page'}
              data-testid="buy-choose-night"
              className={PRIMARY_CLASS}
              style={{ background: '#243B36', color: '#FFFFFF', border: '1.5px solid var(--bento-hairline)', boxShadow: 'none' }}
            >
              <Ticket className="h-[17px] w-[17px]" strokeWidth={2.2} />
              {quietLabel}
            </button>
          ) : kind === 'quiet' && (
            <button
              type="button"
              disabled
              data-testid="buy-quiet"
              className={PRIMARY_CLASS}
              style={{ background: '#243B36', color: '#D8CCB0', border: '1.5px solid var(--bento-hairline)', opacity: 0.85, boxShadow: 'none' }}
            >
              <Ticket className="h-[17px] w-[17px]" strokeWidth={2.2} />
              {quietLabel}
            </button>
          )}

          {kind === 'pending' && (
            <div
              aria-hidden="true"
              data-testid="buy-pending"
              className={PRIMARY_CLASS}
              style={{ background: '#243B36', border: '1.5px solid var(--bento-hairline)', boxShadow: 'none', opacity: 0.6 }}
            />
          )}

          {kind === 'ticket-link' && ticketUrl && (
            <a
              href={ticketUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleTicket}
              className={PRIMARY_CLASS}
              data-primary="true"
              style={ticketPrimaryStyle}
            >
              <Ticket className="h-[17px] w-[17px]" strokeWidth={2.2} />
              Get Tickets
            </a>
          )}

          {directionsUrl && (!oneButton || directionsIsPrimary) && (
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleDirections}
              className={directionsIsPrimary ? PRIMARY_CLASS : SECONDARY_CLASS}
              data-primary={directionsIsPrimary ? 'true' : undefined}
              style={directionsIsPrimary ? GOLD_PRIMARY : GHOST_STYLE}
            >
              <Navigation className="h-[17px] w-[17px]" strokeWidth={2.2} />
              {directionsIsPrimary ? 'Get directions' : 'Directions'}
            </a>
          )}

          {!oneButton && canAddToCalendar && (
            <button
              type="button"
              onClick={onAddToCalendar}
              aria-label="Add to calendar"
              className={ICON_CLASS}
              style={GHOST_STYLE}
            >
              <CalendarPlus className="h-[18px] w-[18px]" strokeWidth={2.2} />
            </button>
          )}

          {!oneButton && (
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share"
            className={ICON_CLASS}
            style={GHOST_STYLE}
          >
            <Share2 className="h-[18px] w-[18px]" strokeWidth={2.2} />
          </button>
          )}
        </div>
      </div>
    </div>
    </>,
    panel ?? document.body,
  );
};
