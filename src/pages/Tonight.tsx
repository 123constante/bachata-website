import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MapPin, Clock, Crown } from 'lucide-react';
import { motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getCalendarEvents } from '@/integrations/supabase/eventRpcs';
import { useCity } from '@/contexts/CityContext';
import { resolvePageCity } from '@/lib/pageCity';
import { buildCityPath } from '@/lib/cityPath';
import EmptyCityNote from '@/components/listing/EmptyCityNote';
import { resolveEventImage } from '@/lib/utils';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useListImpressions } from '@/lib/listImpressions';
import { eventHref } from '@/lib/seo/eventHref';
import { useGeolocation } from '@/hooks/useGeolocation';
import { haversineKm } from '@/lib/geo/haversineKm';
import NearMeCta from '@/components/tonight/NearMeCta';
import GlobalLayout from '@/components/layout/GlobalLayout';
import LiveEventsSection from '@/components/seo/LiveEventsSection';
import { useSeo, buildSeoForRoute } from '@/lib/seo';
import { CancelledRedStrip } from '@/modules/event-page/bento/blocks/CancelledRedStrip';
import { londonDayRangeUtc } from '@/lib/londonDate';
import { formatTimeRange } from '@/components/calendar/calendarUtils';
import {
  type WallClock,
  wallClockToInstant,
  wallClockTimeKey,
  formatWallClockLocal,
} from '@/lib/time/wallClock';
import { useLondonToday } from '@/hooks/useLondonToday';

type TonightEvent = {
  id: string;
  occurrenceId: string | null;
  name: string;
  location: string;
  occurrenceStartsAt: WallClock | null;
  occurrenceEndsAt: WallClock | null;
  image: string;
  hasClass: boolean;
  hasParty: boolean;
  classStart: string | null;
  classEnd: string | null;
  partyStart: string | null;
  partyEnd: string | null;
  venueLat: number | null;
  venueLng: number | null;
  primaryOrganiserName: string | null;
  type: string;
  // Cancellation + time-change signals from get_calendar_events_v2
  // (admin migration 20260601120000). originalX is non-null only when the
  // session was time-overridden via event_occurrence_session_override_p5.
  isCancelled: boolean;
  cancellationReasonLabel: string | null;
  originalClassStart: string | null;
  originalClassEnd: string | null;
  originalPartyStart: string | null;
  originalPartyEnd: string | null;
  slug?: string | null;
};

export type ProgramItem = { type: string; start_time?: string | null; end_time?: string | null };

/** Class/party program items. A session needs only a START; end is optional and is
 *  computed from the items that have one (null when none does). */
export const programSessionItems = (program: ProgramItem[]) => {
  const classItems = program.filter(p => p.type === 'class' && p.start_time);
  const partyItems = program.filter(p => p.type === 'party' && p.start_time);
  const pick = (items: ProgramItem[], key: 'start_time' | 'end_time', less: boolean) => {
    const vals = items.map(p => p[key]).filter((v): v is string => !!v);
    return vals.length ? vals.reduce((m, v) => ((less ? v < m : v > m) ? v : m)) : null;
  };
  const minStr = (items: ProgramItem[], key: 'start_time' | 'end_time') => pick(items, key, true);
  const maxStr = (items: ProgramItem[], key: 'start_time' | 'end_time') => pick(items, key, false);
  return { classItems, partyItems, minStr, maxStr };
};

const formatHHmm = (value?: string | null) => {
  if (!value) return null;
  const sep = value.indexOf('T') !== -1 ? value.indexOf('T') : value.indexOf(' ');
  const timePart = sep !== -1 && sep > 4 ? value.substring(sep + 1) : value;
  return timePart.substring(0, 5);
};

type CountdownState = { label: string; tone: 'soon' | 'live' } | null;

const computeCountdown = (
  startsAt: WallClock | null,
  endsAt: WallClock | null,
  now: Date,
): CountdownState => {
  if (!startsAt) return null;
  // occurrence_starts_at/_ends_at are London wall-clock stored as-if-UTC;
  // parsing them as plain instants runs the countdown an hour late all BST.
  // wallClockToInstant defaults to Europe/London (Tonight is a city-scoped feed),
  // matching the old londonWallClockToInstant behaviour.
  const start = wallClockToInstant(startsAt);
  if (!start || Number.isNaN(start.getTime())) return null;
  const end = endsAt ? wallClockToInstant(endsAt) : null;
  const nowMs = now.getTime();
  if (nowMs < start.getTime()) {
    const diffMin = Math.max(0, Math.round((start.getTime() - nowMs) / 60000));
    if (diffMin < 1) return { label: 'Starts in <1min', tone: 'soon' };
    const hours = Math.floor(diffMin / 60);
    const mins = diffMin % 60;
    const label =
      hours > 0
        ? `Starts in ${hours}hr ${mins}min`
        : `Starts in ${mins}min`;
    return { label, tone: 'soon' };
  }
  if (end && nowMs < end.getTime()) {
    return { label: 'On now', tone: 'live' };
  }
  return null;
};

/**
 * `serverTodayKey` comes only from the framework route for bare /tonight, whose
 * loader dehydrates the London "this week" list (site structure S2c-2). Its
 * presence renders that list below tonight's cards; the catchall renders this
 * page for /city/:slug/tonight with NO loader, so there it is left out.
 */
const Tonight = ({ serverTodayKey }: { serverTodayKey?: string }) => {
  const trackImpression = useListImpressions('tonight');
  const navigate = useNavigate();
  // The page's city: the /city/:slug URL, else the visitor's stored city.
  const { slug: urlSlug } = useParams<{ slug?: string }>();
  const { citySlug } = useCity();
  const city = resolvePageCity(urlSlug ?? citySlug);
  useSeo(buildSeoForRoute('tonight', { cityDisplay: city.name }));
  const {
    status: locStatus,
    reason: locReason,
    coords,
    request,
    clear,
  } = useGeolocation();
  const [now, setNow] = useState(() => new Date());
  const todayKey = useLondonToday();

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    // A restored tab resumes with `now` hours stale — countdowns would read
    // "Starts in 50 hours" until the next 30s tick. Re-anchor immediately.
    const onVisibility = () => {
      if (document.visibilityState === 'visible') setNow(new Date());
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const { data: rawEvents = [] } = useQuery({
    // Keyed by London-day so a tab open across midnight refetches tomorrow's
    // "tonight" instead of serving yesterday's. 5-min staleTime keeps the
    // focus-refetch from refiring on every tab switch; the day-key rollover
    // still forces a fresh fetch at midnight.
    staleTime: 5 * 60 * 1000,
    queryKey: ['tonight-events', citySlug, todayKey],
    queryFn: async (): Promise<TonightEvent[]> => {
      if (!citySlug) return [];

      // Half-open [start, end) range: get_calendar_events' day filter is exclusive
      // on the upper bound, and re-projects both bounds into the city timezone
      // before taking ::date. An inclusive 23:59:59.999 same-day end collapses
      // to the same local date as start once re-projected, producing an empty
      // window.
      //
      // The bounds are LONDON-day instants, not browser-local midnight: a
      // visitor in Sydney or New York must query the same London "tonight".
      const { start, end } = londonDayRangeUtc(todayKey);

      const rows = await getCalendarEvents({
        range_start: start.toISOString(),
        range_end: end.toISOString(),
        city_slug_param: citySlug,
      });

      return rows.map((event) => {
        const keyTimes = event.key_times as any;
        const classData = keyTimes?.classes;
        const partyData = keyTimes?.party;

        // Fallback: derive class/party times from meta_data.program when key_times is absent.
        // Program items have type "class"|"party" and ISO start_time/end_time strings.
        const meta = event.meta_data as { program?: unknown } | null;
        const program: ProgramItem[] = Array.isArray(meta?.program)
          ? (meta!.program as ProgramItem[])
          : [];
        const { classItems, partyItems, minStr, maxStr } = programSessionItems(program);

        return {
          id: String(event.event_id),
          slug: event.slug ?? null,
          // ADR-007 Phase 4.2c — deep-link cards to the specific date so
          // the public page shows that date's per-occurrence program.
          occurrenceId: event.occurrence_id ?? null,
          name: event.name,
          location: event.location || 'Location TBD',
          occurrenceStartsAt: event.occurrence_starts_at, // branded WallClock
          occurrenceEndsAt: event.occurrence_ends_at,     // branded WallClock | null
          image:
            resolveEventImage(event.photo_url, null) ||
            'https://images.unsplash.com/photo-1546707012-c46675f12716',
          hasClass: Boolean(classData) || classItems.length > 0,
          hasParty: Boolean(partyData) || partyItems.length > 0,
          classStart: classData ? formatHHmm(classData.start) : formatHHmm(minStr(classItems, 'start_time')),
          classEnd:   classData ? formatHHmm(classData.end)   : formatHHmm(maxStr(classItems, 'end_time')),
          partyStart: partyData ? formatHHmm(partyData.start) : formatHHmm(minStr(partyItems, 'start_time')),
          partyEnd:   partyData ? formatHHmm(partyData.end)   : formatHHmm(maxStr(partyItems, 'end_time')),
          venueLat: typeof event.venue_lat === 'number' ? event.venue_lat : null,
          venueLng: typeof event.venue_lng === 'number' ? event.venue_lng : null,
          primaryOrganiserName: event.primary_organiser_name ?? null,
          type: event.type ?? '',
          isCancelled: event.is_cancelled === true,
          cancellationReasonLabel: event.cancellation_reason_label ?? null,
          // original_* are branded WallClocks (bare "HH:MM" overrides) -> read the
          // HH:MM key for the strike-through display row.
          originalClassStart: wallClockTimeKey(event.original_class_start),
          originalClassEnd: wallClockTimeKey(event.original_class_end),
          originalPartyStart: wallClockTimeKey(event.original_party_start),
          originalPartyEnd: wallClockTimeKey(event.original_party_end),
        };
      });
    },
    enabled: !!citySlug,
  });

  const events = useMemo(() => {
    // Sort by a lexical wall-clock key (no new Date(wc) on a stored stamp): the
    // stored digits ARE the London wall clock, so their string order IS start
    // order within a city feed -- convention-independent, no timezone shift.
    const startKey = (wc: WallClock | null): string =>
      formatWallClockLocal(wc, "yyyy-MM-dd'T'HH:mm:ss") ?? '9999'; // nulls sort last
    if (!coords) {
      return [...rawEvents].sort((a, b) =>
        startKey(a.occurrenceStartsAt).localeCompare(startKey(b.occurrenceStartsAt)),
      );
    }
    const withDistance = rawEvents.map((e) => ({
      ev: e,
      km:
        e.venueLat != null && e.venueLng != null
          ? haversineKm(coords.lat, coords.lng, e.venueLat, e.venueLng)
          : null,
    }));
    withDistance.sort((a, b) => {
      if (a.km == null && b.km == null) {
        return startKey(a.ev.occurrenceStartsAt).localeCompare(startKey(b.ev.occurrenceStartsAt));
      }
      if (a.km == null) return 1;
      if (b.km == null) return -1;
      return a.km - b.km;
    });
    return withDistance.map((x) => x.ev);
  }, [rawEvents, coords]);

  const distanceByEventId = useMemo(() => {
    const map = new Map<string, number>();
    if (!coords) return map;
    for (const e of rawEvents) {
      if (e.venueLat != null && e.venueLng != null) {
        map.set(e.id, haversineKm(coords.lat, coords.lng, e.venueLat, e.venueLng));
      }
    }
    return map;
  }, [rawEvents, coords]);

  const nearestSummary = useMemo(() => {
    if (!coords) return null;
    for (const ev of events) {
      const km = distanceByEventId.get(ev.id);
      if (typeof km === 'number') {
        return { name: ev.name, km };
      }
    }
    return null;
  }, [coords, events, distanceByEventId]);

  return (
    <GlobalLayout
      showSubheader={false}
      showGradientBg={false}
      hero={{
        titleWhite: "What's On",
        titleOrange: 'Tonight',
        largeTitle: true,
      }}
    >
      <div className="fixed inset-0 -z-20 bg-black pointer-events-none" aria-hidden="true" />

      <div className="text-neutral-200 font-sans pb-16">
        <div className="fixed inset-0 pointer-events-none -z-10">
          <div className="absolute top-[-10%] right-[-10%] w-[500px] h-[500px] bg-red-600/10 rounded-full blur-[100px] animate-pulse" />
          <div className="absolute bottom-[-10%] left-[-10%] w-[500px] h-[500px] bg-blue-600/10 rounded-full blur-[100px] animate-pulse delay-1000" />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto px-4 pt-6">

          <p className="max-w-2xl mx-auto mb-6 text-sm leading-relaxed text-gray-300">
            What's on for bachata dancers in {city.name} tonight - socials, classes,
            warm-ups and after-parties happening in the next few hours.
            Use Near Me to sort by distance, or browse the full{' '}
            <Link to={city.isLondon ? '/parties' : buildCityPath(city.slug, 'parties')} className="text-primary underline">parties listing</Link>{' '}
            and{' '}
            <Link to={city.isLondon ? '/classes' : buildCityPath(city.slug, 'classes')} className="text-primary underline">classes</Link>.
          </p>

          <div className="max-w-md mx-auto mb-6">
            <NearMeCta
              status={locStatus}
              reason={locReason}
              onRequest={request}
              onClear={clear}
            />
          </div>

          {nearestSummary && (
            <div
              className="max-w-md mx-auto mb-8 text-center text-xs text-gray-400"
              data-testid="tonight-nearest-summary"
            >
              Nearest tonight:{' '}
              <span className="text-white font-semibold">
                {nearestSummary.name}
              </span>{' '}
              <span className="text-primary font-semibold">
                ({nearestSummary.km.toFixed(1)} km)
              </span>
            </div>
          )}

          {events.length === 0 && !city.isLondon && (
            <div className="mb-8" data-testid="tonight-empty-city">
              <h3 className="text-white/70 text-base font-bold mb-2 text-center">No events tonight</h3>
              <EmptyCityNote cityName={city.name} citySlug={city.slug} />
            </div>
          )}

          {events.length === 0 && city.isLondon && (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4">
                <Clock className="w-8 h-8 text-white/30" />
              </div>
              <h3 className="text-white/70 text-xl font-bold mb-2">No events tonight</h3>
              <p className="text-white/40 text-sm max-w-xs">
                There are no events scheduled in your city tonight. Check back later or browse the{' '}
                <Link to="/parties" className="text-primary underline">parties listing</Link>.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event, index) => {
              const countdown = computeCountdown(
                event.occurrenceStartsAt,
                event.occurrenceEndsAt,
                now,
              );
              const km = distanceByEventId.get(event.id);
              const startLabel = wallClockTimeKey(event.occurrenceStartsAt);
              const endLabel = wallClockTimeKey(event.occurrenceEndsAt);

              return (
                <motion.div
                  key={event.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index * 0.04, 0.4) }}
                  className="group relative"
                  ref={trackImpression(event.id)}
                >
                  <Card
                    role="link"
                    tabIndex={0}
                    aria-label={`Open ${event.name}`}
                    onClick={() => navigate(eventHref({ slug: event.slug, event_id: event.id }, event.occurrenceId))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(eventHref({ slug: event.slug, event_id: event.id }, event.occurrenceId));
                      }
                    }}
                    className="bg-neutral-900/90 border-neutral-800 overflow-hidden hover:border-primary/50 transition-all duration-300 h-full flex flex-col cursor-pointer"
                  >
                    <div className="relative h-48 overflow-hidden">
                      <img
                        src={event.image}
                        alt={event.name}
                        className={`w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 ${event.isCancelled ? 'brightness-[0.55] saturate-[0.6]' : ''}`}
                        width={800} height={450} loading={index < 2 ? 'eager' : 'lazy'}/>
                      <div className="absolute inset-0 bg-gradient-to-t from-neutral-900 via-neutral-900/40 to-transparent" />

                      {/* Countdown is suppressed when cancelled — it's misleading
                          to say "On now" or "Starts in 2h" for a dead occurrence. */}
                      {countdown && !event.isCancelled && (
                        <div className="absolute top-4 left-4">
                          {countdown.tone === 'live' ? (
                            <Badge className="bg-red-500/90 hover:bg-red-500 border-none text-white animate-pulse shadow-lg shadow-red-500/20">
                              {countdown.label}
                            </Badge>
                          ) : (
                            <Badge className="bg-yellow-500/90 hover:bg-yellow-500 border-none text-black font-semibold shadow-lg shadow-yellow-500/20">
                              {countdown.label}
                            </Badge>
                          )}
                        </div>
                      )}

                      {coords && km != null && (
                        <div className="absolute top-4 right-4" data-testid="distance-badge">
                          <span
                            className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-primary text-white shadow-lg shadow-black/40 ring-1 ring-black/30"
                          >
                            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                            {km.toFixed(1)}&nbsp;km
                          </span>
                        </div>
                      )}

                      {event.isCancelled && (
                        <CancelledRedStrip reasonLabel={event.cancellationReasonLabel} />
                      )}
                    </div>

                    <CardContent className="p-5 flex-1 flex flex-col">
                      <h3 className={`text-xl font-bold text-white group-hover:text-primary transition-colors mb-1 leading-tight ${event.isCancelled ? 'line-through opacity-80' : ''}`}>
                        {event.name}
                      </h3>

                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-gray-400">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5" />
                          {event.location}
                        </span>
                      </div>

                      {/* Unified labelled time rows */}
                      {(() => {
                        const PERF_TYPES = new Set(['performance', 'showcase', 'competition', 'concert', 'ceremony']);
                        const CLASS_TYPES = new Set(['class', 'masterclass']);
                        const rows = [];

                        if (event.hasClass && event.classStart) {
                          const classChanged = !!(event.originalClassStart && event.originalClassEnd);
                          rows.push(
                            <div key="class" className="mt-2 flex items-center gap-1.5 text-xs text-festival-blue">
                              <span className="font-bold">Class</span>
                              {classChanged && (
                                <span className="font-mono line-through text-gray-500">
                                  {event.originalClassStart} – {event.originalClassEnd}
                                </span>
                              )}
                              <span className={`font-mono opacity-90 ${event.isCancelled ? 'line-through' : ''}`}>
                                {formatTimeRange(event.classStart, event.classEnd)}
                              </span>
                            </div>
                          );
                        }
                        if (event.hasParty && event.partyStart) {
                          const partyChanged = !!(event.originalPartyStart && event.originalPartyEnd);
                          rows.push(
                            <div key="party" className="mt-2 flex items-center gap-1.5 text-xs text-festival-pink">
                              <span className="font-bold">Party</span>
                              {partyChanged && (
                                <span className="font-mono line-through text-gray-500">
                                  {event.originalPartyStart} – {event.originalPartyEnd}
                                </span>
                              )}
                              <span className={`font-mono opacity-90 ${event.isCancelled ? 'line-through' : ''}`}>
                                {formatTimeRange(event.partyStart, event.partyEnd)}
                              </span>
                            </div>
                          );
                        }
                        if (rows.length > 0) return rows;

                        if (!startLabel) return null;
                        const timeRange = endLabel ? `${startLabel} – ${endLabel}` : startLabel;
                        const strikeIfCancelled = event.isCancelled ? 'line-through' : '';
                        if (CLASS_TYPES.has(event.type)) {
                          return (
                            <div className="mt-2 flex items-center gap-1.5 text-xs text-festival-blue">
                              <span className="font-bold">Class</span>
                              <span className={`font-mono opacity-90 ${strikeIfCancelled}`}>{timeRange}</span>
                            </div>
                          );
                        }
                        if (PERF_TYPES.has(event.type)) {
                          return (
                            <div className="mt-2 flex items-center gap-1.5 text-xs text-yellow-400">
                              <span className="font-bold">Performance</span>
                              <span className={`font-mono opacity-90 ${strikeIfCancelled}`}>{timeRange}</span>
                            </div>
                          );
                        }
                        return (
                          <div className="mt-2 flex items-center gap-1.5 text-xs text-festival-pink">
                            <span className="font-bold">Party</span>
                            <span className={`font-mono opacity-90 ${strikeIfCancelled}`}>{timeRange}</span>
                          </div>
                        );
                      })()}

                      {event.primaryOrganiserName && (
                        <p className="text-sm text-gray-400 flex items-center mt-3">
                          <Crown className="w-3 h-3 mr-1.5 text-yellow-500" />
                          <span className="text-gray-500 text-xs uppercase tracking-wide mr-1">
                            Hosted by
                          </span>
                          {event.primaryOrganiserName}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>

      {serverTodayKey !== undefined && city.isLondon ? (
        <div className="px-4 mb-8">
          <LiveEventsSection
            id="this-week"
            heading="Bachata in London this week"
            serverTodayKey={serverTodayKey}
          />
        </div>
      ) : null}
    </GlobalLayout>
  );
};

export default Tonight;
