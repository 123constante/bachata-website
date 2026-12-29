import { Suspense, useMemo } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useSeo, buildSeoForRoute } from '@/lib/seo';
import { fetchPublicVenuesList } from '@/services/venuePublicService';
import { useLondonToday } from '@/hooks/useLondonToday';
import { resolvePageCity, type PageCity } from '@/lib/pageCity';
import { useCity } from '@/contexts/CityContext';
import { buildCityPath } from '@/lib/cityPath';
import { flags } from '@/lib/featureFlags';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { peopleChipRows } from '@/modules/people-directory/PeopleChips';
import { rowsForCity } from '@/components/listing/EmptyCityNote';
import { listingSourceUrl } from '@/components/listingSourceUrl';
import { VenuesScreen, type VenueLink } from '@/modules/venues-list/VenuesScreen';
import { venueFaces } from '@/modules/venues-list/venueFaces';

// Loaded on the "Tell us" tap, the same way EmptyCityNote loads it.
const ListingRequestForm = lazyWithRetry(() =>
  import('@/components/ComingSoonGate').then((m) => ({ default: m.ListingRequestForm })),
);

/** The big directory cards; the rest of the People and places row are the small links under them. */
const CARD_IDS = ['dancers', 'djs', 'organisers'];

/** city: the server route names it (/venues is London's own address). Without it: the /city/:slug URL, else the visitor's stored city. */
const Venues = ({ city: routeCity }: { city?: PageCity }) => {
  const { slug: urlSlug } = useParams<{ slug?: string }>();
  const { citySlug } = useCity();
  const { pathname } = useLocation();
  const city = routeCity ?? resolvePageCity(urlSlug ?? citySlug);
  const { data, isFetching, refetch } = useQuery({
    queryKey: ['venues-directory'],
    queryFn: fetchPublicVenuesList,
    staleTime: 5 * 60 * 1000,
  });
  // Re-derives "Tonight" and the date strip when the London day flips in an open tab.
  const today = useLondonToday();
  // The RPC takes no city: cut the list to the page city here.
  const venues = useMemo(() => venueFaces(rowsForCity(data ?? [], city), today), [data, city, today]);
  useSeo(buildSeoForRoute('venues', { cityDisplay: city.name, entitySlug: city.slug, hasStations: venues.some((v) => v.station) }));
  const links: VenueLink[] = peopleChipRows(pathname, { organisers: flags.organisersDirectory })
    .filter((r) => r.id !== 'venues')
    .map((r) => ({ id: r.id, title: r.label, href: r.href }));

  return (
    <VenuesScreen
      // No rows and nothing on its way is a failure, also when the phone is offline and the request is only paused.
      state={data ? (venues.length > 0 ? 'ok' : 'empty') : isFetching ? 'loading' : 'failed'}
      city={city.name}
      isLondon={city.isLondon}
      today={today}
      venues={venues}
      tonightHref={city.isLondon ? '/tonight' : buildCityPath(city.slug, 'tonight')}
      cards={links.filter((l) => CARD_IDS.includes(l.id))}
      links={links.filter((l) => !CARD_IDS.includes(l.id))}
      listingForm={
        <Suspense fallback={<p>Loading&hellip;</p>}>
          <ListingRequestForm section="venue_detail" getSourceUrl={() => listingSourceUrl(window.location.pathname, window.location.search, city.slug)} />
        </Suspense>
      }
      onRetry={() => void refetch()}
    />
  );
};

export default Venues;
