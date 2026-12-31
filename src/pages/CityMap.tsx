import { Suspense, useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';

import GlobalLayout from '@/components/layout/GlobalLayout';
import { useCity } from '@/contexts/CityContext';
import { useMapEvents } from '@/hooks/useMapEvents';
import { useTodayKey } from '@/hooks/useTodayKey';
import { supabase } from '@/integrations/supabase/client';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { cityCentre } from '@/lib/cityCentre';
import { CityButton } from '@/modules/city-switch/CityButton';
import { cityPlace, useCityList } from '@/modules/city-switch/cityList';
import { cityDisplayFromSlug } from '@/lib/cityDisplayName';
import { optimizedImageUrl, srcWidthFor } from '@/lib/imageCdn';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { LONDON_TZ, addDaysToKey, keyToUtcNoon, minutesOfDayInTz } from '@/lib/londonDate';
import { useSeo, buildSeoForRoute } from '@/lib/seo';
import { asEventTimeZone } from '@/lib/time/wallClock';
import { ListSkeleton, RetryNotice } from '@/modules/home-map/cards/cards';
import { CityMapScreen } from '@/modules/home-map/CityMapScreen';
import { cityMapDays } from '@/modules/home-map/cityMapDays';
// Here, not in the lazy map, so the styles are in place before it paints.
import '@/modules/home-map/cityDayMap.css';

// Leaflet touches `window` at module load and this route is server-rendered.
const CityDayMap = lazyWithRetry(() => import('@/modules/home-map/CityDayMap'));

/** As far ahead as the home page looks. */
const HORIZON_DAYS = 90;
const LONDON = 'london-gb';

const dayFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});
/** 'Sat 26 Dec' */
const label = (key: string) => dayFormat.format(keyToUtcNoon(key)).replace(',', '');

/** The city's own zone; London until it is known, or if it is not set. */
function useCityTimeZone(citySlug: string) {
  const { data } = useQuery({
    queryKey: ['city-timezone', citySlug],
    queryFn: async () => {
      const { data: city, error } = await supabase
        .from('cities')
        .select('timezone')
        .eq('slug', citySlug)
        .maybeSingle();
      if (error) throw error;
      return asEventTimeZone(city?.timezone);
    },
    enabled: citySlug !== LONDON,
    staleTime: 1000 * 60 * 60 * 24,
  });
  return data ?? LONDON_TZ;
}

/** Re-renders each minute so a finished event leaves the map. */
function useMinutesOfDay(timeZone: string) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);
  return minutesOfDayInTz(new Date(), timeZone);
}

export default function CityMap() {
  const { slug } = useParams<{ slug: string }>();
  const { citySlug: contextSlug } = useCity();
  const citySlug = slug ?? contextSlug ?? LONDON;
  // Read first: it also gives the names below.
  const list = useCityList();
  const city = cityDisplayFromSlug(citySlug);
  const timeZone = useCityTimeZone(citySlug);
  const today = useTodayKey(timeZone);
  const nowMin = useMinutesOfDay(timeZone);
  const [params, setParams] = useSearchParams();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useSeo(
    buildSeoForRoute('city.map', {
      cityDisplay: city,
      canonicalPath: `/city/${citySlug}/map`,
    }),
  );

  const { data: rows, isError, fetchStatus, refetch } = useMapEvents({
    citySlug,
    // From yesterday: last night's party may still be running after midnight.
    rangeStart: addDaysToKey(today, -1),
    rangeEnd: addDaysToKey(today, HORIZON_DAYS),
  });
  const model = useMemo(
    () => (rows ? cityMapDays(rows, { today, nowMin, citySlug }) : null),
    [rows, today, nowMin, citySlug],
  );

  // Held by value: a new array each minute would rebuild the map.
  const listed = citySlug === LONDON ? null : cityPlace(citySlug, list.state, list.cities)?.centre;
  const [lat, lng] = listed ?? model?.centre ?? cityCentre(citySlug);
  const centre = useMemo<[number, number]>(() => [lat, lng], [lat, lng]);

  const asked = model?.days.find((d) => d.key === params.get('day'));
  const day = asked ?? model?.days.find((d) => d.key === model.openingKey);
  const pins = useMemo(() => day?.pins ?? [], [day]);
  const chosen = pins.find((p) => p.key === params.get('venue'));

  // Day and pin replace the URL, so Back leaves the page.
  const patch = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        if (value) p.set(key, value);
        else p.delete(key);
        return p;
      },
      { replace: true },
    );

  const layout = (body: JSX.Element) => (
    <GlobalLayout
      breadcrumbs={buildBreadcrumbs('city.map')}
      showGradientBg={false}
      hero={{
        emoji: '\u{1F4CD}',
        titleWhite: 'Bachata in',
        titleOrange: city ?? '',
        subtitle: 'Pick a day and see where to dance.',
      }}
    >
      {body}
    </GlobalLayout>
  );
  const button = <CityButton slug={citySlug} onMap />;
  // Where there is no map box, the button still has a place to sit.
  const alone = <div className="relative mx-auto h-[60px] w-full max-w-[1100px]">{button}</div>;

  if (!model || !day) {
    const offline =
      fetchStatus === 'paused' || (isError && typeof navigator !== 'undefined' && !navigator.onLine);
    if (offline || isError) {
      return layout(<>{alone}<RetryNotice message={offline ? 'No signal' : undefined} onRetry={() => refetch()} /></>);
    }
    return layout(
      <>
        {alone}
        <div className="mx-auto w-full max-w-[1100px] px-[12px] py-[10px]" role="status" aria-label="Loading">
          <ListSkeleton rows={4} />
        </div>
      </>,
    );
  }

  const places = pins.length === 1 ? '1 place' : `${pins.length} places`;
  const status = !pins.length
    ? `Nothing listed on ${label(day.key)}. Pick another day.`
    : !asked && day.key !== today
      ? `Nothing on today. ${places} on ${label(day.key)}.`
      : `${places} on ${label(day.key)}.`;
  const empty = model.later
    ? {
        emptyText: `Next bachata in ${city}: ${label(model.later.key)}.`,
        emptyLabel: 'See event',
        emptyHref: model.later.href,
      }
    : {
        emptyText: `No bachata listed in ${city} yet.`,
        // "See London" would point at this same page when this is London.
        emptyLabel: citySlug === LONDON ? 'See all events' : 'See London',
        emptyHref: citySlug === LONDON ? '/' : `/city/${LONDON}/map`,
      };

  const emptyTown = model.days.every((d) => !d.pins.length);
  return layout(
    <>
    {emptyTown && alone}
    <CityMapScreen
      emptyTown={emptyTown}
      {...empty}
      days={model.days.map((d, i) => {
        const [dow, ...rest] = label(d.key).split(' ');
        return { key: d.key, top: i === 0 ? 'Today' : dow, bottom: rest.join(' '), empty: !d.pins.length };
      })}
      dayKey={day.key}
      onDay={(key) => patch('day', key)}
      status={status}
      map={
        <>
        {button}
        {mounted ? (
          <Suspense fallback={null}>
            <CityDayMap
              key={citySlug}
              centre={centre}
              pins={pins}
              fitKey={day.key}
              selected={chosen?.key ?? null}
              onSelect={(k) => patch('venue', k)}
            />
          </Suspense>
        ) : null}
        </>
      }
      card={
        chosen
          ? {
              venue: chosen.venue,
              events: chosen.events.map((e) => ({
                ...e,
                flyer: e.flyer ? optimizedImageUrl(e.flyer, srcWidthFor(64)) : null,
              })),
            }
          : null
      }
      hint={pins.length ? 'Tap a pin to see what\u2019s on there.' : ''}
    />
    </>,
  );
}
