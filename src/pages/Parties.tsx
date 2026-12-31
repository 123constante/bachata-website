import { Music, Sparkles } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import GlobalLayout from '@/components/layout/GlobalLayout';
import JoinAsk from '@/components/JoinAsk';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { useSeo, buildSeoForRoute } from '@/lib/seo';
import { EventCalendar } from '@/components/EventCalendar';
import ListingIntro from '@/components/listing/ListingIntro';
import { resolvePageCity } from '@/lib/pageCity';
import { useChosenCity } from '@/modules/city-switch/useChosenCity';
import LiveEventsSection from '@/components/seo/LiveEventsSection';
import { buildCityPath } from '@/lib/cityPath';

/**
 * `serverTodayKey` comes only from the framework route for bare /parties, whose
 * loader dehydrates the London "this week" list (site structure S2c). Its
 * presence is what renders the server list below the calendar: the catchall
 * also renders this page for /city/:slug/parties with NO loader, so there the
 * section is left out rather than fetched client-side.
 */
const Parties = ({ serverTodayKey }: { serverTodayKey?: string }) => {
  // The URL names the city; bare /parties shows the chosen one, after hydration (the server says London).
  const { slug } = useParams<{ slug?: string }>();
  const chosen = useChosenCity();
  const city = resolvePageCity(slug ?? chosen);
  useSeo(buildSeoForRoute('parties', { cityDisplay: city.name }));
  return (
    <GlobalLayout
      breadcrumbs={buildBreadcrumbs('parties')}
      hero={{
        emoji: '🎉',
        titleWhite: 'Find Your',
        // Hidden search words inside the H1 (as on the home page). The cast: PageHero types this as a string.
        titleOrange: (
          <>
            Next Party<span className="sr-only"> &mdash; bachata parties in {city.name}</span>
          </>
        ) as unknown as string,
        floatingIcons: [Music, Sparkles],
      }}
    >
      {city.isLondon ? (
        <ListingIntro>
          Every regular bachata social, party and weekly room in London - browse by
          night, find your local, see who's playing. The calendar is updated weekly
          from organisers across the city. New here? Start with the{' '}
          <Link to="/learn-bachata-london" className="text-primary underline">
            beginner&rsquo;s guide
          </Link>{' '}
          or check{' '}
          <Link to="/tonight" className="text-primary underline">
            what's on tonight
          </Link>
          .
        </ListingIntro>
      ) : (
        <ListingIntro>
          Every regular bachata social, party and weekly room in {city.name} - browse by
          night, find your local, see who&rsquo;s playing. Also check{' '}
          <Link to={buildCityPath(city.slug, 'tonight')} className="text-primary underline">
            what&rsquo;s on tonight
          </Link>
          .
        </ListingIntro>
      )}

      <JoinAsk />

      {/* What's On Section */}
      <section id="calendar" className="px-4 mb-8">
        <EventCalendar citySlug={city.querySlug} defaultCategory="parties" />
      </section>

      {serverTodayKey !== undefined && city.isLondon ? (
        <div className="px-4 mb-8">
          <LiveEventsSection
            id="this-week"
            heading="Bachata parties in London this week"
            partiesOnly
            serverTodayKey={serverTodayKey}
            emptyText="Nothing listed in the next seven days yet &mdash; the calendar above shows every date."
          />
        </div>
      ) : null}
    </GlobalLayout>
  );
};

export default Parties;
