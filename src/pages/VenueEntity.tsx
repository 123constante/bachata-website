import { VENUE_ADD_ENABLED, formatVenueAddress } from '@/lib/formatVenueAddress';
import { WHEELCHAIR_WORDS, parkingText } from '@/lib/venueFacts';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Building2, ChevronLeft, ChevronRight, X as XIcon } from 'lucide-react';
import { toast } from 'sonner';

import { supabase } from '@/integrations/supabase/client';
import { Skeleton } from '@/components/ui/skeleton';
import GlobalLayout from '@/components/layout/GlobalLayout';
import {
  useEntitySlugOrId,
  useCanonicalReplaceState,
  SITE_ORIGIN,
} from '@/lib/seo';
import {
  fetchPublicVenue,
  type PublicVenue,
} from '@/services/venuePublicService';
import { buildVenueJsonLd } from '@/lib/buildVenueJsonLd';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { splitLineNames } from '@/lib/tubeLineColour';
import { parseVenueVideoUrl } from '@/lib/parseVenueVideoUrl';
import { londonDateKey, weekdayOfKey } from '@/lib/londonDate';

import VenueHeroMosaic from '@/components/venue/VenueHeroMosaic';
import VenueSectionTitle from '@/components/venue/VenueSectionTitle';
import VenueDirectionsCard from '@/components/venue/VenueDirectionsCard';
import VenueDirectionsSheet from '@/components/venue/VenueDirectionsSheet';
import VenueContactRow from '@/components/venue/VenueContactRow';
import VenueGoodToKnow from '@/components/venue/VenueGoodToKnow';
import VenueWhatsOnList, {
  type VenueWhatsOnEvent,
} from '@/components/venue/VenueWhatsOnList';
import VenueHoursTable, {
  type VenueHoursRow,
} from '@/components/venue/VenueHoursTable';
import VenueFaqAccordion, {
  type VenueFaqItem,
} from '@/components/venue/VenueFaqAccordion';
import VenueStickyBar from '@/components/venue/VenueStickyBar';
import VenueDescriptionCard from '@/components/venue/VenueDescriptionCard';
import VenueFacilitiesCard, { floorLabel } from '@/components/venue/VenueFacilitiesCard';
import VenueVideoEmbed from '@/components/venue/VenueVideoEmbed';
import { stationLine, transportNotes, venueStations } from '@/components/venue/venueStations';
import { venueGoldInvertTheme } from '@/components/venue/venuePageTheme';
import { serialiseJsonLd } from '@/lib/serialiseJsonLd';

// ============================================================
// Types & helpers
// ============================================================
type TransportJson = {
  notes?: string | null;
  nearest_stations?:
    | {
        station?: string | null;
        line_names?: string[] | null;
        walking_distance_minutes?: number | null;
        mode?: string | null;
      }[]
    | null;
};

const DAY_ORDER = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;
const DAY_FULL: Record<string, string> = {
  monday: 'Monday',
  tuesday: 'Tuesday',
  wednesday: 'Wednesday',
  thursday: 'Thursday',
  friday: 'Friday',
  saturday: 'Saturday',
  sunday: 'Sunday',
};
const JS_DAY_TO_ORDER = [6, 0, 1, 2, 3, 4, 5];

const parseStrArray = (val: unknown): string[] | null => {
  if (!val) return null;
  if (Array.isArray(val))
    return (val as unknown[]).filter(
      (v): v is string => typeof v === 'string' && v.length > 0,
    );
  if (typeof val === 'string') {
    try {
      const p = JSON.parse(val);
      return Array.isArray(p)
        ? (p as unknown[]).filter(
            (v): v is string => typeof v === 'string' && v.length > 0,
          )
        : null;
    } catch {
      return [val];
    }
  }
  return null;
};

// Same look as the retry block on /venues; px tap target (phone root font is small).
const LoadError = ({ message, onRetry }: { message: React.ReactNode; onRetry: () => void }) => (
  <div className="py-14 text-center">
    <Building2 className="mx-auto mb-2 h-8 w-8 text-white/30" />
    <p className="text-sm text-white/60">{message}</p>
    <button
      type="button"
      onClick={onRetry}
      className="mt-3 min-h-[44px] rounded-lg px-[16px] text-[14px] font-bold"
      style={{ background: 'linear-gradient(180deg, #f7e08a, #b38a4e)', color: '#1a1206' }}
    >
      Try again
    </button>
  </div>
);

const parseFromEventParam = (search: string): string | null => {
  const raw = new URLSearchParams(search).get('from');
  if (!raw) return null;
  const [kind, value] = raw.split(':');
  if (kind !== 'event' || !value) return null;
  return /^[0-9a-f-]{8,}$/i.test(value) ? value : null;
};

// ============================================================
// Data extractors from PublicVenue
// ============================================================
/** The page data does not send `wheelchair` yet: that needs a database change. */
export type VenueWithAccess = PublicVenue & { wheelchair?: string | null };

/** Step-free words plus the saved access note; null = nothing known, so no row. */
export function accessText(venue: VenueWithAccess): string | null {
  return [WHEELCHAIR_WORDS[venue.wheelchair ?? ''], venue.accessibility?.trim()].filter(Boolean).join('. ') || null;
}

export function extractHoursRows(venue: PublicVenue): VenueHoursRow[] {
  const openingHours =
    venue.opening_hours &&
    typeof venue.opening_hours === 'object' &&
    !Array.isArray(venue.opening_hours)
      ? (venue.opening_hours as Record<string, unknown>)
      : null;
  if (!openingHours) return [];
  // "Today" on the LONDON calendar (the venue's), not the browser's weekday.
  const todayKey = DAY_ORDER[JS_DAY_TO_ORDER[weekdayOfKey(londonDateKey(new Date()))]];
  const rows: VenueHoursRow[] = [];
  for (let i = 0; i < 7; i++) {
    const dayKey = DAY_ORDER[i];
    let raw: unknown;
    for (const k of Object.keys(openingHours)) {
      if (k.toLowerCase() === dayKey) {
        raw = openingHours[k];
        break;
      }
    }
    if (raw == null) continue;
    let display = '';
    if (typeof raw === 'string') {
      display = raw;
    } else if (typeof raw === 'object') {
      const h = raw as { open?: string; close?: string; isOpen?: boolean };
      if (h.isOpen === false) display = 'Closed';
      else if (h.open && h.close) display = `${h.open} - ${h.close}`;
    }
    if (display)
      rows.push({
        day: DAY_FULL[dayKey],
        display,
        isToday: dayKey === todayKey,
      });
  }
  return rows;
}

function extractNearestStation(venue: PublicVenue): {
  station: string | null;
  lines: string[];
  walkMinutes: number | null;
  mode: string | null;
} {
  const tj =
    venue.transport_json &&
    typeof venue.transport_json === 'object' &&
    !Array.isArray(venue.transport_json)
      ? (venue.transport_json as TransportJson)
      : null;
  const station = tj?.nearest_stations?.[0] ?? null;
  return {
    station: station?.station ?? null,
    lines: Array.isArray(station?.line_names)
      ? station!.line_names!
          .filter((s): s is string => typeof s === 'string' && s.length > 0)
          .flatMap(splitLineNames)
      : [],
    walkMinutes:
      typeof station?.walking_distance_minutes === 'number'
        ? station.walking_distance_minutes
        : null,
    mode: station?.mode ?? null,
  };
}

export function extractParkingNote(venue: PublicVenue): string | null {
  const parts: string[] = [];
  const saved = parkingText(venue.parking_json);
  if (saved) parts.push(saved);
  if (venue.parking_cost_notes) parts.push(venue.parking_cost_notes.trim());
  if (parts.length === 0 && venue.parking && venue.parking.trim())
    parts.push(venue.parking.trim());
  return parts.length > 0 ? parts.join(' ') : null;
}

function extractFaq(venue: PublicVenue): VenueFaqItem[] {
  if (!Array.isArray(venue.faq_json)) return [];
  return venue.faq_json
    .filter(
      (r): r is { q?: string; a?: string; question?: string; answer?: string } =>
        r != null && typeof r === 'object',
    )
    .map((r) => ({
      q: (r.q ?? r.question ?? '').trim(),
      a: (r.a ?? r.answer ?? '').trim(),
    }))
    .filter((r) => r.q && r.a);
}

export function extractPhotos(venue: PublicVenue): string[] {
  const raw = [
    ...(Array.isArray(venue.image_url) ? venue.image_url : []),
    ...(parseStrArray(venue.gallery_urls) ?? []),
  ].filter((u): u is string => typeof u === 'string' && u.length > 0);
  return Array.from(new Set(raw));
}

/**
 * Hero/lightbox photo list. Real venue photos always win; with none, fall back
 * to the poster of the earliest upcoming event already fetched (no new fetch).
 * JSON-LD `image` deliberately keeps using the real photos only.
 */
export function pickHeroPhotos(
  photos: string[],
  events: ReadonlyArray<Pick<VenueWhatsOnEvent, 'poster_url' | 'instance_start'>> | null | undefined,
): string[] {
  if (photos.length > 0) return photos;
  let best: { poster: string; start: string } | null = null;
  for (const e of events ?? []) {
    const poster = typeof e.poster_url === 'string' ? e.poster_url.trim() : '';
    if (!poster) continue;
    const start = e.instance_start ?? '';
    if (!best || start < best.start) best = { poster: e.poster_url as string, start };
  }
  return best ? [best.poster] : [];
}

/**
 * Single source for the hero/lightbox list and the JSON-LD image. Real photos
 * only feed JSON-LD; the flyer fallback never does.
 */
export function buildVenueImageModel(
  photos: string[],
  events: Parameters<typeof pickHeroPhotos>[1],
) {
  const heroPhotos = pickHeroPhotos(photos, events);
  return {
    heroPhotos,
    jsonLdImage: photos.length > 0 ? photos : null,
    isFlyerFallback: photos.length === 0 && heroPhotos.length > 0,
  };
}

// ============================================================
// Inline lightbox - fullscreen photo viewer
// ============================================================
interface VenueLightboxProps {
  photos: string[];
  index: number | null;
  onClose: () => void;
  onStep: (delta: number) => void;
  isFlyer?: boolean;
}

function VenueLightbox({ photos, index, onClose, onStep, isFlyer }: VenueLightboxProps) {
  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') onStep(-1);
      else if (e.key === 'ArrowRight') onStep(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, onClose, onStep]);

  // typeof document guard: this portal targets document.body; the index===null
  // check already keeps it closed under SSR, but guard explicitly so a future
  // caller can't trip createPortal on the server.
  if (index === null || photos.length === 0 || typeof document === 'undefined') return null;
  const src = photos[index];
  return createPortal((
    <div
      className="fixed inset-0 z-[100] flex flex-col"
      style={{ background: 'rgba(8,9,12,0.97)' }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Photo viewer"
    >
      <div className="flex items-center justify-between p-4 pt-12 md:pt-6">
        <span className="text-sm font-bold text-white">
          {index + 1} / {photos.length}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          aria-label="Close"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/10 text-white"
        >
          <XIcon className="h-[18px] w-[18px]" />
        </button>
      </div>
      <div
        className="relative mx-3 flex-1 overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={src}
          alt={isFlyer ? 'Event poster' : `Photo ${index + 1}`}
          loading="lazy"
          className="h-full w-full object-contain"
        />
        {photos.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() => onStep(-1)}
              aria-label="Previous photo"
              className="absolute left-2.5 top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/45 text-white backdrop-blur"
            >
              <ChevronLeft className="h-[22px] w-[22px]" />
            </button>
            <button
              type="button"
              onClick={() => onStep(1)}
              aria-label="Next photo"
              className="absolute right-2.5 top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/45 text-white backdrop-blur"
            >
              <ChevronRight className="h-[22px] w-[22px]" />
            </button>
          </>
        ) : null}
      </div>
      <div className="flex justify-center gap-2 py-5">
        {photos.map((_, i) => (
          <span
            key={i}
            className="h-[7px] rounded-full transition-all"
            style={{
              width: i === index ? 20 : 7,
              background: i === index ? '#F2A93B' : 'rgba(255,255,255,0.3)',
            }}
          />
        ))}
      </div>
    </div>
  ), document.body);
}

// Shared chip styling for the Band 1 at-a-glance facts under the hero.
const FACT_CHIP =
  'inline-flex items-center rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-xs text-white/80';

// ============================================================
// Page
// ============================================================
/** `everyFact` is the drawing's switch (prototype/venue-lookup): the app never passes it. */
const VenueEntity = ({ everyFact = false }: { everyFact?: boolean }) => {
  const { id: rawId } = useParams<{ id: string }>();
  const location = useLocation();
  const resolved = useEntitySlugOrId(rawId, 'venues');
  const id = resolved.id ?? undefined;

  const fromEventId = parseFromEventParam(location.search);
  const fromOccurrenceId =
    new URLSearchParams(location.search).get('occ') ?? null;

  const {
    data: venue,
    isLoading,
    isError,
    fetchStatus,
    refetch,
  } = useQuery({
    queryKey: ['public-venue', id],
    queryFn: () => fetchPublicVenue(id!),
    enabled: !!id,
  });

  useCanonicalReplaceState({
    arrivedViaUuid: resolved.arrivedViaUuid,
    slug: resolved.slug,
    buildPath: (s) => '/venue-entity/' + s,
  });

  // Defer the secondary "what's on" query until AFTER hydration. It isn't
  // dehydrated by the loader, so firing it during hydration produces a setState
  // mid-hydration (React #422 "received an update before it finished hydrating")
  // that cascades to #418 on /venue-entity/:id under SSR. Gating on `mounted`
  // keeps the server + first client render identical (events undefined), then it
  // fetches client-side. Primary venue content is already dehydrated + SSR'd.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const {
    data: eventsData,
    isError: eventsError,
    fetchStatus: eventsFetchStatus,
    refetch: refetchEvents,
  } = useQuery({
    queryKey: ['venue-upcoming-events', id, fromEventId, fromOccurrenceId],
    queryFn: async () => {
      const now = new Date().toISOString();
      const sixtyDaysLater = new Date(
        Date.now() + 60 * 86400000,
      ).toISOString();
      const { data, error } = await supabase.rpc('calendar_events_dto' as never, {
        p_from: now,
        p_to: sixtyDaysLater,
        p_city_id: null,
        p_venue_id: id,
      } as never);
      // Throw, or the failure is cached as a successful empty list.
      if (error) throw error;
      const rows = (data as VenueWhatsOnEvent[] | null) ?? [];
      const filtered = fromOccurrenceId
        ? rows.filter((r) => r.occurrence_id !== fromOccurrenceId)
        : fromEventId
        ? rows.filter((r) => r.event_id !== fromEventId)
        : rows;
      return { all: rows, list: filtered };
    },
    enabled: mounted && !!id && !!venue,
  });

  const events = eventsData?.list;

  // No useSeo() here: VenueEntity renders only under app/routes/venue-entity.tsx,
  // which wraps in InitialVisiblePageTransition and so sets RouteOwnsHeadContext --
  // useSeo returns before touching the head. That route's loader + meta() own it,
  // including the noindex-when-locked branch behind its ComingSoonGate. Which
  // useSeo calls are inert and which are live is a census, not a rule of thumb --
  // see BentoPage.tsx before deleting another (arc W22).

  const backHref = fromEventId ? '/event/' + fromEventId : '/venues';

  const [sheetOpen, setSheetOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Page-level vars
  const photos = useMemo(
    () => (venue ? extractPhotos(venue) : []),
    [venue],
  );
  const hoursRows = useMemo(
    () => (venue ? extractHoursRows(venue) : []),
    [venue],
  );
  const transport = useMemo(
    () =>
      venue
        ? extractNearestStation(venue)
        : { station: null, lines: [] as string[], walkMinutes: null, mode: null },
    [venue],
  );
  const parkingNote = useMemo(
    () => (venue ? extractParkingNote(venue) : null),
    [venue],
  );
  const faqItems = useMemo(
    () => (venue ? extractFaq(venue) : []),
    [venue],
  );

  // Band 1 at-a-glance derived facts.
  const whatsOn = events ?? [];
  // 'paused' (offline) counts as failed, or the skeleton never ends.
  const eventsFailed = !eventsData && (eventsError || eventsFetchStatus === 'paused');
  // Hero + lightbox only: real photos, else earliest upcoming event poster.
  // Unfiltered rows so a visit from the only event still finds its flyer.
  const { heroPhotos, jsonLdImage, isFlyerFallback } = buildVenueImageModel(photos, eventsData?.all);
  const capacityLabel =
    venue?.capacity != null
      ? venue.capacity <= 80
        ? 'Intimate'
        : venue.capacity <= 200
        ? 'Mid-size'
        : 'Large'
      : null;
  const tonightEvent = useMemo(() => {
    const todayKey = londonDateKey(new Date());
    // instance_start is London wall-clock text — its leading date part IS the
    // London calendar day. Parsing it as UTC rolled 23:00–23:59 starts onto
    // the next day during BST.
    return (events ?? []).find((e) => (e.instance_start ?? '').slice(0, 10) === todayKey);
  }, [events]);

  // ----------------------------------------------------------
  // Loading
  // ----------------------------------------------------------
  if (isLoading || (resolved.isLoading && !id)) {
    return (
      <GlobalLayout
        breadcrumbs={buildBreadcrumbs('venue.detail', { entityName: undefined, isLoading: true })}
        backHref={backHref}
        showGradientBg={false}
      >
        <div
          className="min-h-screen px-4 pt-4"
          style={{ background: '#0E0F13', color: '#fff' }}
        >
          <Skeleton className="h-8 w-2/3 bg-white/10" />
          <Skeleton className="mt-4 h-[240px] w-full bg-white/10" />
          <div className="mt-4 space-y-2">
            <Skeleton className="h-4 w-1/3 bg-white/10" />
            <Skeleton className="h-4 w-1/2 bg-white/10" />
          </div>
        </div>
      </GlobalLayout>
    );
  }

  // ----------------------------------------------------------
  // Failed read (not a miss); a venue already held stays on screen
  // ----------------------------------------------------------
  if (!venue && (isError || resolved.isError || fetchStatus === 'paused')) {
    return (
      <GlobalLayout
        breadcrumbs={buildBreadcrumbs('venue.detail', { entityName: 'Venue' })}
        backHref="/venues"
        showGradientBg={false}
      >
        <div
          className="min-h-screen px-6 py-24"
          style={{ background: '#0E0F13', color: '#fff' }}
        >
          <LoadError
            message={<>Couldn&rsquo;t load this venue.</>}
            onRetry={() => (resolved.isError ? resolved.refetch() : void refetch())}
          />
        </div>
      </GlobalLayout>
    );
  }

  // ----------------------------------------------------------
  // Not found
  // ----------------------------------------------------------
  if (!venue) {
    return (
      <GlobalLayout
        breadcrumbs={buildBreadcrumbs('venue.detail', { entityName: 'Venue' })}
        backHref="/venues"
        showGradientBg={false}
      >
        <div
          className="flex min-h-screen flex-col items-center justify-center px-6 py-24 text-center"
          style={{ background: '#0E0F13', color: '#fff' }}
        >
          <h1 className="text-2xl font-bold">Venue not found</h1>
          <p className="mt-2 text-white/60">
            We could not find this venue. It may have been removed or the link
            is no longer valid.
          </p>
        </div>
      </GlobalLayout>
    );
  }

  // Single display address: street + city + postcode joined with commas.
  const addressDisplay = VENUE_ADD_ENABLED()
    ? (formatVenueAddress({ address: venue.address, postcode: venue.postcode, cityName: venue.city_name, country: venue.country }) ?? '')
    : [venue.address, venue.city_name, venue.postcode].filter(Boolean).join(', ');

  const addressLine = [venue.address, venue.postcode].filter(Boolean).join(', ');
  const fullAddress = [venue.address, venue.postcode, venue.country]
    .filter(Boolean)
    .join(', ');
  const shortAddress = addressLine;

  const hasContact =
    !!(venue.phone || venue.email || venue.website || venue.instagram || venue.facebook);
  // Opening hours only earn a slot when there is nothing live on the calendar
  // - they are a fallback "the venue is real" signal, not a primary section.
  // Only a successful, unfiltered, empty read may say there is nothing on.
  const showHoursFallback =
    !!eventsData && eventsData.all.length === 0 && hoursRows.length > 0;
  const stations = everyFact ? venueStations(venue.transport_json) : undefined;
  const accessNote = everyFact ? accessText(venue) : venue.accessibility ?? null;
  const videos = (venue.video_urls ?? []).filter((u) => parseVenueVideoUrl(u));

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(fullAddress);
      toast.success('Address copied');
    } catch {
      toast.error('Could not copy address');
    }
  };

  const stepLightbox = (delta: number) => {
    if (heroPhotos.length === 0) return;
    setLightboxIndex((i) =>
      i === null
        ? 0
        : (i + delta + heroPhotos.length) % heroPhotos.length,
    );
  };

  const jsonLd = buildVenueJsonLd({
    name: venue.name,
    description: venue.description ?? null,
    image: jsonLdImage,
    address: venue.address ?? null,
    postcode: venue.postcode ?? null,
    city_name: venue.city_name ?? null,
    country: venue.country ?? null,
    telephone: venue.phone ?? null,
    // Stable canonical URL (was window.location.pathname → server "" vs client
    // path → JSON-LD text mismatch / #418 hydration error under SSR).
    url: `${SITE_ORIGIN}/venue-entity/${resolved.slug ?? id ?? ""}`,
    opening_hours: (venue.opening_hours ?? null) as Parameters<
      typeof buildVenueJsonLd
    >[0]["opening_hours"],
  });

  return (
    <GlobalLayout
      breadcrumbs={buildBreadcrumbs('venue.detail', {
        entityName: venue.name,
      })}
      backHref={backHref}
      showGradientBg={false}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serialiseJsonLd(jsonLd) }}
      />
      <div
        className="min-h-screen pb-32 md:pb-16"
        style={{
          ...(venueGoldInvertTheme as React.CSSProperties),
          background: '#0E0F13',
          fontFamily: 'var(--va-body)',
        }}
      >
        <div className={`va-bento${everyFact ? ' va-bento-every' : ''} mx-auto w-full px-3 pt-3 sm:px-5 md:px-8 md:pt-5 lg:px-12 xl:px-16`}>
          {/* ---------- Band 1: 3-second decision ---------- */}
          <section className="va-bento-hero">
            <VenueHeroMosaic
              name={venue.name}
              photos={heroPhotos}
              isFlyerFallback={isFlyerFallback}
              realPhotosOnly={everyFact}
              onPhoto={(idx) =>
                setLightboxIndex(Math.min(idx, Math.max(0, heroPhotos.length - 1)))
              }
            />
            {(tonightEvent || venue.floor_type || capacityLabel || transport.station) ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {tonightEvent ? (
                  <span className="inline-flex items-center rounded-full border border-primary/60 bg-primary/20 px-2.5 py-0.5 text-xs font-semibold text-primary">
                    On tonight
                  </span>
                ) : null}
                {venue.floor_type ? (
                  <span className={FACT_CHIP}>{everyFact ? floorLabel(venue.floor_type) : `${venue.floor_type} floor`}</span>
                ) : null}
                {capacityLabel ? (
                  <span className={FACT_CHIP}>{capacityLabel}</span>
                ) : null}
                {stations?.[0] ? (
                  <span className={FACT_CHIP}>{stationLine(stations[0])}</span>
                ) : transport.station ? (
                  <span className={FACT_CHIP}>
                    {transport.station}
                    {transport.walkMinutes ? (
                      <>&nbsp;&middot; {transport.walkMinutes} min walk</>
                    ) : null}
                  </span>
                ) : null}
              </div>
            ) : null}
          </section>

          {/* ---------- Band 2: confirm the decision ---------- */}
          {!eventsData || whatsOn.length > 0 ? (
            <section className="va-bento-whatson">
              <VenueSectionTitle>What&rsquo;s on here</VenueSectionTitle>
              {eventsData ? (
                <VenueWhatsOnList
                  key={venue.id}
                  events={whatsOn}
                  venueName={venue.name}
                />
              ) : eventsFailed ? (
                <LoadError
                  message={<>Couldn&rsquo;t load what&rsquo;s on.</>}
                  onRetry={() => refetchEvents()}
                />
              ) : (
                // Roughly the height of the three-row list.
                <div className="space-y-2.5" data-testid="whats-on-loading">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-[80px] w-full rounded-2xl bg-white/10" />
                  ))}
                </div>
              )}
            </section>
          ) : null}

          {showHoursFallback || (everyFact && hoursRows.length > 0) ? (
            <section className="va-bento-hours">
              <VenueSectionTitle>Opening hours</VenueSectionTitle>
              {showHoursFallback ? (
                <p className="mb-2 text-xs text-white/55">
                  No upcoming events listed &mdash; usual opening hours:
                </p>
              ) : null}
              <VenueHoursTable rows={hoursRows} />
            </section>
          ) : null}

          {venue.description ? (
            <section className="va-bento-desc">
              <VenueSectionTitle>About this venue</VenueSectionTitle>
              <VenueDescriptionCard description={venue.description} />
            </section>
          ) : null}

          {/* ---------- Band 3: logistics ---------- */}
          <section className="va-bento-directions">
            <VenueSectionTitle>Find the venue</VenueSectionTitle>
            <VenueDirectionsCard
              addressLine={addressDisplay}
              nearestStation={transport.station}
              nearestLines={transport.lines}
              walkMinutes={transport.walkMinutes}
              mode={transport.mode}
              stations={stations}
              transportNotes={everyFact ? transportNotes(venue.transport_json) : null}
              googleMapsHref={venue.google_maps_href}
              onDirections={() => setSheetOpen(true)}
              onCopy={copyAddress}
            />
          </section>

          {(venue.bar_available != null ||
            venue.cloakroom_available != null ||
            venue.id_required != null ||
            venue.last_entry_time ||
            venue.water_situation ||
            venue.food_situation ||
            parkingNote ||
            venue.late_night_notes ||
            accessNote ||
            (venue.rules && venue.rules.length > 0)) ? (
            <section className="va-bento-gtk">
              <VenueSectionTitle>Good to know</VenueSectionTitle>
              <VenueGoodToKnow
                barAvailable={venue.bar_available}
                cloakroomAvailable={venue.cloakroom_available}
                idRequired={venue.id_required}
                lastEntryTime={venue.last_entry_time ?? null}
                waterNote={venue.water_situation ?? null}
                foodNote={venue.food_situation ?? null}
                parkingNote={parkingNote}
                gettingHomeNote={venue.late_night_notes ?? null}
                accessibilityNote={accessNote}
                rules={venue.rules ?? null}
              />
            </section>
          ) : null}

          {(venue.facilities_new?.length || venue.floor_type || venue.capacity) ? (
            <section className="va-bento-facilities">
              <VenueSectionTitle>Venue features</VenueSectionTitle>
              <VenueFacilitiesCard
                facilitiesNew={venue.facilities_new ?? null}
                showCustom={everyFact}
                floorType={venue.floor_type ?? null}
                capacity={venue.capacity ?? null}
              />
            </section>
          ) : null}

          {everyFact && videos.length > 0 ? (
            <section className="va-bento-video">
              <VenueSectionTitle>See the venue</VenueSectionTitle>
              <div className="space-y-2.5">
                {videos.map((u) => <VenueVideoEmbed key={u} videoUrls={[u]} />)}
              </div>
            </section>
          ) : Array.isArray(venue.video_urls) && venue.video_urls.length > 0 && parseVenueVideoUrl(venue.video_urls[0]) ? (
            <section className="va-bento-video">
              <VenueSectionTitle>See the venue</VenueSectionTitle>
              <VenueVideoEmbed videoUrls={venue.video_urls} />
            </section>
          ) : null}

          {hasContact ? (
            <section className="va-bento-contact">
              <VenueSectionTitle>Contact</VenueSectionTitle>
              <VenueContactRow
                phone={venue.phone}
                email={venue.email}
                website={venue.website}
                instagram={venue.instagram}
                facebook={venue.facebook}
              />
            </section>
          ) : null}

          {faqItems.length > 0 ? (
            <section className="va-bento-faq">
              <VenueSectionTitle>FAQ</VenueSectionTitle>
              <VenueFaqAccordion items={faqItems} />
            </section>
          ) : null}
        </div>
        <style>{`
          .va-bento {
            display: grid;
            gap: 24px;
            grid-template-columns: 1fr;
          }
          @media (min-width: 640px) {
            .va-bento {
              grid-template-columns: repeat(auto-fit, minmax(360px, 1fr));
            }
          }
          @media (min-width: 1280px) {
            .va-bento {
              grid-template-columns: repeat(12, minmax(0, 1fr));
              gap: 20px;
            }
            .va-bento-hero        { grid-column: 1 / span 8; grid-row: 1; }
            .va-bento-directions  { grid-column: 9 / span 4; grid-row: 1; }
            .va-bento-whatson     { grid-column: 1 / span 12; grid-row: 2; }
            .va-bento-hours       { grid-column: 1 / span 6;  grid-row: 3; }
            .va-bento-desc        { grid-column: 1 / span 12; grid-row: 3; }
            .va-bento-gtk         { grid-column: 1 / span 6;  grid-row: 4; }
            .va-bento-facilities  { grid-column: 7 / span 6;  grid-row: 4; }
            .va-bento-video       { grid-column: 1 / span 8;  grid-row: 5; }
            .va-bento-contact     { grid-column: 9 / span 4;  grid-row: 5; }
            .va-bento-faq         { grid-column: 1 / span 12; grid-row: 6; }
            /* Hours and About can both show here, so each gets its own row. */
            .va-bento-every .va-bento-hours { grid-column: 1 / span 12; grid-row: 7; }
          }
        `}</style>
      </div>

      <VenueStickyBar
        phone={venue.phone}
        onDirections={() => setSheetOpen(true)}
      />

      <VenueDirectionsSheet
        open={sheetOpen}
        venueName={venue.name}
        shortAddress={shortAddress || venue.name}
        fullAddress={fullAddress || venue.name}
        googleMapsHref={venue.google_maps_href}
        onClose={() => setSheetOpen(false)}
        onCopy={copyAddress}
      />

      <VenueLightbox
        photos={heroPhotos}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onStep={stepLightbox}
        isFlyer={isFlyerFallback}
      />
    </GlobalLayout>
  );
};

export default VenueEntity;
