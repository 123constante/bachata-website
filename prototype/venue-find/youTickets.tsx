import { Route } from 'react-router-dom';
import { flags } from '@/lib/featureFlags';
import type { SeatKind } from '@/modules/organiser/shared/ownership';
import { TICKETS_INTERIM_LINE, ticketsRow } from '@/modules/organiser/shared/teamRules';
import { GetPaidRow, GetPaidScreen } from '@/modules/organiser/p3/tickets/GetPaid';
import { payingOrganiser, useP3Home, useStripe } from '@/modules/organiser/p3/tickets/data';
import { getPaidRowTag } from '@/modules/organiser/p3/tickets/model';
import { P3_TICKET_PATHS } from '@/modules/organiser/p3/tickets/paths';

/*
 * W-T x W4a MERGE POINT. The ONLY place the You tab knows about ticketing: the W4a You hub
 * mounts <YouTicketsRow /> (the Get paid row) and P3Routes mounts youGetPaidRoute(); both are
 * behind flags.organiserTicketing, and the you/get-paid route stays a sibling of the hub.
 */
export function YouTicketsRow({ seatKind = null }: { seatKind?: SeatKind | null }) {
  const interim = ticketsRow(seatKind) === 'line';
  return (
    <>
      {flags.organiserTicketing && interim && <p className="p3-row-s" data-testid="you-tickets-interim">{TICKETS_INTERIM_LINE}</p>}
      {!interim && <>{flags.organiserTicketing && <GetPaidRow />}</>}
    </>
  );
}

/**
 * The same facts as <YouTicketsRow />, as data: the You screen (Weekly layout) draws Get paid as a
 * chip plus a line, so it needs the link and the Stripe words, not the row. `interim` is the line
 * shown instead; `to` is null when there is no Get paid for this person.
 */
export function useYouGetPaid(seatKind: SeatKind | null = null): { interim: string | null; to: string | null; tag: string | null } {
  const interim = ticketsRow(seatKind) === 'line';
  const home = useP3Home();
  const org = flags.organiserTicketing && !interim ? payingOrganiser(home.data, null) : null;
  const { state } = useStripe(org?.id);
  return {
    interim: flags.organiserTicketing && interim ? TICKETS_INTERIM_LINE : null,
    to: org ? P3_TICKET_PATHS.getPaid(org.id) : null,
    tag: org ? getPaidRowTag(state)?.label ?? null : null,
  };
}

export const youGetPaidRoute = () => (
  <>{flags.organiserTicketing && <Route path="you/get-paid" element={<GetPaidScreen />} />}</>
);
