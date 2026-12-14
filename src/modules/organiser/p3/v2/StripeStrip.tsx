import { Link } from 'react-router-dom';
import { flags } from '@/lib/featureFlags';
import type { EventWorkspace } from '../../events/eventModel';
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
 * Owner only. A manager, or any viewer who fails a rule, runs no Stripe or ticket-type read.
 */
export function StripeStrip({ ws, every }: { ws: EventWorkspace; every: boolean }) {
  const { data: home } = useP3Home();
  const found = organiserOfSeries(home, ws.series.id);
  const lifecycle = ws.series.lifecycle_status;
  const eligible =
    flags.organiserTicketing &&
    !!found &&
    canSetUpPayouts(found.org.role) &&
    (lifecycle === 'live' || lifecycle === 'paused') &&
    !every &&
    !allNightsCancelled(ws.dates);
  const orgId = eligible ? found?.org.id : undefined;
  const stripe = useStripe(orgId);
  const types = useSeriesTypes(orgId, ws.series.id, true, eligible);
  if (!eligible || !found) return null;
  if (stripe.state === null || stripe.state === 'connected') return null;
  if (!types.isSuccess || !types.data?.some((t) => t.status === 'on_sale' && t.pricePence > 0)) return null;
  return (
    <div className="evs-stripe" data-testid="evs-stripe" role="alert">
      <div className="evs-stripe-title">Stripe needs more from you</div>
      <p className="evs-stripe-text">Paid tickets are off until you give Stripe what it asks for.</p>
      <Link
        className="evs-stripe-btn"
        data-testid="evs-stripe-open"
        to={withReturnTo(P3_TICKET_PATHS.getPaid(found.org.id), `${P3_PATHS.events}/${ws.series.id}`)}
      >
        Open Stripe
      </Link>
    </div>
  );
}
