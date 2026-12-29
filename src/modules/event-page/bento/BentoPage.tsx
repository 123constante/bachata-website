import { Suspense, memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { ReportProblemLink } from '@/lib/contactLinks';
import type { EventPageSnapshotOccurrence } from '@/modules/event-page/types';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { SITE_ORIGIN } from '@/lib/seo';
import { eventPageUrl } from '@/lib/seo/eventHref';
import { useEventPage } from '@/modules/event-page/useEventPage';
import { useRecordEventView } from '@/modules/event-page/useRecordEventView';
import { useEventGuestList } from '@/modules/event-page/hooks/useEventGuestList';
import { useGuestListRealtime } from '@/modules/event-page/hooks/useGuestListRealtime';
import {
  BentoGrid,
  BLOCK_COLORS,
  BLOCK_TITLES,
  type BentoBlockId,
  type GridBlockId,
} from '@/modules/event-page/bento/BentoGrid';
import { BentoTile } from '@/modules/event-page/bento/BentoTile';
import { CoverBlock } from '@/modules/event-page/bento/blocks/CoverBlock';
import { VideoBlock } from '@/modules/event-page/bento/blocks/VideoBlock';
import { pickPlayableVideo } from '@/lib/parseVenueVideoUrl';
import { DateBlock, tileBackOn } from '@/modules/event-page/bento/blocks/DateBlock';
import { DescriptionBlock } from '@/modules/event-page/bento/blocks/DescriptionBlock';
import { OrganiserCardBlock } from '@/modules/event-page/bento/blocks/OrganiserCardBlock';
import { MusicStylesRow } from '@/modules/event-page/bento/blocks/MusicStylesRow';
import { GroupChatBlock } from '@/modules/event-page/bento/blocks/GroupChatBlock';
import { GOING_CHECKIN_ENABLED } from '@/lib/goingCheckin';
import { RsvpBlockPlaceholder } from '@/modules/event-page/bento/blocks/RsvpBlockPlaceholder';
import { MoreEventsSection } from '@/modules/event-page/sections/MoreEventsSection';
import type { MoreEventsBlock } from '@/modules/event-page/sections/MoreEventsSection';
import { VenueBlock } from '@/modules/event-page/bento/blocks/VenueBlock';
import { useOccurrenceProgram, useProgramItems } from '@/modules/event-page/sections/EventScheduleGrid';
import { ScheduleBlock } from '@/modules/event-page/bento/blocks/ScheduleBlock';
import { PromoBlock } from '@/modules/event-page/bento/blocks/PromoBlock';
import { CityBlock } from '@/modules/event-page/bento/blocks/CityBlock';
import { GuestListBlock } from '@/modules/event-page/bento/blocks/GuestListBlock';
import { RaffleBlock } from '@/modules/event-page/bento/blocks/RaffleBlock';
import { DatesBlock } from '@/modules/event-page/bento/blocks/DatesBlock';
import { CourseCard } from '@/modules/event-page/bento/blocks/CourseCard';
import { BOOK_FIRST, JOIN_CLOSED, courseBookingOf, typedPrice } from '@/modules/event-page/bento/blocks/courseBooking';
import { ErrorScreen } from '@/modules/event-page/bento/blocks/ErrorScreen';
import { AddToCalendarChooser } from '@/modules/event-page/bento/modals/AddToCalendarChooser';
import { EventStickyActionBar } from '@/modules/event-page/bento/EventStickyActionBar';
import { EventShareButton, EventTopBoxes } from '@/modules/event-page/bento/EventTopBoxes';
import { keepResolvedKind, type PrimaryKind } from '@/modules/event-page/bento/primaryKind';
import { buildDirectionsUrl, nightUrl } from '@/modules/event-page/bento/utils/eventActions';
import { EventCancelledBanner } from '@/modules/event-page/bento/EventCancelledBanner';
import { EventPausedBanner, shareDateLabel } from '@/modules/event-page/bento/EventPausedBanner';
import { EventEndedRecord } from '@/modules/event-page/bento/EventEndedRecord';
import { selectLifecycleBanners } from '@/modules/event-page/bento/lifecycleBanner';
import { formatRunRange } from '@/modules/event-page/bento/utils/endedRun';
import { buildEventShareDescription } from '@/modules/event-page/endedShareDescription';
import { formatWallClockLocalIntl, instantToDate, type Instant, type WallClock, wallClockDateKey, wallClockTimeKey, wallClockToInstant } from '@/lib/time/wallClock';
import type { CalendarEventInput } from '@/modules/event-page/bento/utils/ics';
import { isPast } from '@/modules/event-page/bento/utils/pastEvent';
import { useEventRaffleConfig } from '@/hooks/useEventRaffleConfig';
import { raffleBoxShows, useRaffleEventBox } from '@/hooks/useRaffleEventBox';
import { getRaffleSessionId } from '@/lib/raffleSession';
import { buildEventJsonLd } from '@/lib/buildEventJsonLd';
import { buildJsonLdOffers } from './utils/ticketOfferUrl';
import type { LiveOffer } from '@/modules/tickets/ticketCheckoutApi';
import { useCheckoutReturn } from '@/hooks/useCheckoutReturn';
import { ENDED_DOOR_LABEL } from '@/lib/seo/eventPageSeoPolicy';
import { serialiseJsonLd } from '@/lib/serialiseJsonLd';
import { flags } from '@/lib/featureFlags';
import { parsePayment, payBarWords, paymentText } from '@/lib/paymentMethods';
import { FinishedNightCard, CancelledNightBar } from '@/modules/event-page/bento/NightNotes';
import { nextPublicNight } from '@/modules/event-page/bento/nextPublicNight';
import { formatKeyDayLabel, londonTodayKey } from '@/lib/londonDate';
import { RemovedExtraDateScreen, useRemovedExtraDate } from '@/modules/event-page/bento/RemovedExtraDateScreen';

type BentoPageProps = {
  eventId: string | null;
  occurrenceId: string | null;
  /** SEO slug for canonical URLs. When null, falls back to eventId. */
  eventSlug?: string | null;
  /** Set only when served at its short address; makes the page's own URL the subdomain origin. */
  subdomainLabel?: string | null;
  /** The organiser looking at their own page: no view is recorded. */
  preview?: boolean;
};

// Copy for the three non-ready states, surfaced through the shared pink-cover
// ErrorScreen. Kept centralised so the three branches don't drift in tone.
const ERROR_COPY: Record<
  'not-found' | 'error' | 'unavailable',
  { title: string; message: string }
> = {
  'not-found': {
    title: 'Event not found',
    message: "The event you're looking for doesn't exist or has been removed.",
  },
  error: {
    title: "Couldn't load this event",
    message: 'Please try again in a moment.',
  },
  unavailable: {
    title: 'Event not available yet',
    message: 'This event is not publicly available to view.',
  },
};

// Lazy, behind a same-size placeholder, to keep the going module out of
// /event/:id's first-load JS budget. RsvpBlock must not import anything that
// lives only in this route's chunk (see RsvpBlockPlaceholder).
const importRsvpBlock = () =>
  import('@/modules/event-page/bento/blocks/RsvpBlock').then((m) => ({ default: m.RsvpBlock }));
const RsvpBlock = lazyWithRetry(importRsvpBlock);

// Lazy, for the same budget reason: the level badge and rating card pull the level-rating
// modules (useSeriesLevelRating, levelRatingModel, pendingLevelRating), which the dancer
// app (/app/nights, /app/home) shares, so rollup cuts them into their own chunk. Static,
// that chunk was one more first-load request and +0.5 KB gz on /event/:id (R1a measure).
const importDerivedLevelBadge = () =>
  import('@/modules/event-page/bento/blocks/DerivedLevelBadge').then((m) => ({ default: m.DerivedLevelBadge }));
const importLevelRatingPrompt = () =>
  import('@/components/LevelRatingPrompt').then((m) => ({ default: m.LevelRatingPrompt }));
const DerivedLevelBadge = lazyWithRetry(importDerivedLevelBadge);
// Buyer checkout (S4): its own lazy chunk, requested only while flags.publicTicketing is on,
// so the flag-off /event/:id first load is unchanged.
const PROGRAM_HOOKS = { useOccurrenceProgram, useProgramItems };
const EventTicketsPage = lazyWithRetry(() => import('@/modules/tickets/EventTicketsPage'));
const LevelRatingPrompt = lazyWithRetry(importLevelRatingPrompt);

// Pre-hydration chunk warm-up (same pattern as FestivalDetail in
// src/pages/EventPage.tsx). The server renders these blocks in full, so client
// hydration suspends on the lazy chunks and their <Suspense> boundaries stay
// dehydrated for a network round-trip. Firing the imports at module scope --
// before hydrateRoot -- shrinks that window. Together with the memoised slots
// below (React #421: a boundary that receives new props while dehydrated is
// thrown away and client-rendered).
if (typeof document !== 'undefined') {
  // RsvpBlock only renders when the flag is on; off, the chunk is never fetched.
  if (GOING_CHECKIN_ENABLED) void importRsvpBlock().catch(() => {});
  void importDerivedLevelBadge().catch(() => {});
  void importLevelRatingPrompt().catch(() => {});
}

type RsvpSlotProps = {
  publicEventId: string | null;
  eventName: string | null;
  occurrenceId: string | null;
  occurrence: EventPageSnapshotOccurrence | null;
  seriesLifecycle: string | null;
  isCourse: boolean;
  courseLine: string | null;
};

// memo + primitive/referentially stable props: an ordinary BentoPage re-render
// during hydration must not hand the dehydrated <Suspense> new props.
// The "Who's going" tile (design A): count, people and the button come from
// src/modules/going (get_nights_going_v1 / set_my_going_v1), not the snapshot.
const RsvpSlot = memo(function RsvpSlot({
  publicEventId,
  eventName,
  occurrenceId,
  occurrence,
  seriesLifecycle,
  isCourse,
  courseLine,
}: RsvpSlotProps) {
  return (
    <Suspense fallback={<RsvpBlockPlaceholder />}>
      <RsvpBlock
        publicEventId={publicEventId}
        eventName={eventName}
        occurrenceId={occurrenceId}
        occurrence={occurrence}
        seriesLifecycle={seriesLifecycle}
        isCourse={isCourse}
        courseLine={courseLine}
      />
    </Suspense>
  );
});

type LevelSlotProps = {
  eventId: string;
  isCancelled: boolean;
  derivedLevel: ComponentProps<typeof DerivedLevelBadge>['derivedLevel'];
  levelVoteCount: ComponentProps<typeof DerivedLevelBadge>['levelVoteCount'];
};

const LevelSlot = memo(function LevelSlot({ eventId, isCancelled, derivedLevel, levelVoteCount }: LevelSlotProps) {
  const badge = <DerivedLevelBadge derivedLevel={derivedLevel} levelVoteCount={levelVoteCount} />;
  return (
    <Suspense fallback={null}>
      {isCancelled ? (
        // The heading shows only with a level under it: below the vote threshold the badge is null (no orphan heading).
        derivedLevel ? <>
          {/* Same heading as LevelRatingPrompt (src/components/LevelRatingPrompt.tsx), kept inline: importing it would pull the lazy chunk in. */}
          <h2 className="-mx-2 my-0 px-0 pb-[9px] pt-[11px] text-center text-[16px] font-medium uppercase leading-[1.4] tracking-[0.04em] text-[#b38a4e]">Dance level at the Social</h2>
          {badge}
        </> : null
      ) : <LevelRatingPrompt seriesId={eventId} fallback={badge} />}
    </Suspense>
  );
});

// Loading shimmer placeholder sized to fill a tile's content region.
// Series-termination arc P4b. MoreEventsSection renders twice on an ended page
// -- the forward door above the grid, the usual strip below it -- and these two
// sets partition its content so nothing appears in both. Module scope, not
// inline literals: a fresh array each render would change MoreEventsSection's
// prop identity on every parent render for no reason.
const DOOR_BLOCKS: readonly MoreEventsBlock[] = ['organiser'];
const BOTTOM_BLOCKS: readonly MoreEventsBlock[] = ['thisWeek', 'calendarPill'];

const TileShimmer = () => (
  <div className="min-h-[24px] flex-1 animate-pulse rounded-md bg-white/20" />
);

export const BentoPage = ({ eventId, occurrenceId, eventSlug: resolvedEventSlug, subdomainLabel = null, preview = false }: BentoPageProps) => {
  const pageUrl = eventPageUrl({ origin: SITE_ORIGIN, subdomainLabel, slug: resolvedEventSlug, id: eventId });
  const { snapshot, pageModel } = useEventPage(eventId, occurrenceId);
  // Flag organiserExtraDate: a link to a removed extra date says so (screen) instead of silently showing the next night.
  const removed = useRemovedExtraDate(occurrenceId, snapshot);

  // Phase 6D -- drives whether the bento grid reserves a slot for the raffle
  // tile. When the event has no raffle (config.enabled === false), 'raffle' is
  // added to hiddenBlocks below so the packer skips it entirely. RaffleBlock
  // also fetches this internally, but keeping it here is the single source of
  // truth for grid layout.
  const raffleSessionId = typeof window !== 'undefined' ? getRaffleSessionId() : null;
  const { config: raffleConfig } = useEventRaffleConfig(flags.raffleV2 ? null : (eventId ?? null), raffleSessionId);

  // Guest list fetched once at page level. React Query dedupes by key
  // so GuestListBlock (which self-fetches) hits the same cache. The
  // realtime subscription is mounted here so it stays active for the
  // entire page lifetime and streams INSERTs into the shared cache.
  // The night is the snapshot's own, which wins over a stale ?occurrenceId; null (nothing asked, nothing
  // sent) until the snapshot is in. The raffle box below asks about the same night.
  const shownNight = snapshot ? snapshot.occurrenceId ?? occurrenceId : null;
  // Mount-time 3s-delay view recording, against the night on screen (B29): it waits for the snapshot,
  // so a visit to the plain link is counted for the night shown.
  // Nothing is counted on the "date is no longer on" screen: no night was shown.
  useRecordEventView(!preview && snapshot && !removed.pending && !removed.removedKey ? eventId : null, 'public_event_page', shownNight);
  const { data: guestList } = useEventGuestList(eventId, shownNight);
  useGuestListRealtime(eventId, shownNight);
  // The typed name outlives a night change: the tile unmounts while the next night loads.
  const guestNameDraft = useRef('');
  const readNameDraft = useCallback(() => guestNameDraft.current, []);
  const saveNameDraft = useCallback((name: string) => { guestNameDraft.current = name; }, []);

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [ticketsOpen, setTicketsOpen] = useState(false);
  // Flag eventSheetBar: the bar reports its big button so the quick row can drop a duplicate Directions.
  // P260: the kind is stored WITH its night. The callback closes over nightKey (new identity per night),
  // so the bar's effect re-fires once per switch even when the new night's kind equals the old one.
  const barNight = shownNight ?? occurrenceId; // B24: the resolved night wins over a stale URL id
  // A paused series shows its last night: a shared link must not pin it, or it opens that night after it resumes.
  const shareNight = pageModel.page.isPaused ? '' : shownNight; // '' drops a night already in the address
  const nightKey = `${eventId}|${barNight ?? ''}`;
  // The date on screen: the snapshot's resolved one, which wins over a stale ?occurrenceId. Not asked before
  // the snapshot is in, so the box is never about another date.
  const raffleBox = useRaffleEventBox(snapshot ? eventId : null, snapshot?.occurrenceId ?? occurrenceId);
  const [primaryState, setPrimaryState] = useState<{ key: string; kind: PrimaryKind } | null>(null);
  const onPrimaryKind = useCallback(
    (k: PrimaryKind) =>
      setPrimaryState((prev) => ({ key: nightKey, kind: keepResolvedKind(prev?.key === nightKey ? prev.kind : null, k) })),
    [nightKey],
  );
  // TICKET_LEAD_IN_SITE: false on server + first render (hydration-safe); the sticky bar's probe flips it.
  // The series' ticket types are not in the page snapshot (only the organiser's own offers are), so
  // server HTML keeps her URL: open owner decision, see the design record.
  // Stored with the night it is about (fix2 1c): after a night switch the old night's answer
  // no longer counts, so the JSON-LD cannot keep our URL for a night that is not live.
  const [ticketingLiveFor, setTicketingLiveFor] = useState<{ night: string | null; live: boolean; offers: LiveOffer[] }>({ night: null, live: false, offers: [] });
  const onTicketingLive = useCallback((live: boolean, night: string | null, offers: LiveOffer[]) => {
    setTicketingLiveFor((prev) => (prev.live === live && prev.night === night && prev.offers === offers ? prev : { night, live, offers }));
  }, []);
  const closeTickets = useCallback(() => setTicketsOpen(false), []);

  const occurrence = snapshot?.occurrenceEffective ?? null;
  // Flag organiserExtraDate: while the removed-date check is pending the page stays on its loading state,
  // so no 'ready' gate (title, banners, night cards, sticky bar, sheets) shows the other night.
  const state = removed.pending ? 'loading' : pageModel.page.state;
  // Festivals carry true-UTC instants in pageModel.dates; ordinary events carry a naive London wall
  // clock stamped +00 on the occurrence, shown as-stored (never Intl-converted), so read it as UTC.
  const festivalDates = (pageModel as { dates?: { startsAt?: Instant | null; endsAt?: Instant | null; timezone?: string | null } | null }).dates;
  const wallPseudoIso = (wc: WallClock | null | undefined): string | null => {
    const d = wallClockDateKey(wc);
    if (!d) return null;
    return `${d}T${wallClockTimeKey(wc) ?? '00:00'}:00.000Z`;
  };
  const festStart = instantToDate(festivalDates?.startsAt);
  const festEnd = instantToDate(festivalDates?.endsAt);
  const ticketsStartIso = festStart ? festStart.toISOString() : wallPseudoIso(occurrence?.startsAt);
  const ticketsEndIso = festEnd ? festEnd.toISOString() : wallPseudoIso(occurrence?.endsAt);
  const dateLineOpts: Intl.DateTimeFormatOptions = {
    weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit',
  };
  const ticketsDateLine = festStart
    ? new Intl.DateTimeFormat('en-GB', { ...dateLineOpts, timeZone: festivalDates?.timezone ?? 'Europe/London' })
        .format(festStart).replace(',', '')
    : (formatWallClockLocalIntl(occurrence?.startsAt, dateLineOpts)?.replace(',', '') ?? null);
  const isLoading = state === 'loading';
  // Past-event logic runs only on ready pages. Not-found / error / unavailable
  // short-circuit above; loading would race since occurrence is null then.
  //
  // SSR hydration-safety: the client isPast() uses Date.now() (6h grace), so a
  // server render and a later client hydration can disagree and mismatch. The
  // FIRST render uses the snapshot's server-computed occurrence.isPast (identical
  // on both sides via the dehydrated cache); after mount, refine with the
  // grace-period clock — usually a no-op, only differs inside the 6h window.
  const [past, setPast] = useState<boolean>(() =>
    state === 'ready' ? Boolean(occurrence?.isPast) : false,
  );
  useEffect(() => {
    setPast(state === 'ready' ? isPast(occurrence) : false);
  }, [state, occurrence]);

  // Series-termination arc P4. The SERIES has stopped for good -- not to be
  // confused with `past` above, which is a property of the one occurrence being
  // viewed and is equally true of last Tuesday on a class that still runs every
  // week. Null runRange (no ended_on in the payload) is a live state, not a
  // defensive one: it is what every page serves until the P4a migration lands.
  const isEnded = state === 'ready' && pageModel.page.isEnded;
  const runRange = isEnded
    ? formatRunRange(pageModel.page.ranFrom, pageModel.page.endedOn)
    : null;

  // "There is nothing here to act on any more", by EITHER route: this occurrence
  // is behind us, or the SERIES has stopped for good. Every affordance that
  // offers a dancer an action on a date reads this rather than `past` alone.
  //
  // They are not the same fact and the gap is REACHABLE, not theoretical. isPast()
  // adds a 6-hour grace window (dancers may still be socialising), so a series
  // ended on the day of its final night -- which P2 permits, ended_on <= today --
  // has `past === false` until about 04:00 the next morning. In that window the
  // tombstone used to render a guest list, promo codes, a group-chat CTA and an
  // "add to calendar" for a run that will never happen again. Ticket suppression
  // was already written this way, on exactly this reasoning; its siblings were
  // not, and the comment on the ticket line asserted the coincidence held.
  const over = past || isEnded;
  // Back from Stripe without paying: the sheet opens again, on the same terms as the bar's button.
  // Nothing coming on a repeating event (noComingDate.ts): no night to sell, sign up for or put in a calendar.
  const noDate = snapshot?.noDate === true;
  const canSellHere = flags.publicTicketing && !noDate && !over && !occurrence?.isCancelled && !pageModel.page.isPaused;
  const reopenTickets = useCallback(() => { if (canSellHere) setTicketsOpen(true); }, [canSellHere]);
  useCheckoutReturn(reopenTickets, state === 'ready');
  // One copy for the bar and the quick row.
  const shareSubtitle =
    [shareDateLabel(flags.pauseUntil, pageModel.page.isPaused, pageModel.page.backOn, pageModel.schedule.dateLabel), pageModel.location.venueName]
      .filter(Boolean)
      .join(' at ') || null;

  // Night notes (brief #2148). Per-night truth: the occurrence on screen, not the series.
  // Whole-series cancelled, paused and ended pages keep today's banners.
  const nightNotesOn = state === 'ready' && !isEnded && !pageModel.page.isPaused;
  const nightCancelled = nightNotesOn && !!occurrence?.isCancelled && !pageModel.page.isCancelled;
  const nightFinished = nightNotesOn && past && !occurrence?.isCancelled;
  const nextNight = nightCancelled || nightFinished
    ? nextPublicNight(
        snapshot?.occurrences ?? [],
        barNight,
        resolvedEventSlug ?? eventId,
        londonTodayKey(),
      )
    : null;
  const shownNightLabel = formatKeyDayLabel(
    wallClockDateKey(occurrence?.localDate ?? occurrence?.startsAt),
  );

  // No useSeo() here, and that is deliberate. /event/:id is a React Router
  // FRAMEWORK route, so its meta() export owns the document head -- title,
  // description, canonical, og/twitter -- including the ended-run copy this
  // page's tombstone mirrors (app/routes/event.tsx, buildEventShareDescription).
  // Every framework route THAT RENDERS A PAGE wraps in InitialVisiblePageTransition,
  // which sets RouteOwnsHeadContext, and useSeo() returns before touching the head
  // under it. Read that qualifier as load-bearing: routes/catchall.tsx is a
  // framework route too and deliberately does NOT wrap, so the pages it hosts still
  // use useSeo as their SOLE head manager. Counted across the 33 components that
  // called useSeo when this census was taken -- 18 still do -- because the shape
  // matters more than the total:
  //
  //   15  reachable ONLY through a framework route -- inert, and all 15 are now
  //       deleted: these three in W17/W19, the other 12 in W22 (the six seo/
  //       landing pages, FestivalHub, and the five detail pages -- Dancer, DJ,
  //       Teacher, Organiser, VenueEntity). Nothing is left in this bucket, so a
  //       useSeo call you find today is LIVE on at least one of its URLs.
  //   15  reachable ONLY through the catchall -- LIVE (Dancers, DJs, SearchResults,
  //       Venues, Tonight, Cities, ...). Deleting one drops that page's title,
  //       description and canonical to root.tsx's site-wide defaults.
  //    3  Index, Parties and Classes -- reachable BOTH ways, and the trap. Each has
  //       a framework route (/parties, /classes, /city/:slug) AND a catchall mount
  //       (/city/:slug/parties, /city/:slug/classes, /city/:slug/calendar --
  //       AnimatedRoutes.tsx, plain PageTransition, no provider). Their useSeo is
  //       dead on the first URL and LIVE on the second. Do not read "it has a
  //       framework route" as "its useSeo is dead".
  //
  // So none of this generalises from these three files by route type alone --
  // check where the component is MOUNTED, both ways, before deleting another.
  //
  // A useSeo(buildSeoForRoute('event.detail', ...)) call stood here and had been
  // inert since S4 (2026-07-05) while reading as the live head manager -- which is
  // how arc W17 came to be filed as "the client overwrites the ended
  // og:description". It does not: measured on prod 2026-09-04, the hydrated DOM of
  // an ended event still carries the loader's sentence. On THIS page, change the
  // head in app/routes/event.tsx's meta().
  //
  // DELETED rather than annotated-and-kept, which is what OrganiserProfile.tsx and
  // TeacherProfile.tsx do with their own inert calls. The reason is NOT that theirs
  // agree with their route while this one disagreed -- an earlier draft of this
  // comment said that and it is false, caught in review: app/routes/organiser.tsx
  // overrides `description` with the truncated bio, and both routes have a locked /
  // no-data meta() branch, so a woken call there would contradict the document too.
  // Their "kept correct anyway" note claims more than it can. The reason to delete
  // is simpler and survives that correction: the call was dead, and if some future
  // wrapper change woke it, it would write buildSeoForRoute's template ending
  // "dates, line-up, location and tickets" over an ended run's tombstone copy --
  // exactly the bug W17 imagined. That is not a fallback worth keeping.

  const calendarInput: CalendarEventInput | null = useMemo(() => {
    if (!eventId) return null;
    return {
      eventId,
      occurrenceId: shownNight,
      title: pageModel.identity.title,
      startIso: occurrence?.startsAt ?? null,
      endIso: occurrence?.endsAt ?? null,
      allDay: pageModel.schedule.timeToBeConfirmed === true,
      timezone: occurrence?.timezone ?? pageModel.schedule.timezoneLabel ?? null,
      description: pageModel.description.body ?? null,
      locationName: pageModel.location.venueName ?? null,
      locationAddress: pageModel.location.address ?? null,
      pageUrl: typeof window !== 'undefined' ? nightUrl(shareNight) : '',
    };
  }, [eventId, pageModel, occurrence, shownNight, shareNight]);

  // The first playable video URL (YouTube/Vimeo/direct upload) on the series, or
  // null. Drives both the dedicated video tile and its hide-logic.
  const eventVideo = useMemo(
    () => pickPlayableVideo(pageModel.videoUrls),
    [pageModel.videoUrls],
  );

  const isMultiDateType =
    pageModel.identity.eventFormat === 'course' ||
    (pageModel.identity.eventFormat === null && pageModel.identity.eventType === 'course');

  // Compute which blocks are hidden. Driven by content: a block is hidden iff
  // it has nothing meaningful to show. The BentoGrid packer skips these so no
  // empty grid cells are left behind.
  //
  // During the loading state, nothing is hidden -- every tile renders as a
  // shimmer so the skeleton footprint matches the eventual content layout.
  const hiddenBlocks = useMemo<Set<BentoBlockId>>(() => {
    const hidden = new Set<BentoBlockId>();
    // The top of the page (flyer, date, city/promo, venue) is drawn by EventTopBoxes, not the grid.
    for (const id of ['cover', 'date', 'city', 'venue', 'promo'] as const) hidden.add(id);
    if (isLoading) return hidden;

    const hasPromo = pageModel.promoCodes.items.length > 0 && !over;
    // Promo and City are mutually exclusive -- they share the top-right 1-col
    // slot next to Date. Whichever one is not showing is marked hidden.
    if (hasPromo) {
      hidden.add('city');
    } else {
      hidden.add('promo');
    }

    // Venue hides when there's no identity to show. Matches VenueBlock's own
    // internal null-return, but hiding at this layer keeps the grid cell out.
    const hasVenue = Boolean(pageModel.location.venueName || pageModel.location.address);
    if (!hasVenue) hidden.add('venue');

    // Description hides when body is empty. Same null-return guard as
    // DescriptionBlock.
    const body = pageModel.description.body;
    if (!body || !body.trim()) hidden.add('description');

    // Guest list hides when disabled, past event, or data hasn't resolved yet.
    if (over || noDate || !guestList || !guestList.enabled) hidden.add('guest');

    // Organiser card hides when no organiser is linked. Per the Phase 1
    // decision: every event should have one, so this is a defensive guard.
    if (!snapshot || snapshot.organisers.length === 0) hidden.add('organiser-card');

    // Phase 6D -- raffle tile hides when no raffle configured on this event.
    // While raffleConfig is still loading we keep the slot in (renders a
    // shimmer); once the answer arrives, an absent or disabled raffle hides
    // the tile so no empty cell or "Prize pool unlocking soon" placeholder
    // appears in the grid.
    if (!flags.raffleV2 && raffleConfig && !raffleConfig.enabled) hidden.add('raffle');

    // Off, not answered yet, or failed: no raffle box. V2 also needs something to show on this date
    // (a past date without a winner has none); the old tile shows its own winner.
    if (!(flags.raffleV2 ? raffleBoxShows(raffleBox) : raffleBox?.on)) hidden.add('raffle');

    // Raffle also hides on a cancelled occurrence — a cancelled date must not
    // advertise a prize draw or show a past winner (raffle audit #1).
    if (pageModel.schedule.isCancelled) hidden.add('raffle');

    // Same rule one scope up (arc P4): a series that will never run again must
    // not advertise a prize draw. Measured on prod before this landed -- the
    // ended course still rendered "ENTRIES CLOSED -- WINNER DRAWN SOON", a
    // pending promise on a page whose whole job is to say nothing is pending.
    // Note `past` does NOT cover this: the raffle is deliberately visible on a
    // past date of a series that still runs, so the winner can be seen.
    if (isEnded) hidden.add('raffle');

    // 'dates' slot is shown only for bounded courses (Weeks Ladder).
    // Layout is driven by SHAPE, not genre: an ongoing class/party/social renders
    // the clean per-day SCHEDULE tile, so it must not enumerate its whole
    // materialised year. Only format='course' earns the date list.
    // COALESCE: eventFormat is null for legacy-only events; fall back to eventType.
    if (!snapshot || snapshot.occurrences.length <= 1 || !isMultiDateType) hidden.add('dates');

    // A paused series renders the on-hiatus banner ("no upcoming dates"); the
    // dates ladder must not contradict it by enumerating future occurrences.
    if (pageModel.page.isPaused) hidden.add('dates');

    // A course's day, time, title and teacher sit on the Classes card, so no separate Schedule box.
    // Without that card (one date, paused) the Schedule box stays.
    if (isMultiDateType && !hidden.has('dates')) hidden.add('schedule');

    // Video tile hides when there's no playable video URL on the series.
    if (!eventVideo) hidden.add('video');

    return hidden;
  }, [isLoading, past, isEnded, over, noDate, pageModel, guestList, raffleConfig, raffleBox, snapshot, eventVideo, isMultiDateType]);

  if (state === 'ready' && removed.removedKey) {
    return (
      <GlobalLayout
        breadcrumbs={buildBreadcrumbs('event.detail', {
          entityName: pageModel.identity.title,
          eventType: pageModel.identity.eventType,
          isLoading: false,
        })}
        gradientPalette="bento"
        floatingCount={0}
      >
        <RemovedExtraDateScreen
          removedKey={removed.removedKey}
          title={pageModel.identity.title}
          eventKey={resolvedEventSlug ?? eventId}
          snapshot={snapshot}
          isPaused={pageModel.page.isPaused}
          isEnded={pageModel.page.isEnded}
          todayKey={londonTodayKey()}
        />
      </GlobalLayout>
    );
  }

  if (state === 'not-found' || state === 'error' || state === 'unavailable') {
    const copy = ERROR_COPY[state];
    return (
      <GlobalLayout
        breadcrumbs={buildBreadcrumbs('event.detail', {
          entityName: undefined,
          eventType: undefined,
          isLoading: true,
        })}
        // No emoji and no title text on error states -- the page chrome
        // (breadcrumb + gradient) frames the page; the ErrorScreen below
        // owns the messaging. Avoids any generic stand-in like 'Event'.
        hero={{ titleWhite: '', titleOrange: '' }}
        gradientPalette="bento"
        floatingCount={0}
      >
        <div
          className="fixed inset-0 -z-20 pointer-events-none"
          style={{ background: 'hsl(var(--bento-surface))' }}
          aria-hidden="true"
        />
        <ErrorScreen
          variant={state}
          title={copy.title}
          message={copy.message}
          eventId={eventId}
          occurrenceId={occurrenceId}
        />
      </GlobalLayout>
    );
  }

  const coverImageUrl = snapshot?.event.imageUrl ?? null;
  // Directions and calendar boxes: only for a night that can still happen.
  const nightLive = !over && !occurrence?.isCancelled && !pageModel.page.isCancelled && !pageModel.page.isPaused;
  // The bottom bar sells (her link, our tickets) or says how to pay. With no link and no in-site
  // ticketing it is the orange how-to-pay bar alone, upcoming nights only (owner pick 2026-12-22).
  const barTicketUrl = over || !!occurrence?.isCancelled || pageModel.page.isPaused ? null : pageModel.actions.ticketUrl;
  const barInSite = canSellHere;
  // Only a live answer about the night on screen counts (night switch: the old night's answer is stale).
  const offersLive = ticketingLiveFor.live && ticketingLiveFor.night === (barNight);
  // Course price, late joining and the bar's words (courseBooking.ts decides). Null = not a course.
  const courseView = isMultiDateType && snapshot
    ? courseBookingOf(snapshot, { hasLink: !!pageModel.actions.ticketUrl, ownTicketsLive: offersLive })
    : null;
  const courseBar = nightLive && courseView ? courseView.bar : null;
  // The words follow the night on screen: the snapshot's no_door is this night's.
  // A course with no booking link is booked with the organiser, rule set or not (drop-in aside).
  const bookFirst = isMultiDateType && !barTicketUrl && snapshot?.event.signupRule !== 'drop_in';
  // The page's how-to-pay line: the link is not a way to pay here, "Free" stands alone, and no "door" on a
  // night with no door. A course the organiser set to book first can still be paid at the door; with no rule
  // set and no link, the page only says to book first, so "door" is left out.
  const noDoorWord = snapshot?.noDoor || (bookFirst && snapshot?.event.signupRule !== 'sign_up_first');
  const picked = parsePayment(pageModel.eventInfo.paymentMethods).filter((m) => m !== 'ticket_link' && !(m === 'door' && noDoorWord));
  const coursePay = isMultiDateType && nightLive ? paymentText(picked.includes('free') ? ['free'] : picked) : null;
  const barPayWords = state === 'ready' && nightLive && !removed.removedKey
    ? courseBar?.kind === 'words' ? courseBar.words : payBarWords({ stored: pageModel.eventInfo.paymentMethods, noDoor: snapshot?.noDoor ?? false, signupRule: bookFirst ? 'sign_up_first' : snapshot?.event.signupRule })
    : null;
  const showBar = !removed.pending && !noDate && Boolean(barTicketUrl || barInSite || barPayWords);
  const showPromoInTop = pageModel.promoCodes.items.length > 0 && !over;

  const renderBlock = (id: GridBlockId) => {
    if (isLoading) {
      // Cover gets its own tinted shimmer (no title strip) so the skeleton
      // mirrors the real cover tile which also has no title strip.
      if (id === 'cover') {
        return (
          <div
            className="h-full w-full animate-pulse rounded-[22px] bg-white/20"
          />
        );
      }
      return (
        <BentoTile title="" color={BLOCK_COLORS[id]}>
          <TileShimmer />
        </BentoTile>
      );
    }

    switch (id) {
      case 'cover':
        return (
          <CoverBlock
            imageUrl={coverImageUrl}
            galleryUrls={pageModel.galleryUrls}
            title={pageModel.identity.title}
            isCancelled={pageModel.page.isCancelled}
            isCourse={isMultiDateType}
          />
        );
      case 'date':
        return (
          <DateBlock
            occurrence={occurrence}
            noDate={noDate}
            isEnded={isEnded || (isMultiDateType && snapshot?.course?.finished === true)}
            isCourse={isMultiDateType}
            // pause-until W7: a paused series' tile shows the back-on date the banner names.
            backOn={tileBackOn(flags.pauseUntil, pageModel.page.isPaused, pageModel.page.backOn)}
            // DateBlock still renders the date when past -- just not clickable.
            onClick={over || noDate ? undefined : () => setCalendarOpen(true)}
          />
        );
      case 'dates':
        if (!snapshot) return null;
        return isMultiDateType ? (
          <CourseCard
            eventId={eventId}
            course={snapshot.course}
            occurrences={snapshot.occurrences}
            currentOccurrenceId={barNight}
            level={pageModel.identity.level}
            booking={courseView ? { ...courseView, pay: coursePay } : undefined}
          />
        ) : (
          <DatesBlock
            occurrences={snapshot.occurrences}
            currentOccurrenceId={barNight}
          />
        );
      case 'description':
        return <DescriptionBlock body={pageModel.description.body} />;
      case 'venue':
        // When the standalone CityBlock is hidden (because PromoBlock is
        // occupying the top-right slot), fold the city name into Venue as a
        // third line so the city is still visible somewhere on the page.
        return (
          <VenueBlock
            location={pageModel.location}
            showCityLine={showPromoInTop}
            eventId={eventId}
            occurrenceId={pageModel.identity.occurrenceId}
          />
        );
      case 'organiser-card':
        return snapshot ? (
          <OrganiserCardBlock
            eventId={eventId}
            organisers={snapshot.organisers}
            card={snapshot.organiserCard}
          />
        ) : null;
      case 'schedule':
        // ADR-007 Phase 4 (2026-05-18) -- when no ?occurrenceId is in the URL,
        // fall back to the snapshot's resolved occurrenceId (server-picked next
        // upcoming). This makes per-date programs visible by default; without
        // it, /event/<id> showed series-level program even when the user had
        // edited a specific date.
        return (
          <ScheduleBlock
            eventId={eventId}
            occurrenceId={barNight}
            occurrenceCancelled={!!occurrence?.isCancelled}
            fallbackTimeLabel={pageModel.schedule.timeLabel}
            timeToBeConfirmed={pageModel.schedule.timeToBeConfirmed}
            occurrenceDate={wallClockDateKey(occurrence?.localDate ?? occurrence?.startsAt)}
          />
        );
      case 'promo':
        return <PromoBlock codes={pageModel.promoCodes.items} />;
      case 'city':
        return (
          <CityBlock
            cityId={pageModel.location.cityId}
            cityName={pageModel.location.cityName}
          />
        );
      case 'guest':
        return (
          <GuestListBlock
            key={shownNight ?? ''}
            eventId={eventId}
            occurrenceId={shownNight}
            readNameDraft={readNameDraft}
            saveNameDraft={saveNameDraft}
            eventStartIso={occurrence?.startsAt ?? null}
            eventTimezone={
              occurrence?.timezone ?? pageModel.schedule.timezoneLabel ?? null
            }
            eventEndIso={occurrence?.endsAt ?? null}
            cancelled={!!occurrence?.isCancelled || pageModel.page.isCancelled}
          />
        );
      case 'raffle':
        return <RaffleBlock eventId={eventId} box={raffleBox} isCourse={isMultiDateType} />;
      case 'video':
        return eventVideo ? (
          <VideoBlock video={eventVideo} poster={coverImageUrl} title={pageModel.identity.title} />
        ) : null;
      default:
        return <BentoTile title={BLOCK_TITLES[id]} color={BLOCK_COLORS[id]} />;
    }
  };

  // Which lifecycle banners to show, in render order -- 'ended' STACKS above a
  // cancellation rather than replacing it, so this is a list. Empty until the
  // snapshot is ready. See selectLifecycleBanners for the precedence rules.
  const lifecycleBanners =
    state === 'ready' ? selectLifecycleBanners(pageModel.page) : [];

  // Schema.org Event node, or null when the page must carry none (a paused
  // series: see src/lib/seo/eventPageSeoPolicy).
  const jsonLdOffers = snapshot
    ? buildJsonLdOffers(
        offersLive,
        pageUrl,
        pageModel.actions.ticketUrl,
        (snapshot.event.tickets ?? []).filter((t) => !t.kind),
        ticketingLiveFor.offers,
      )
    : [];
  // The typed course price is offered only when nothing else has a price and joining is still open.
  const offerCoursePrice = isMultiDateType && !offersLive && courseView?.join?.open !== false && !jsonLdOffers.some((o) => o.price);
  const coursePrice = offerCoursePrice && snapshot ? typedPrice(snapshot, 'course') : null;
  if (coursePrice !== null) {
    jsonLdOffers.push({ url: pageModel.actions.ticketUrl, name: 'Whole course', price: String(coursePrice), currency: 'GBP' });
  }
  // A finished course, or a course class already over, is no longer an event to sell or schedule.
  const courseOver = isMultiDateType && (past || snapshot?.course?.finished === true);
  const eventJsonLd =
    // Google takes no Event without a start date, so an event with no coming date has no node (as a paused one).
    state === 'ready' && snapshot && !courseOver && !noDate
      ? buildEventJsonLd({
        name: pageModel.identity.title,
        // Stable canonical slug URL, identical on server and client (the
        // slug rides in via props from the dehydrated snapshot). Reading
        // window.location.pathname on the client but the UUID on the
        // server made this serialized JSON-LD differ across hydration.
        url: pageUrl,
        // JSON-LD startDate/endDate feed Google as REAL instants, so
        // convert the stored wall clock through the event tz. Emitting
        // the naive stamp made every BST event read 1h late.
        // A date with no timed session publishes its DATE only (schema.org Date), never the
        // series default time (admin 20261109920000, src/lib/time/wallClock.ts, TBC section).
        startDate: pageModel.schedule.timeToBeConfirmed
          ? wallClockDateKey(occurrence?.startsAt ?? occurrence?.localDate) ?? ''
          : wallClockToInstant(
            occurrence?.startsAt ?? snapshot.event.date ?? null,
            occurrence?.timezone ?? snapshot.event.timezone ?? 'Europe/London',
          )?.toISOString() ?? '',
        endDate: pageModel.schedule.timeToBeConfirmed
          ? null
          : wallClockToInstant(
            occurrence?.endsAt ?? null,
            occurrence?.timezone ?? snapshot.event.timezone ?? 'Europe/London',
          )?.toISOString() ?? null,
        // Series-termination arc P4b. The SAME sentence og:description
        // carries, from the SAME owner -- runNoun's docblock warns that
        // two copies of this copy would drift, and that the drift would
        // only ever be visible in a share preview. Without it the rich
        // result kept the stored sales pitch ("Join me every Sunday this
        // June") on a page whose banner says the run has finished.
        // The second `isFestival` argument is gone (arc W14): the helper
        // no longer branches on it, now that FestivalDetail renders the
        // ended treatment too.
        description: isEnded
          ? buildEventShareDescription(snapshot)
          : pageModel.description.body,
        image: snapshot.event.imageUrl ? [snapshot.event.imageUrl] : null,
        isCancelled: occurrence?.isCancelled ?? false,
        // The lifecycle FACT. What it means for the node (none for paused, no
        // offers for ended) is eventJsonLdPolicy's call, not this call site's.
        lifecycleStatus: snapshot.event.lifecycleStatus,
        venue: snapshot.locationDefault?.venue
          ? {
              name: snapshot.locationDefault.venue.name,
              address: snapshot.locationDefault.venue.address,
              postcode: snapshot.locationDefault.venue.postcode,
              city: snapshot.locationDefault.city?.name,
            }
          : { city: snapshot.locationDefault?.city?.name ?? null },
        // A resolved organiser row with no displayName is not evidence
        // that WE run the night: naming ourselves here republished the
        // same misattribution the builder's fallback was struck for, one
        // level up. No name, no organizer node. Row zero deliberately --
        // buildEventPageModel.ts:119 defines the primary organiser as
        // organisers[0], so searching the list for any named organiser
        // would credit a non-primary and disagree with the page body.
        organiser: snapshot.organisers[0]?.displayName
          ? {
              name: snapshot.organisers[0].displayName,
              url: snapshot.organisers[0].website,
            }
          : null,
        performers: [
          ...(occurrence?.lineup?.teachers ?? []).map((p) => ({
            name: p.displayName ?? '',
            type: 'Person' as const,
          })),
          ...(occurrence?.lineup?.djs ?? []).map((p) => ({
            name: p.displayName ?? '',
            type: 'Person' as const,
          })),
        ],
        offers: jsonLdOffers,
        // Organiser link-only Offer when there are no price rows; hidden while our own Buy is live.
        ticketLink: offersLive || courseBar?.kind === 'words' ? null : pageModel.actions.ticketUrl,
      })
      : null;

  return (
    <GlobalLayout
      breadcrumbs={buildBreadcrumbs('event.detail', {
          entityName: state === 'ready' ? pageModel.identity.title : undefined,
          eventType: state === 'ready' ? pageModel.identity.eventType : undefined,
          isLoading: state !== 'ready',
        })}
      canonicalUrl={pageUrl}
      // The share icon sits on the breadcrumb row, top right (round 2 mockup).
      headerActions={state === 'ready' ? <EventShareButton eventId={eventId} title={pageModel.identity.title} subtitle={shareSubtitle} night={shareNight} /> : undefined}
      // No emoji -- title-only hero (the first GlobalLayout consumer to do
      // this). titleOrange is gated on state === 'ready' so the loading
      // window shows an empty hero rather than the 'Event' fallback that
      // buildEventPageModel returns when snapshot is null.
      hero={{
        titleWhite: '',
        titleOrange: state === 'ready' ? pageModel.identity.title : '',
      }}
      gradientPalette="bento"
      floatingCount={0}
    >
      {/* Velvet backdrop sits at -z-20, beneath GlobalLayout's bento-tinted
          gradient at -z-10. Preserves the original "themed surface, like a
          Spotify now-playing screen" velvet base from the pre-migration outer
          wrapper, while letting the new brass/plum/velvet gradient play on top. */}
      <div
        className="fixed inset-0 -z-20 pointer-events-none"
        style={{ background: 'hsl(var(--bento-surface))' }}
        aria-hidden="true"
      />

      {/* ONE sticky wrapper for the whole stack. The banners used to carry
          `sticky top-[60px]` individually, which was fine while only one could
          ever render -- two siblings sharing a top offset overlap on scroll
          instead of stacking. Only cancelled and paused reach here now; 'ended'
          is stated once, by the record card below. */}
      {lifecycleBanners.length > 0 && (
        <div className="sticky top-[var(--app-header-h,60px)] z-30 w-full">
          {lifecycleBanners.map((banner) =>
            banner === 'cancelled' ? (
              <EventCancelledBanner
                isCourse={isMultiDateType}
                key={banner}
                reasonLabel={pageModel.page.cancellationReasonLabel}
              />
            ) : (
              <EventPausedBanner
                key={banner}
                backOn={flags.pauseUntil ? pageModel.page.backOn ?? null : null}
                pauseUntil={flags.pauseUntil}
              />
            ),
          )}
        </div>
      )}

      {nightCancelled && (
        <div className="sticky top-[var(--app-header-h,60px)] z-30 w-full">
          <CancelledNightBar
            reasonLabel={occurrence?.cancellationReasonLabel ?? pageModel.page.cancellationReasonLabel}
            next={nextNight}
          />
        </div>
      )}

      <div
        className="mx-auto w-full max-w-[430px] px-2 pt-4"
        style={{
          paddingBottom: 'calc(160px + env(safe-area-inset-bottom))',
          color: 'hsl(var(--bento-fg))',
          filter: pageModel.page.isCancelled ? 'saturate(0.78)' : undefined,
          opacity: pageModel.page.isCancelled ? 0.92 : undefined,
        }}
      >
        {/* An ended SERIES gets the record card; the thin strip stays for the
            ordinary case of a past date on a series that still runs. Showing
            both would say the same thing twice in two registers.
            That reasoning was right and this comment used to be the ONLY place
            it held: the sticky EventEndedBanner rendered above regardless, with
            the same run dates, so an ended page opened by saying it twice
            anyway. The banner is gone (2026-09-04) and this card is now the
            single statement -- which is what the comment always claimed. */}
        {isEnded ? (
          <EventEndedRecord
            runRange={runRange}
            eventFormat={pageModel.identity.eventFormat}
            eventType={pageModel.identity.eventType}
            eventCategory={snapshot?.event.category ?? null}
          />
        ) : (
          // Not on a paused series: its headline date is always a past one
          // (_p5_series_has_past_public_date_v1), and "This event has ended"
          // under the "On hiatus" banner contradicts it -- the series is
          // resting, not over.
          // Round 2: the "Who went" box already says the night is over, so the finished card shows only
          // when it carries the next night's link (the ended mockup has no next night and no such card).
          nightFinished ? (
            nextNight && <FinishedNightCard dateLabel={shownNightLabel} next={nextNight} />
          ) : past && !pageModel.page.isPaused && !nightCancelled && (
            <div
              className="mb-3 rounded-md px-3 py-2 text-center text-[11px]"
              style={{
                background: 'hsl(var(--bento-surface-raised))',
                color: 'hsl(var(--bento-fg-muted))',
              }}
            >
              This event has ended.
            </div>
          )
        )}

        {/* The forward door (arc P4b). A tombstone's job is to answer "is this
            still on?" and then hand the visitor somewhere alive, so the
            organiser's own upcoming nights are promoted ABOVE the bento grid --
            the one place on this page a dancer is still looking for a plan.
            It is the same component as the bottom strip with the content split
            between them, not a second copy: 'organiser' here, 'thisWeek' + the
            calendar pill below, so nothing appears twice. The others-in-this-city
            fallback rides with 'organiser', which is what keeps the door from
            rendering as an empty promise. */}
        {isEnded && (
          <MoreEventsSection
            blocks={DOOR_BLOCKS}
            sectionLabel={ENDED_DOOR_LABEL}
            fallbackSectionLabel="Other organisers in this city"
            currentEventId={eventId}
            organiserId={snapshot?.organisers[0]?.id ?? null}
            organiserName={snapshot?.organisers[0]?.displayName ?? null}
            citySlug={snapshot?.locationDefault?.city?.slug ?? null}
            cityName={snapshot?.locationDefault?.city?.name ?? null}
          />
        )}

        {isMultiDateType && !!snapshot?.course?.classes.length && (
          <p className="mb-2 text-center text-[12px] font-extrabold uppercase tracking-[0.08em]" style={{ color: 'hsl(var(--bento-accent))' }}>
            Course &middot; {snapshot.course.classes.length} classes
          </p>
        )}
        <EventTopBoxes
          eventId={eventId}
          loading={isLoading}
          cover={renderBlock('cover')}
          date={renderBlock('date')}
          cityOrPromo={showPromoInTop ? renderBlock('promo') : renderBlock('city')}
          venue={!isLoading && !pageModel.location.venueName && !pageModel.location.address ? null : renderBlock('venue')}
          directionsUrl={nightLive ? buildDirectionsUrl(pageModel.location) : null}
          canAddToCalendar={nightLive && !!occurrence?.startsAt}
          onAddToCalendar={() => setCalendarOpen(true)}
        />

        <BentoGrid hiddenBlocks={hiddenBlocks} renderBlock={renderBlock} />

        {/* Tickets page: opened by the sticky bar's Buy tickets; same suppression as the bar. */}
        {ticketsOpen && flags.publicTicketing && state === 'ready' && eventId && !over && !occurrence?.isCancelled && !pageModel.page.isPaused && (
          <Suspense fallback={null}>
            <EventTicketsPage
              seriesId={eventId}
              occurrenceId={barNight}
              organiserId={snapshot?.organisers[0]?.id ?? null}
              nights={snapshot?.occurrences ?? []}
              doorToo={parsePayment(pageModel.eventInfo.paymentMethods).includes('door')}
              title={pageModel.identity.title}
              dateLine={ticketsDateLine}
              venueLine={[pageModel.location.venueName, pageModel.location.address].filter(Boolean).join(', ') || null}
              venueName={pageModel.location.venueName || null}
              chipInput={{
                startIso: ticketsStartIso,
                endIso: ticketsEndIso,
                programmeStartIso: null,
                programmeEndIso: null,
                idRequired: pageModel.location.idRequired,
                bar: pageModel.location.barAvailable,
                cloakroom: pageModel.location.cloakroomAvailable,
                facilities: pageModel.location.facilitiesNew,
                floorType: pageModel.location.floorType,
                musicStyles: pageModel.identity.musicStyles,
                parking: pageModel.location.parking,
                timeZone: pageModel.location.venueTimezone ?? 'Europe/London',
              }}
              onClose={closeTickets}
              programHooks={PROGRAM_HOOKS}
            />
          </Suspense>
        )}

        {/* Group-chat CTA — hidden on past/cancelled occurrences, matching the
            ticket pill in the sticky bar (a dead date must not advertise a chat). */}
        {state === 'ready' && !over && !occurrence?.isCancelled && (
          <GroupChatBlock
            url={pageModel.actions.whatsappLink}
            eventId={eventId}
          />
        )}

        {/* "Who's going" for the night on screen (Going P2, design A) -- via
            the going module's set_my_going_v1 / get_nights_going_v1, never a table. */}
        {GOING_CHECKIN_ENABLED && state === 'ready' && snapshot?.eventId && snapshot.occurrenceId && (
          <RsvpSlot
            publicEventId={snapshot.eventId}
            eventName={snapshot.event.name}
            occurrenceId={snapshot.occurrenceId}
            occurrence={occurrence}
            seriesLifecycle={snapshot.event.lifecycleStatus}
            isCourse={isMultiDateType}
            courseLine={!courseView || snapshot.event.signupRule === 'drop_in' ? null
              : courseView.bar.kind === 'words' && courseView.bar.words === JOIN_CLOSED ? 'On this course? Tap I\u2019m going.' : 'Booked already? Tap I\u2019m going.'}
          />
        )}

        {/* The rating card already shows the dancer-rated level, so the badge
            only stands in where the card is absent: a cancelled occurrence, or
            the card has no summary yet (server render, RPC failure). */}
        <LevelSlot
          eventId={eventId}
          isCancelled={Boolean(occurrence?.isCancelled)}
          derivedLevel={pageModel.identity.derivedLevel}
          levelVoteCount={pageModel.identity.levelVoteCount}
        />

        <MusicStylesRow musicStyles={pageModel.identity.musicStyles} />

        {/* On an ended page the organiser strip has already run as the door
            above, so this instance drops it and keeps this-week + the calendar
            pill. Every other page passes no `blocks` at all and gets all three,
            exactly as before. */}
        <MoreEventsSection
          blocks={isEnded ? BOTTOM_BLOCKS : undefined}
          // A tombstone must always offer a way off itself: the record card
          // promises "have a look at what else is on below", and both the door
          // and this strip can legitimately render nothing (an organiser whose
          // only series just ended, in a city with a quiet week).
          pillIsTheWayOut={isEnded}
          currentEventId={eventId}
          organiserId={snapshot?.organisers[0]?.id ?? null}
          organiserName={snapshot?.organisers[0]?.displayName ?? null}
          citySlug={snapshot?.locationDefault?.city?.slug ?? null}
          cityName={snapshot?.locationDefault?.city?.name ?? null}
        />

        <AddToCalendarChooser
          open={calendarOpen}
          onOpenChange={setCalendarOpen}
          event={calendarInput}
        />
      </div>

      {/* Sticky bottom action bar -- primary "Get directions" plus Tickets,
          Add-to-calendar and Share. Folds in the old standalone ticket pill so
          dancers get one consolidated bar. Fixed to the bottom edge; rendered
          via a body portal so it escapes the centred content column and any
          framer-motion transform ancestors. */}
      {showBar && (
      <EventStickyActionBar
        eventId={eventId}
        occurrenceId={barNight}
        // The Get directions box above the grid owns directions; the bar never gets a URL.
        directionsUrl={null}
        // isEnded is listed even though `past` is true for every ended series
        // today: they are different facts, and relying on the coincidence would
        // make ticket suppression depend on the occurrence clock rather than on
        // the series being over.
        ticketUrl={courseBar?.kind === 'words' ? null : barTicketUrl}
        ticketLabel={courseBar?.kind === 'link' ? courseBar.label : undefined}
        inSiteTicketing={barInSite}
        onOpenTickets={() => setTicketsOpen(true)}
        onTicketingLive={onTicketingLive}
        doorToo={parsePayment(pageModel.eventInfo.paymentMethods).includes('door')}
        shareTitle={pageModel.identity.title}
        shareSubtitle={shareSubtitle}
        shareNight={shareNight}
        canAddToCalendar={!over && !!occurrence?.startsAt}
        onAddToCalendar={() => setCalendarOpen(true)}
        onPrimaryKind={onPrimaryKind}
        variant="block"
        payWords={barPayWords}
        onAsk={isMultiDateType && barPayWords === BOOK_FIRST && snapshot?.organisers.length === 1
          && [snapshot.organiserCard.slot1, snapshot.organiserCard.slot2].some((s) => s && {
            website: snapshot.organisers[0].website,
            instagram: snapshot.organisers[0].instagram,
            facebook: snapshot.organisers[0].facebook,
            contact_phone: snapshot.organisers[0].contactPhone,
          }[s])
          ? () => {
            const card = document.querySelector('[data-block-id="organiser-card"]');
            card?.scrollIntoView({ block: 'center' });
            card?.querySelector('a')?.focus({ preventScroll: true });
          }
          : undefined}
      />
      )}

      {eventJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serialiseJsonLd(eventJsonLd) }}
        />
      )}
      <ReportProblemLink />
    </GlobalLayout>
  );
};
