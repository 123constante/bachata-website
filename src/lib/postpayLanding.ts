import { BUYER_ONBOARDING_ENABLED } from '@/lib/buyerOnboardingFlag';
import { POSTPAY_TICKETS_TAB_ENABLED } from '@/lib/postpayTicketsTabFlag';

// Local copies: the tickets module (the caller) may not import from dancer-app
// (check-dancer-area-isolation rule c), so this file lives in src/lib, shared by both sides.
const DANCER_TICKETS = '/app/tickets';
const APP_HOME_PATH = '/app/home';

/**
 * THE one place that decides where a signed-in buyer lands after paying (or after a free order).
 * Any change to where buyers land goes HERE, not in TicketThanksPage.
 *
 * This is only the first hop. The rest of the chain, which can move the buyer on again:
 *  - LAYOUT_C_REDIRECTS (shell/routes.ts) sends EVERY non-view-only visitor from tickets to home while
 *    Layout C is on; view-only buyers stay on /app/tickets.
 *  - Without Layout C, DancerAppRoutes.tsx (~l.83) hops home -> tickets when buyer onboarding is on,
 *    the teaser is off and `?o=` is present.
 *  - ScreenOrTeaser (DancerAppRoutes.tsx) decides screen vs teaser once the dancer area gate answers.
 * Buyer onboarding ON and the Tickets-tab flag OFF: Home (the order card with the QR shows there).
 * Otherwise: the Tickets tab. `?o=<id>` always rides along; `&free=1` for a free order.
 */
export function postpayLandingPath({ orderId, free }: { orderId: string; free: boolean }): string {
  const q = new URLSearchParams({ o: orderId });
  if (free) q.set('free', '1');
  const base = BUYER_ONBOARDING_ENABLED && !POSTPAY_TICKETS_TAB_ENABLED ? APP_HOME_PATH : DANCER_TICKETS;
  return `${base}?${q.toString()}`;
}
