import { Star, Sparkles } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { fetchCoursesStartingSoon, type SoonCourse } from '@/lib/coursesStartingSoon';
import GlobalLayout from '@/components/layout/GlobalLayout';
import JoinAsk from '@/components/JoinAsk';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { useSeo, buildSeoForRoute } from '@/lib/seo';
import { EventCalendar } from '@/components/EventCalendar';
import ListingIntro from '@/components/listing/ListingIntro';
import RowLines from '@/components/course/RowLines';
import { courseRowLabel } from '@/lib/courseRowLabel';
import { useLondonToday } from '@/hooks/useLondonToday';
import { resolvePageCity } from '@/lib/pageCity';
import { useChosenCity } from '@/modules/city-switch/useChosenCity';
import LiveEventsSection from '@/components/seo/LiveEventsSection';
import ClassesTwoDoors from '@/components/seo/classes/ClassesTwoDoors';
import { flags } from '@/lib/featureFlags';

/**
 * `serverTodayKey` comes only from the framework route for bare /classes, whose
 * loader dehydrates the London "this week" list (site structure S2c). Its
 * presence is what renders the server list: the catchall also renders this
 * page for /city/:slug/classes with NO loader, so there the section is left
 * out rather than fetched client-side.
 *
 * London reads like a news article (owner picks, SEO arc 2026-11-27): heading
 * "Bachata classes in London", a two-line standfirst, the week's classes by
 * day with an "Updated" line, then the full calendar. City pages change the
 * heading only.
 */
const Classes = ({ serverTodayKey, startingSoon: fromServer }: { serverTodayKey?: string; startingSoon?: SoonCourse[] }) => {
  // The URL names the city; bare /classes shows the chosen one, after hydration (the server says London).
  const { slug } = useParams<{ slug?: string }>();
  const chosen = useChosenCity();
  const city = resolvePageCity(slug ?? chosen);
  const todayKey = useLondonToday(serverTodayKey);
  useSeo(buildSeoForRoute('classes', { cityDisplay: city.name }));
  // The route loader sends London's list; a /city/:slug page asks for its own.
  const sent = city.isLondon ? fromServer : undefined;
  const [asked, setAsked] = useState<{ city: string; list?: SoonCourse[] }>();
  useEffect(() => {
    if (sent) return;
    let on = true;
    void fetchCoursesStartingSoon(city.querySlug).then((list) => { if (on) setAsked({ city: city.querySlug, list }); });
    return () => { on = false; };
  }, [city.querySlug, sent]);
  const startingSoon = sent ?? ((asked?.city === city.querySlug ? asked.list : undefined) ?? []);
  return (
    <GlobalLayout
      breadcrumbs={buildBreadcrumbs('classes')}
      hero={{
        emoji: '🎓',
        titleWhite: 'Bachata classes',
        titleOrange: `in ${city.name}`,
        floatingIcons: [Star, Sparkles],
      }}
      // Straight under the title, as drawn: the negative margin takes back the hero&rsquo;s bottom padding.
      heroAfter={
        city.isLondon ? (
          <p className="relative z-10 -mt-4 mb-4 px-4 text-center text-sm sm:-mt-10 sm:mb-10">
            Not sure of the count?{' '}
            <Link to="/bachata-counter" className="text-primary underline">
              Try the bachata counter
            </Link>
            .
          </p>
        ) : null
      }
    >
      {city.isLondon ? (
        <ListingIntro>
          Every bachata class in London this week, for beginners to advanced
          dancers. Most classes rotate partners, so you can come on your own.
          <br />
          New to bachata?{' '}
          <Link to="/learn-bachata-london" className="text-primary underline">
            Start here
          </Link>
          . Or{' '}
          <Link to="/teachers" className="text-primary underline">
            find a teacher by style
          </Link>
          .
        </ListingIntro>
      ) : (
        <ListingIntro>
          Bachata classes for every level in {city.name} - beginners&rsquo; courses,
          drop-ins, workshops and intensives. Most rooms rotate partners so you can
          come on your own.
        </ListingIntro>
      )}

      <JoinAsk />

      {startingSoon.length > 0 && (
        <section className="px-4 mb-6">
          <h2 className="text-2xl font-bold mb-3">Courses starting soon</h2>
          <ul className="flex flex-col gap-2">
            {startingSoon.slice(0, 3).map((c) => (
              <li key={c.id}>
                <Link to={`/event/${c.id}`} className="block min-h-[44px] rounded-lg border border-white/10 bg-white/[0.04] p-3">
                  <span className="block font-semibold text-foreground">{c.name}</span>
                  <RowLines course={c.course} today={todayKey} />
                  <span className="block text-xs text-muted-foreground">
                    {courseRowLabel(c.course, todayKey)?.notStarted ? (
                      c.where
                    ) : (
                      <>Starts {new Date(`${c.start.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })} &middot; {c.classes} classes{c.where ? ` \u00b7 ${c.where}` : ''}</>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {serverTodayKey !== undefined && city.isLondon && flags.classesTwoDoors ? (
        // Two doors (owner pick C 2026-11-27): owns the list, FAQ, by-day links,
        // the calendar section and "More in London". Flag off = the block below.
        <ClassesTwoDoors serverTodayKey={serverTodayKey} calendar={<EventCalendar citySlug={city.querySlug} defaultCategory="classes" />} />
      ) : serverTodayKey !== undefined && city.isLondon ? (
        <div className="px-4 mb-6">
          <LiveEventsSection
            id="this-week"
            heading="This week"
            classesOnly
            groupByDay
            limit={Infinity}
            updatedLine={(n) => `${n} ${n === 1 ? 'class' : 'classes'} this week`}
            serverTodayKey={serverTodayKey}
            emptyText="Nothing listed in the next seven days yet &mdash; the calendar below shows every date."
          />
        </div>
      ) : null}

      {/* Class Schedule */}
      {serverTodayKey !== undefined && city.isLondon && flags.classesTwoDoors ? null : (
        <section id="calendar" className="px-4 mb-8">
          {city.isLondon ? <h2 className="text-2xl font-bold mb-3">Full class calendar</h2> : null}
          <EventCalendar citySlug={city.querySlug} defaultCategory="classes" />
        </section>
      )}
    </GlobalLayout>
  );
};

export default Classes;
