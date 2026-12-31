import { Suspense, forwardRef, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getCalendarEvents } from '@/integrations/supabase/eventRpcs';
import { useCity } from '@/contexts/CityContext';
import { resolvePageCity } from '@/lib/pageCity';
import { buildCityPath } from '@/lib/cityPath';
import EmptyCityNote from '@/components/listing/EmptyCityNote';
import { publicCancelReason } from '@/lib/cancelLabel';
import { resolveEventImage } from '@/lib/utils';
import { Link, useParams } from 'react-router-dom';
import { useListImpressions } from '@/lib/listImpressions';
import { eventHref } from '@/lib/seo/eventHref';
import MeetBoxes from '@/components/tonight/MeetBoxes';
import { useTonightRead } from '@/components/tonight/useTonightMeet';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import '@/components/tonight/tonight.css';
import GlobalLayout from '@/components/layout/GlobalLayout';
import LiveEventsSection from '@/components/seo/LiveEventsSection';
import { useSeo, buildSeoForRoute } from '@/lib/seo';
import { addDaysToKey, formatKeyDayLabel, londonDayRangeUtc } from '@/lib/londonDate';
import { nightKey, nightWindow, tonightList, type NightRow } from '@/lib/tonightRows';
import { ListSkeleton, RetryNotice } from '@/modules/home-map/cards/cards';
import { formatTimeRange } from '@/components/calendar/calendarUtils';
import { wallClockTimeKey } from '@/lib/time/wallClock';
import { useLondonToday } from '@/hooks/useLondonToday';
import RowLines from '@/components/course/RowLines';
import { metaCourse } from '@/lib/courseRowLabel';

const MeetUnder = lazyWithRetry(() => import('@/modules/dancer-app/screens/meetup/meetHosts').then((m) => ({ default: m.MeetUnder })));

/** Signed in: the meet-up card under the boxes once in for tonight, and the sheet right after joining. */
const TonightMeetUp = ({ citySlug, todayKey }: { citySlug: string; todayKey: string }) => {
  const { userId, city, meet } = useTonightRead(citySlug, todayKey);
  if (!userId) return null;
  const m = meet.data;
  const night = city.data && m?.mine.state === 'joined' && !m.mine.otherCity ? { cityId: city.data.id, cityName: city.data.name, date: m.date } : null;
  return <Suspense fallback={null}><MeetUnder night={night} /></Suspense>;
};

type TonightEvent = NightRow & {
  name: string;
  location: string;
  image: string;
  hasClass: boolean;
  hasParty: boolean;
  primaryOrganiserName: string | null;
  // Cancellation + time-change signals from get_calendar_events_v2
  // (admin migration 20260601120000). originalX is non-null only when the
  // session was time-overridden via event_occurrence_session_override_p5.
  cancellationReasonLabel: string | null;
  originalClassStart: string | null;
  originalClassEnd: string | null;
  originalPartyStart: string | null;
  originalPartyEnd: string | null;
  slug?: string | null;
  course?: unknown;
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
  { start, end }: { start: Date | null; end: Date | null },
  now: Date,
): CountdownState => {
  if (!start) return null;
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

const PERF_TYPES = new Set(['performance', 'showcase', 'competition', 'concert', 'ceremony']);
const CLASS_TYPES = new Set(['class', 'masterclass']);

type TimeRow = { tone: 'cl' | 'pa' | 'pf'; label: string; time: string; was: string | null };

/** The labelled time rows: class and party when known, else the night's own times under its type. */
const timeRows = (e: TonightEvent): TimeRow[] => {
  const was = (from: string | null, to: string | null) => (from && to ? `${from} \u2013 ${to}` : null);
  const rows: TimeRow[] = [];
  if (e.hasClass && e.classStart) rows.push({ tone: 'cl', label: 'Class', time: formatTimeRange(e.classStart, e.classEnd), was: was(e.originalClassStart, e.originalClassEnd) });
  if (e.hasParty && e.partyStart) rows.push({ tone: 'pa', label: 'Party', time: formatTimeRange(e.partyStart, e.partyEnd), was: was(e.originalPartyStart, e.originalPartyEnd) });
  const start = wallClockTimeKey(e.occurrenceStartsAt);
  if (rows.length > 0 || !start) return rows;
  const end = wallClockTimeKey(e.occurrenceEndsAt);
  const time = end ? `${start} \u2013 ${end}` : start;
  if (CLASS_TYPES.has(e.type)) return [{ tone: 'cl', label: 'Class', time, was: null }];
  if (PERF_TYPES.has(e.type)) return [{ tone: 'pf', label: 'Performance', time, was: null }];
  return [{ tone: 'pa', label: 'Party', time, was: null }];
};

type EventRowProps = { event: TonightEvent; now: Date; todayKey: string; index: number };

const EventRow = forwardRef<HTMLAnchorElement, EventRowProps>(({ event, now, todayKey, index }, ref) => {
  // Suppressed when cancelled: "On now" would be a lie.
  const countdown = event.isCancelled ? null : computeCountdown(nightWindow(event), now);
  const starts = [event.classStart, event.partyStart].filter((t): t is string => Boolean(t)).sort();
  const cancelReason = publicCancelReason(event.cancellationReasonLabel);
  return (
    <Link
      to={eventHref({ slug: event.slug, event_id: event.id }, event.occurrenceId)}
      aria-label={`Open ${event.name}`}
      className={event.isCancelled ? 'ev canc' : 'ev'}
      ref={ref}
    >
      <span className="t0">{wallClockTimeKey(event.occurrenceStartsAt) ?? starts[0] ?? null}</span>
      <div className="bd">
        {countdown && <span className={`bdg ${countdown.tone}`}>{countdown.label}</span>}
        <h3>{event.name}</h3>
        {event.isCancelled && (
          <>
            <span className="cx">CANCELLED</span>
            {cancelReason && <p className="cxs">{cancelReason}</p>}
          </>
        )}
        <RowLines course={event.course} today={todayKey} />
        <p className="vn">{event.location}</p>
        {timeRows(event).map((r) => (
          <p key={r.label} className={`tm ${r.tone}`}><b>{r.label}</b>{r.was && <s>{r.was}</s>}<span>{r.time}</span></p>
        ))}
        {event.primaryOrganiserName && <p className="by">Hosted by {event.primaryOrganiserName}</p>}
      </div>
      {event.image
        ? <img src={event.image} className="th" alt="" width={54} height={54} loading={index < 2 ? 'eager' : 'lazy'} />
        : <span className="th" aria-hidden="true" />}
    </Link>
  );
});
EventRow.displayName = 'EventRow';

/**
 * `serverTodayKey` comes only from the framework route for bare /tonight, whose
 * loader dehydrates the London "this week" list (site structure S2c-2). Its
 * presence renders that list below tonight's cards; the catchall renders this
 * page for /city/:slug/tonight with NO loader, so there it is left out.
 */
const Tonight = ({ serverTodayKey }: { serverTodayKey?: string }) => {
  const trackImpression = useListImpressions('tonight');
  // The page's city: the /city/:slug URL, else the visitor's stored city.
  const { slug: urlSlug } = useParams<{ slug?: string }>();
  const { citySlug } = useCity();
  const city = resolvePageCity(urlSlug ?? citySlug);
  useSeo(buildSeoForRoute('tonight', { cityDisplay: city.name }));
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

  const { data, isError, isPlaceholderData, fetchStatus, refetch } = useQuery({
    // Keyed by London-day so a tab open across midnight refetches tomorrow's
    // "tonight" instead of serving yesterday's. 5-min staleTime keeps the
    // focus-refetch from refiring on every tab switch; the day-key rollover
    // still forces a fresh fetch at midnight.
    staleTime: 5 * 60 * 1000,
    queryKey: ['tonight-events', city.querySlug, todayKey],
    // Same city only: a party still running stays on screen while the
    // midnight refetch loads, and no city ever shows another's rows.
    placeholderData: (previous: TonightEvent[] | undefined, query) =>
      query?.queryKey[1] === city.querySlug ? previous : undefined,
    queryFn: async (): Promise<TonightEvent[]> => {
      // Half-open [start, end) range: get_calendar_events' day filter is exclusive
      // on the upper bound, and re-projects both bounds into the city timezone
      // before taking ::date. An inclusive 23:59:59.999 same-day end collapses
      // to the same local date as start once re-projected, producing an empty
      // window.
      //
      // The bounds are LONDON-day instants, not browser-local midnight: a
      // visitor in Sydney or New York must query the same London "tonight".
      // From yesterday: a night is listed under its start date only, and one
      // that runs past midnight is still "tonight" until it ends.
      const { start, end } = londonDayRangeUtc(addDaysToKey(todayKey, -1), 2);

      const rows = await getCalendarEvents({
        range_start: start.toISOString(),
        range_end: end.toISOString(),
        city_slug_param: city.querySlug,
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
          instanceDate: event.instance_date ?? null,
          cityTimezone: event.city_timezone ?? null,
          citySlug: event.city_slug ?? null,
          format: event.format ?? null,
          name: event.name,
          course: metaCourse(event.meta_data),
          location: event.location || 'Location TBD',
          occurrenceStartsAt: event.occurrence_starts_at, // branded WallClock
          occurrenceEndsAt: event.occurrence_ends_at,     // branded WallClock | null
          image: resolveEventImage(event.photo_url, null) || '',
          hasClass: Boolean(classData) || classItems.length > 0,
          hasParty: Boolean(partyData) || partyItems.length > 0,
          classStart: classData ? formatHHmm(classData.start) : formatHHmm(minStr(classItems, 'start_time')),
          classEnd:   classData ? formatHHmm(classData.end)   : formatHHmm(maxStr(classItems, 'end_time')),
          partyStart: partyData ? formatHHmm(partyData.start) : formatHHmm(minStr(partyItems, 'start_time')),
          partyEnd:   partyData ? formatHHmm(partyData.end)   : formatHHmm(maxStr(partyItems, 'end_time')),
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
  });

  const rawEvents = useMemo(
    () => tonightList(data ?? [], { todayKey, citySlug: city.querySlug, now }),
    [data, todayKey, city.querySlug, now],
  );
  // Four states, and "no events" only after a real reply for this key.
  const offline =
    fetchStatus === 'paused' || (isError && typeof navigator !== 'undefined' && !navigator.onLine);
  const unanswered = !data || isPlaceholderData;
  const empty = rawEvents.length === 0 && !unanswered;

  const events = useMemo(() => {
    const startMs = (e: TonightEvent) =>
      nightWindow(e).start?.getTime() ?? Number.MAX_SAFE_INTEGER; // no time sorts last
    return [...rawEvents].sort((a, b) => startMs(a) - startMs(b));
  }, [rawEvents]);
  const dayLabel = formatKeyDayLabel(todayKey);

  return (
    <GlobalLayout showSubheader={false} showGradientBg={false}>
      <div className="tn-ground" aria-hidden="true" />
      <div className="tn">
        <div className="hero">
          <h1>Tonight</h1>
          <p>{dayLabel ? <>{dayLabel} &middot; </> : null}{city.name}</p>
        </div>
        <div className="wrap">
          <MeetBoxes key={city.querySlug} citySlug={city.querySlug} todayKey={todayKey} />
          <TonightMeetUp key={`meet-${city.querySlug}`} citySlug={city.querySlug} todayKey={todayKey} />

          {!empty && (
            <section aria-labelledby="tonight-line-up">
              <h2 id="tonight-line-up" className="evh">Tonight&rsquo;s line-up</h2>
              {events.length > 0 ? (
                <div className="evs">
                  {events.map((event, index) => (
                    <EventRow key={nightKey(event)} event={event} now={now} todayKey={todayKey} index={index} ref={trackImpression(event.id)} />
                  ))}
                </div>
              ) : offline || isError ? (
                <RetryNotice message={offline ? 'No signal' : undefined} onRetry={() => refetch()} />
              ) : unanswered ? (
                <div role="status" aria-label="Loading">
                  <ListSkeleton rows={4} />
                </div>
              ) : null}
            </section>
          )}

          {empty && !city.isLondon && (
            <div data-testid="tonight-empty-city">
              <EmptyCityNote cityName={city.name} citySlug={city.slug} />
            </div>
          )}

          <p className="intro">
            What&rsquo;s on for bachata dancers in {city.name} tonight - socials, classes,
            warm-ups and after-parties happening in the next few hours.
            Browse the full{' '}
            <Link to={city.isLondon ? '/parties' : buildCityPath(city.slug, 'parties')}>parties listing</Link>{' '}
            and{' '}
            <Link to={city.isLondon ? '/classes' : buildCityPath(city.slug, 'classes')}>classes</Link>.
          </p>
        </div>
      </div>

      {serverTodayKey !== undefined && city.isLondon ? (
        <div className="tn-wk mb-8">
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
