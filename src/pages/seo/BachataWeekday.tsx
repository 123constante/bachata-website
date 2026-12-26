/**
 * Programmatic weekday landing page: /bachata-london-{monday|...|sunday}
 *
 * Targets long-tail queries like "bachata friday london". Pulls live events
 * for the next 4 weeks, filters to the URL weekday, renders a list.
 *
 * SEO plan 2.3 fixes:
 *   - citySlug defaults to london-gb (cold visitors + prerender got 0 events)
 *   - venue names read e.location (the real RPC field, not missing e.venueName)
 *   - event links use eventHref() (slug-ready, uuid fallback)
 *   - recurring events deduplicated to the soonest occurrence per event
 *   - title: "{Day} Bachata in London - Parties & Classes"
 *   - canonical uses SITE_ORIGIN (www)
 *   - ItemList JSON-LD for the live event list
 *   - closing links to guide, parties, classes
 */
import { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import GlobalLayout from '@/components/layout/GlobalLayout';
import JoinAsk from '@/components/JoinAsk';
import { SITE_ORIGIN, type SeoInput } from '@/lib/seo';
import { absoluteEventHref, eventHref } from '@/lib/seo/eventHref';
import type { CalendarEventRow } from '@/integrations/supabase/eventRpcs';
import { type WallClock, formatWallClockLocalIntl, wallClockDateKey } from '@/lib/time/wallClock';
import { weekdayOfKey } from '@/lib/londonDate';
import { SEO_LANDING_WINDOWS, useSeoLandingEvents } from '@/lib/seoLandingEvents';
import { useLondonToday } from '@/hooks/useLondonToday';
import { serialiseJsonLd } from '@/lib/serialiseJsonLd';

interface WeekdayMeta {
  slug: string;
  label: string;
  dow: number;
  intro: string;
  context: string;
}

const WEEKDAYS: Record<string, WeekdayMeta> = {
  monday: {
    slug: 'monday', label: 'Monday', dow: 1,
    intro: "Monday night bachata in London - the gentle entry to the week. Beginners' classes, low-pressure socials, and a handful of dedicated rooms that lead the week.",
    context: "Monday is the easiest night to walk into a bachata class with no experience - the rooms are smaller, the teachers have time, and the dancers are local regulars.",
  },
  tuesday: {
    slug: 'tuesday', label: 'Tuesday', dow: 2,
    intro: 'Tuesday bachata in London - mid-week classes pick up and the first big socials of the week run in central London.',
    context: 'Tuesdays in London bachata are class-led. The rooms are mostly schools running structured course blocks; turn up for the class and stay for the social that follows.',
  },
  wednesday: {
    slug: 'wednesday', label: 'Wednesday', dow: 3,
    intro: 'Wednesday bachata in London - the mid-week peak for socials. The biggest dedicated bachata rooms run on Wednesday.',
    context: "Wednesday is when London's bachata scene really opens up - multiple socials run in parallel across the city, with a mix of sensual and Dominican rooms.",
  },
  thursday: {
    slug: 'thursday', label: 'Thursday', dow: 4,
    intro: "Thursday bachata in London - the warm-up to the weekend. Several flagship socials run on Thursdays.",
    context: 'Thursdays carry pre-weekend energy. Expect bigger crowds, sets that lean party-side, and out-of-town teachers passing through on tour.',
  },
  friday: {
    slug: 'friday', label: 'Friday', dow: 5,
    intro: "Friday bachata in London - the weekend kicks off. The biggest parties, the longest nights, the most international dancers in the room.",
    context: "Friday is London bachata's flagship night. Multiple big-room parties run until 3am or later, often with two or three dance floors playing different styles.",
  },
  saturday: {
    slug: 'saturday', label: 'Saturday', dow: 6,
    intro: "Saturday bachata in London - the headline night. Festivals, congresses, special editions and the biggest weekly parties land on Saturdays.",
    context: "Saturday is festival night when a congress is in town, and a flagship-party night when one isn't. Plan ahead - the big rooms sell out.",
  },
  sunday: {
    slug: 'sunday', label: 'Sunday', dow: 0,
    intro: 'Sunday bachata in London - afternoon socials, recovery classes, and the long, slow tail of the weekend.',
    context: 'Sundays mix afternoon socials, weekend-festival closings, and Sunday-night recovery rooms. A relaxed way to close the week.',
  },
};

function isSameWeekday(e: CalendarEventRow, dow: number): boolean {
  // instance_date is 'YYYY-MM-DD' (London calendar day); start_time is a
  // wall-clock-as-UTC string whose leading date part is the same calendar day.
  // Compare via weekdayOfKey — `new Date(str).getDay()` reads the BROWSER's
  // weekday of UTC midnight, which is off by one west of UTC.
  const key = e.instance_date ?? wallClockDateKey(e.occurrence_starts_at);
  if (!key) return false;
  return weekdayOfKey(key.slice(0, 10)) === dow;
}

// Renders the stored wall clock AS STORED -- new Date(iso).toLocaleString() was
// an hour late all BST ("9:00 pm" for a stored 20:00).
const fmt = (wc: WallClock | null | undefined): string =>
  formatWallClockLocalIntl(wc, {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }) ?? '';

interface ItemListJsonLdProps {
  events: CalendarEventRow[];
  canonicalBase: string;
}

const ItemListJsonLd = ({ events, canonicalBase }: ItemListJsonLdProps) => {
  const payload = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    url: canonicalBase,
    itemListElement: events.map((e, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: absoluteEventHref(SITE_ORIGIN, e),
      name: e.name,
    })),
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serialiseJsonLd(payload) }}
    />
  );
};

// The head input for all seven /bachata-london-{weekday} pages. Its sole consumer
// is the framework route's meta() (app/routes/bachata-weekday.tsx); it was shared
// with a client useSeo() call here too until arc W22 deleted that call as inert.
export function weekdaySeoInput(pathname: string): SeoInput {
  const weekdayMatch = pathname.match(/^\/bachata-london-([a-z]+)\/?$/i);
  const meta = weekdayMatch ? WEEKDAYS[weekdayMatch[1].toLowerCase()] : undefined;
  return meta
    ? {
        title: `${meta.label} Bachata in London - Parties & Classes`,
        description: `Every ${meta.label} bachata party, social and class in London. See this week's dates, venues and start times.`,
        canonical: `${SITE_ORIGIN}/bachata-london-${meta.slug}`,
        ogType: 'article',
      }
    : {
        title: 'Bachata in London',
        description: 'Bachata events in London by weekday.',
        noindex: true,
      };
}

/**
 * `serverTodayKey` is the London date key the route loader rendered on
 * (app/routes/bachata-weekday.tsx). Load-bearing: the 4-week window -- and so
 * the query key of the dehydrated event list -- derives from it, and these
 * documents are edge-cached for an hour and served stale for a day. Without the
 * pin, a document generated before London midnight would hydrate against
 * tomorrow's key, miss the dehydrated entry, and blank a server-rendered list.
 */
const BachataWeekday = ({ serverTodayKey }: { serverTodayKey?: string }) => {
  const location = useLocation();
  // Routes are 7 explicit /bachata-london-{weekday} paths (React Router v6
  // doesn't allow partial dynamic segments). Derive weekday from the suffix.
  const weekdayMatch = location.pathname.match(/^\/bachata-london-([a-z]+)\/?$/i);
  const meta = weekdayMatch ? WEEKDAYS[weekdayMatch[1].toLowerCase()] : undefined;
  // Pinned for the first render, reactive afterwards so a long-lived tab rolls
  // the 4-week window over at London midnight.
  const todayKey = useLondonToday(serverTodayKey);

  // City is pinned to London inside the shared seam, NOT read from CityContext:
  // this page is titled and canonicalised for London, and a localStorage-seeded
  // slug would change the query key between server and client. The loader
  // dehydrates this exact entry -- see @/lib/seoLandingEvents.
  const { data: events = [] } = useSeoLandingEvents(
    todayKey,
    SEO_LANDING_WINDOWS.weekday,
    Boolean(meta),
  );

  const matched = useMemo((): CalendarEventRow[] => {
    if (!meta) return [];
    const filtered = (events as CalendarEventRow[]).filter((e) =>
      isSameWeekday(e, meta.dow),
    );
    // Recurring events return one row per occurrence; collapse to the soonest
    // so the list shows distinct events rather than the same night four times.
    const seen = new Set<string>();
    const deduped: CalendarEventRow[] = [];
    for (const e of filtered) {
      if (seen.has(e.event_id)) continue;
      seen.add(e.event_id);
      deduped.push(e);
    }
    return deduped.slice(0, 30);
  }, [events, meta]);

  const canonical = meta
    ? `${SITE_ORIGIN}/bachata-london-${meta.slug}`
    : `${SITE_ORIGIN}/`;

  // No useSeo() here: this page renders only under app/routes/bachata-weekday.tsx,
  // which wraps in InitialVisiblePageTransition and so sets RouteOwnsHeadContext --
  // useSeo returns before touching the head. That route's meta() owns it, from the
  // same weekdaySeoInput(pathname) above. The `canonical` built just above is still
  // live: it feeds the ItemList JSON-LD below, not the head. Which useSeo calls are
  // inert and which are live is a census, not a rule of thumb -- BentoPage.tsx (W22).

  if (!meta) {
    return (
      <GlobalLayout showSubheader={false}>
        <div className="mx-auto max-w-2xl px-4 py-12 text-center space-y-3">
          <h1 className="text-2xl font-bold">Weekday not found</h1>
          <p className="text-muted-foreground">
            Try{' '}
            <Link to="/learn-bachata-london" className="text-primary underline">
              the beginner&rsquo;s guide
            </Link>{' '}
            for the full weekly rhythm.
          </p>
        </div>
      </GlobalLayout>
    );
  }

  return (
    <GlobalLayout showSubheader={false}>
      {matched.length > 0 && (
        <ItemListJsonLd events={matched} canonicalBase={canonical} />
      )}
      <article className="mx-auto max-w-3xl px-4 py-8 space-y-8">
        <header className="space-y-2">
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            {meta.label} Bachata in London &mdash; Parties &amp; Classes
          </h1>
          <p className="text-base text-muted-foreground">{meta.intro}</p>
        </header>

        <JoinAsk />

        <section className="space-y-3">
          <h2 className="text-xl font-bold">Why {meta.label}?</h2>
          <p className="leading-relaxed">{meta.context}</p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">
            What&rsquo;s on {meta.label}s in London
            {' '}({matched.length} event{matched.length === 1 ? '' : 's'})
          </h2>
          {matched.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No bachata events listed for the next four {meta.label}s. Check the{' '}
              <Link to="/tonight" className="text-primary underline">Tonight page</Link>{' '}
              or the full{' '}
              <Link to="/parties" className="text-primary underline">parties listing</Link>.
            </p>
          ) : (
            <ul className="space-y-2">
              {matched.map((e) => {
                const when = fmt(e.occurrence_starts_at);
                return (
                  <li
                    key={`${e.event_id}-${e.instance_date}`}
                    className="rounded border border-border/60 p-3 hover:bg-primary/5 transition"
                  >
                    <Link to={eventHref(e)} className="block">
                      <div className="font-semibold text-base">{e.name}</div>
                      <div className="text-xs text-muted-foreground mt-1">
                        {e.location}
                        {when ? <> &middot; {when}</> : null}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">Other weekdays</h2>
          <ul className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {Object.values(WEEKDAYS)
              .filter((w) => w.slug !== meta.slug)
              .map((w) => (
                <li key={w.slug}>
                  <Link
                    to={`/bachata-london-${w.slug}`}
                    className="block rounded border border-border/60 px-3 py-2 text-center text-sm font-semibold hover:bg-primary/10 transition"
                  >
                    {w.label}
                  </Link>
                </li>
              ))}
          </ul>
        </section>

        <section className="border-t border-border/40 pt-6">
          <p className="text-sm text-muted-foreground">
            More London bachata:{' '}
            <Link to="/learn-bachata-london" className="text-primary underline">
              New to bachata?
            </Link>
            {' '}&middot;{' '}
            <Link to="/parties" className="text-primary underline">
              Bachata parties in London
            </Link>
            {' '}&middot;{' '}
            <Link to="/classes" className="text-primary underline">
              Find a class
            </Link>
          </p>
        </section>
      </article>
    </GlobalLayout>
  );
};

export default BachataWeekday;