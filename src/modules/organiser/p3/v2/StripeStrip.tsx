import { Link } from 'react-router-dom';
import { flags } from '@/lib/featureFlags';
import type { EventWorkspace } from '../../events/eventModel';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { effectiveRole } from '../../shared/effectiveRole';
import { withReturnTo } from '../../flows/doneState';
import { canSetUpPayouts } from '../../tickets/ticketModel';
import { useP3Home } from '../data/useP3Data';
import { P3_PATHS } from '../shell/paths';
import { organiserOfSeries, useSeriesTypes, useStripe } from '../tickets/data';
import { P3_TICKET_PATHS } from '../tickets/paths';
import { allNightsCancelled } from './eventStatusModel';
import './eventShell.css';

/**
 * The red "Stripe needs more from you" strip above the event page (flag organiserMatchEventPage).
 * A paid ticket is on sale but Stripe is not connected: checkout refuses it (organiser_not_onboarded), so say so.
 * Owner, or an admin (who counts as owner). A manager, or any viewer who fails a rule, runs no Stripe or ticket-type read.
 */
export function StripeStrip({ ws, every }: { ws: EventWorkspace; every: boolean }) {
  const { data: home } = useP3Home();
  const found = organiserOfSeries(home, ws.series.id);
  const { isAdmin } = useIsAdmin();
  const pageId = found?.org.id ?? (isAdmin ? ws.organiserIds[0] : undefined);
  const lifecycle = ws.series.lifecycle_status;
  const eligible =
    flags.organiserTicketing &&
    !!pageId &&
    canSetUpPayouts(effectiveRole({ isAdmin }, found?.org.role)) &&
    (lifecycle === 'live' || lifecycle === 'paused') &&
    !every &&
    !allNightsCancelled(ws.dates);
  const orgId = eligible ? pageId : undefined;
  const stripe = useStripe(orgId);
  const types = useSeriesTypes(orgId, ws.series.id, true, eligible);
  if (!eligible) return null;
  if (stripe.state === null || stripe.state === 'connected') return null;
  if (!types.isSuccess || !types.data?.some((t) => t.status === 'on_sale' && t.pricePence > 0)) return null;
  return (
    <div className="evs-stripe" data-testid="evs-stripe" role="alert">
      <div className="evs-stripe-title">Stripe needs more from you</div>
      <p className="evs-stripe-text">Paid tickets are off until you give Stripe what it asks for.</p>
      {/* Get paid opens the viewer's own pages only: for an admin who does not run this one it would show the wrong account. */}
      {found && <Link
        className="evs-stripe-btn"
        data-testid="evs-stripe-open"
        to={withReturnTo(P3_TICKET_PATHS.getPaid(found.org.id), `${P3_PATHS.events}/${ws.series.id}`)}
      >
        Open Stripe
      </Link>}
    </div>
  );
}
