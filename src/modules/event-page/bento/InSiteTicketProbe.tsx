import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchPublicTicketTypes, liveOffers, publicTicketKeys, quietBarButton, siteBarState, type LiveOffer, type SiteBarState } from '@/modules/tickets/ticketCheckoutApi';

/**
 * TICKET_LEAD_IN_SITE probe. Lazy-loaded by EventStickyActionBar so the tickets module and
 * its wire stay out of the event page's first-load graph (chunk ratchet). Renders nothing;
 * reports whether the night on screen sells in-site. Same query key (series + night) as the
 * buy block: one fetch, and the bar and the block read the same v2 rows (S1a).
 * A query error reports `failed`, never `none`: `none` means a real answer with no tickets
 * (the how-to-pay bar may show only then).
 */
export type ProbeState = SiteBarState | 'failed';
export default function InSiteTicketProbe({ seriesId, occurrenceId, onResult }: { seriesId: string; occurrenceId: string | null; onResult: (seriesId: string, occurrenceId: string | null, state: ProbeState, quietLabel: string, offers: LiveOffer[]) => void }) {
  const { data: types, isPending, isError } = useQuery({
    queryKey: publicTicketKeys.types(seriesId, occurrenceId),
    queryFn: () => fetchPublicTicketTypes(seriesId, occurrenceId),
    staleTime: 30_000,
  });
  const state = siteBarState(types);
  const label = state === 'quiet' && types ? quietBarButton(types) : '';
  const offers = useMemo(() => (state === 'buy' ? liveOffers(types, occurrenceId) : []), [state, types, occurrenceId]);
  // Silent while the fetch is in flight: the bar shows a neutral placeholder, not her link, until this resolves.
  // The answer names its night, so the bar can tell a stale answer from this night's, and a
  // switch to a cached night with the same state still reports (the night is a dependency).
  useEffect(() => {
    if (!isPending) onResult(seriesId, occurrenceId, isError && !types ? 'failed' : state, label, offers);
  }, [isPending, isError, seriesId, occurrenceId, state, label, offers, onResult]);
  return null;
}
