// DRAWING ONLY (branch draw/city-map): the screen on made-up data. Real data goes in at build.
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';

import GlobalLayout from '@/components/layout/GlobalLayout';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { cityCentre } from '@/lib/cityCentre';
import { cityDisplayFromSlug } from '@/lib/cityDisplayName';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { useSeo, buildSeoForRoute } from '@/lib/seo';
import { CityMapScreen } from '@/modules/home-map/CityMapScreen';
import drawData from '@/modules/home-map/cityMapDrawData.json';

// Leaflet touches `window` at module load and this route is server-rendered.
const CityDayMap = lazyWithRetry(() => import('@/modules/home-map/CityDayMap'));

const DAYS = drawData.days.slice(0, 10);

export default function CityMap() {
  const { slug } = useParams<{ slug: string }>();
  const citySlug = slug ?? 'london-gb';
  const [params, setParams] = useSearchParams();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useSeo(
    buildSeoForRoute('city.map', {
      cityDisplay: cityDisplayFromSlug(citySlug),
      canonicalPath: `/city/${citySlug}/map`,
    }),
  );

  const first = DAYS.find((d) => d.events.length) ?? DAYS[0];
  const asked = DAYS.find((d) => d.date === params.get('day'));
  const day = asked ?? first;
  const selected = params.get('venue');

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

  const { pins, byKey } = useMemo(() => {
    const groups = new Map<string, typeof day.events>();
    for (const e of day.events) {
      const k = `${e.venue}|${e.lat}|${e.lng}`;
      groups.set(k, [...(groups.get(k) ?? []), e]);
    }
    return {
      byKey: groups,
      pins: [...groups].map(([key, evs]) => ({
        key,
        venue: evs[0].venue,
        lat: evs[0].lat,
        lng: evs[0].lng,
        off: evs.every((e) => e.cancelled),
      })),
    };
  }, [day]);

  const centre = useMemo(() => cityCentre(citySlug), [citySlug]);
  const chosen = selected ? byKey.get(selected) : undefined;
  const places = pins.length === 1 ? '1 place' : `${pins.length} places`;
  const status = !day.events.length
    ? `Nothing listed on ${day.label}. Pick another day.`
    : !asked && day !== DAYS[0]
      ? `Nothing on today. ${places} on ${day.label}.`
      : `${places} on ${day.label}.`;

  return (
    <GlobalLayout
      breadcrumbs={buildBreadcrumbs('city.map')}
      showGradientBg={false}
      hero={{
        emoji: '\u{1F4CD}',
        titleWhite: 'Bachata in',
        titleOrange: cityDisplayFromSlug(citySlug),
        subtitle: 'Pick a day and see where to dance.',
      }}
    >
      <CityMapScreen
        emptyTown={citySlug !== 'london-gb'}
        {...(citySlug === 'budapest-hu'
          ? { emptyText: 'Next bachata in Budapest: Fri 26 Feb.', emptyLabel: 'See event', emptyHref: '#' }
          : {
              emptyText: `No bachata listed in ${cityDisplayFromSlug(citySlug)} yet.`,
              emptyLabel: 'See London',
              emptyHref: '/city/london-gb/map',
            })}
        days={DAYS.map((d, i) => {
          const [dow, ...rest] = d.label.split(' ');
          return { key: d.date, top: i === 0 ? 'Today' : dow, bottom: rest.join(' '), empty: !d.events.length };
        })}
        dayKey={day.date}
        onDay={(key) => patch('day', key)}
        status={status}
        map={
          mounted ? (
            <Suspense fallback={null}>
              <CityDayMap
                centre={centre}
                pins={pins}
                fitKey={day.date}
                selected={chosen ? selected : null}
                onSelect={(k) => patch('venue', k)}
              />
            </Suspense>
          ) : null
        }
        card={
          chosen
            ? {
                venue: chosen[0].venue,
                events: chosen.map((e) => ({
                  id: `${e.name}|${e.start}`,
                  name: e.name,
                  time: e.end ? `${e.start}\u2013${e.end}` : e.start,
                  cancelled: e.cancelled,
                  flyer: e.flyer,
                  href: '#',
                })),
              }
            : null
        }
        hint={pins.length ? 'Tap a pin to see what\u2019s on there.' : ''}
      />
    </GlobalLayout>
  );
}
