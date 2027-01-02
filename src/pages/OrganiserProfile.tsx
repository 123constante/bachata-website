import React from 'react';
import { heroBio } from '@/modules/profile/organiserHeroBio';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useProfilePageView } from '@/lib/useProfilePageView';
import { Suspense, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { cn } from '@/lib/utils';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { ManagedBadge, PublicClaimCard } from '@/modules/organiser/shared/components/PublicClaimCard';
import { signInToClaimHref } from '@/modules/organiser/shared/publicClaim';
import { ownershipFacts } from '@/modules/organiser/shared/ownership';
import type { EipBridge } from '@/modules/organiser/edit-in-place/bridge';
import { extractIgHandle } from '@/lib/organiserLinkLabels';
import {
  NO_PUBLIC_CONTACT,
  fetchOrganiserOwnership,
  fetchPublicContactOrThrow,
  organiserOwnershipQueryKey,
  organiserPublicContactQueryKey,
} from '@/modules/organiser/shared/ownershipApi';
import { fetchClaimHint, myAccessRequestsQueryKey, organiserClaimHintQueryKey, organiserHomeQueryKey } from '@/modules/organiser/shared/selfServeApi';
import { isMailboxProvenToken } from '@/modules/organiser/shared/sessionProof';
import { useIsMobile } from '@/hooks/use-mobile';
import { ChevronLeft } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { useEntitySlugOrId, useCanonicalReplaceState } from '@/lib/seo';
import {
  buildTelHref,
  buildWhatsAppHref,
} from '@/lib/contactValidation';
import {
  hostMatchesDomain,
  withNormalizedProtocol,
} from '@/lib/organiserProfileUpdate';
import { londonDayRangeUtc } from '@/lib/londonDate';
import {
  type WallClock,
  asWallClockOrNull,
  formatWallClockLocal,
  wallClockExactDateKey,
} from '@/lib/time/wallClock';
import { useLondonToday } from '@/hooks/useLondonToday';
import { NO_DATES_ANNOUNCED, organiserEmptyState } from '@/modules/profile/organiserEmptyState';
import { organiserStatsByFeed } from '@/modules/profile/organiserStatsByFeed';
import { RetryButton } from '@/modules/profile/RetryButton';
import { useStickyFailure } from '@/modules/profile/useStickyFailure';
import { pickNationalityCode } from '@/components/people/nationality';
import { usePeopleBadges } from '@/modules/person-page/badges';
import { teamFromPublicRows } from '@/modules/profile/organiserTeam';
import { fetchOrganiserPublicTeam, organiserPublicTeamKey } from '@/modules/organiser/team/publicTeamApi';
import { OrganiserStatsStrip, posterStats } from '@/modules/profile/OrganiserStatsStrip';
import { OrganiserGetInTouch, buildContactRows } from '@/modules/profile/OrganiserGetInTouch';
import { ORG_PATHS } from '@/modules/organiser/shell/paths';
import { OrganiserTeamSection } from '@/modules/profile/OrganiserTeamSection';
import OrganiserHeroM, { HeroBio } from '@/pages/OrganiserHeroM';
import '@/pages/organiserPhoneLook.css';
import { useListImpressions } from '@/lib/listImpressions';
import NightsCard from '@/modules/profile/NightsCard';
import { metaCourse } from '@/lib/courseRowLabel';
import PastHighlights from '@/modules/profile/PastHighlights';
import SeriesDatesSheet, { type SeriesSheetDate } from '@/components/events/SeriesDatesSheet';
import PastFullList from '@/modules/profile/PastFullList';
import { countdownChip, ticketDateParts, upcomingWording, ticketVenue, seriesTicketVenue, monthDividerLabel, shortDateLabel, actionLabel as nightsActionLabel, fallbackInitials } from '@/modules/profile/nightsCardModel';
import { groupByEventId, stableRowKey } from '@/lib/eventListGrouping';
import { ReportProblemLink } from '@/lib/contactLinks';
import { useNoindexMeta } from '@/hooks/useNoindexMeta';
import {
  type EventRow,
  type OrgOccRow,
  fetchOrganiserEntity,
  fetchOrganiserEvents,
  fetchOrganiserFutureOccEvents,
  fetchOrganiserPastOccEvents,
  organiserEntityQueryKey,
  organiserEventsQueryKey,
  organiserOccEventsQueryKey,
  organiserOccEventsPastQueryKey,
} from '@/modules/profile/organiserPublicProfile';

// --- Types ---

type OrgEvent = EventRow & { displayStart: WallClock | null; occurrenceId?: string | null; cityName?: string | null; course?: unknown };

type UpcomingListItem =
  | { kind: 'single'; event: OrgEvent }
  | {
      kind: 'series';
      eventId: string;
      name: string;
      posterUrl: string | null;
      location: string | null;
      dates: OrgEvent[];
    };

const EMPTY_NATIONALITY: ReadonlyMap<string, string | null> = new Map();

type EntityProfile = {
  id: string;
  name: string;
  avatar_url: string | null;
  bio: string | null;
  socials: Record<string, string | undefined> | null;
  city_id: string | null;
  instagram: string | null;
  facebook: string | null;
  website: string | null;
  organisation_category: string | null;
  founded_year: number | null;
  cities: { name: string; slug: string } | null;
  /** Drafted City from the edit-in-place overlay (eip.overlay), when present. */
  city?: string | null;
};

// --- Design tokens ---

const D = {
  black:     '#0C0A0D',
  ground:    '#2A1611',
  gold:      '#E7BE6E',
  cream:     '#F6F1EA',
};
const SERIF = "'Cormorant Garamond', Georgia, serif";
const BODY  = "'Manrope', 'Inter Variable', system-ui, sans-serif";

// --- Helpers ---

const SEC_PAD: React.CSSProperties = { paddingLeft: 14, paddingRight: 14, paddingTop: 6, paddingBottom: 16 };

const initials = (name: string | null | undefined): string => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

// displayStart is a branded WallClock (stored local-as-UTC). These read it
// AS STORED via the wallClock formatters -- the old `new Date(raw).toLocale*`
// rendered the time an hour late in BST (the live "8:00pm" bug for a stored
// 19:00 on /organisers/cumbaye) and the date a day early west of UTC.
const eventTime = (wc: WallClock | null | undefined): string | null => {
  // A date-only value (the instance_date fallback) carries no time; and suppress
  // an exact-midnight placeholder, as the old `!raw.includes('T')` / 00:00 gates did.
  if (!wc || wallClockExactDateKey(wc) || formatWallClockLocal(wc, 'HH:mm') === '00:00') {
    return null;
  }
  return formatWallClockLocal(wc, 'HH:mm');
};


// extractIgHandle / extractFbHandle / extractDomain live in
// src/lib/organiserLinkLabels.ts, shared with the owner's edit-in-place rows.
// The save-time link validators went with the legacy Edit profile dialog
// (retireLegacyEditDialog): edit-in-place validates in fieldRules.ts.

// --- Sub-components ---

/** The empty states' one way out: what is on elsewhere. */
const BrowseNightsLink = () => (
  <Link to="/parties" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 48, padding: '1px 6px', borderRadius: 12, background: 'linear-gradient(160deg,#F4D89A,#D2A350)', color: '#1a1208', fontSize: 15, fontWeight: 800, textDecoration: 'none' }}>
    Browse events
  </Link>
);

/** Month divider above the first ticket of each month: italic serif, gold rules fading out either side. */
const MonthDivider = ({ label }: { label: string }) => (
  <div data-testid="upcoming-month" style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '8px 0 7px', fontFamily: SERIF, fontStyle: 'italic', fontSize: 16, lineHeight: 1, fontWeight: 600, color: '#F4D89A' }}>
    <span aria-hidden="true" style={{ flex: 1, height: 1, background: 'linear-gradient(90deg,rgba(231,190,110,0),rgba(231,190,110,0.45))' }} />
    <span>{label}</span>
    <span aria-hidden="true" style={{ flex: 1, height: 1, background: 'linear-gradient(270deg,rgba(231,190,110,0),rgba(231,190,110,0.45))' }} />
  </div>
);

/**
 * A feed that FAILED (S1, prod verify doc E4): one quiet line in place of the
 * section, with a retry. Never the empty-state copy -- a failure is not "no
 * nights". Explicit px sizes: html is ~13.5px on phones, so rem tap targets
 * render small.
 */
const FeedErrorLine = ({ feed, what, onRetry, retrying }: { feed: 'upcoming' | 'past'; what: string; onRetry: () => void; retrying: boolean }) => (
  <section className="px-5 md:px-12 py-3" style={{ borderBottom: '1px solid rgba(246,241,234,0.08)' }} data-testid={`org-feed-error-${feed}`} role="status">
    <p style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, margin: 0, fontSize: 14, color: 'rgba(246,241,234,0.75)' }}>
      Couldn&rsquo;t load {what}.
      <RetryButton onRetry={onRetry} pending={retrying} />
    </p>
  </section>
);

// Tickets shown before "Show more events" (a series is one ticket).
const UPCOMING_VISIBLE = 4;

// Scrolls a section's top into view without touching the URL hash (a hash
// link adds a history entry and cannot target a section that renders late).
const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
const scrollToId = (id: string) => {
  document.getElementById(id)?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
};
// Collapsing a long list: bring the section top back only if it has scrolled
// above the viewport -- otherwise scrollIntoView would move the page DOWN.
const scrollBackIfAbove = (id: string) => {
  const el = document.getElementById(id);
  if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
};

// Props for the Next nights card (design D4). A series passes `series` and gets no time.
const buildNightsCardProps = (
  event: OrgEvent,
  todayKey: string,
  organiserName: string,
  series?: { name: string; posterUrl: string | null; location: string | null; dateCount: number; onClick: () => void },
) => {
  const key = formatWallClockLocal(event.displayStart, 'yyyy-MM-dd');
  const chip = countdownChip(key, todayKey);
  const name = series?.name ?? event.name;
  const venue = ticketVenue(series ? series.location : event.location);
  const parts = ticketDateParts(key);
  return {
    href: event.occurrenceId ? `/event/${event.id}?occurrenceId=${event.occurrenceId}` : `/event/${event.id}`,
    onClick: series?.onClick,
    name,
    posterUrl: series ? series.posterUrl : event.poster_url,
    weekday: formatWallClockLocal(event.displayStart, 'EEEE') ?? '',
    day: parts?.day ?? '--',
    month: parts?.month ?? 'TBA',
    chipText: chip?.text ?? null,
    chipSoon: chip?.soon ?? false,
    metaLine: venue,
    course: event.course,
    time: series ? null : eventTime(event.displayStart),
    dateCount: series?.dateCount,
    actionLabel: nightsActionLabel(),
    initials: fallbackInitials(name, organiserName),
  };
};

// The owner's edit-in-place layer: its own chunk, loaded ONLY when
// ownershipFacts says canEdit, so a visitor downloads and requests nothing new.
/**
 * Owner layer only: sizes the heading to its widest line of text. A wrapped
 * heading is otherwise as wide as the row, so the Name pencil beside it lands far
 * from the text. Inactive (no inline width, nothing measured) for everyone else.
 */
function useHugText(active: boolean) {
  const ref = useRef<HTMLHeadingElement | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!active || !el) return undefined;
    const fit = () => {
      el.style.width = '';
      const range = document.createRange();
      if (typeof range.getClientRects !== 'function') return; // jsdom
      range.selectNodeContents(el);
      const widest = Math.max(0, ...Array.from(range.getClientRects()).map((r) => r.width));
      if (widest > 0 && widest < el.getBoundingClientRect().width) el.style.width = `${Math.ceil(widest) + 2}px`;
    };
    fit();
    window.addEventListener('resize', fit);
    void document.fonts?.ready.then(fit);
    return () => {
      window.removeEventListener('resize', fit);
      el.style.width = '';
    };
  });
  return ref;
}

const EditInPlaceLayer = lazyWithRetry(() => import('@/modules/organiser/edit-in-place/EditInPlaceLayer'));

// --- Main component ---

const OrganiserProfile = () => {
  const { id: routeParam } = useParams<{ id: string }>();
  const trackImpression = useListImpressions('organiser');
  const resolved = useEntitySlugOrId(routeParam, 'organiser_profiles');
  const id = resolved.id ?? undefined;
  useCanonicalReplaceState({
    arrivedViaUuid:
      resolved.arrivedViaUuid || (Boolean(resolved.slug) && routeParam !== resolved.slug),
    slug: resolved.slug,
    buildPath: (s) => `/organisers/${s}`,
  });
  const navigate = useNavigate();
  const { user, session } = useAuth();
  const queryClient = useQueryClient();
  // W7: decoded once per token, not per render of this page.
  const mailboxProven = useMemo(() => isMailboxProvenToken(session?.access_token), [session?.access_token]);

  const isMobile = useIsMobile();
  // Browser bar matches the brown page on phones while this page is mounted.
  React.useEffect(() => {
    if (isMobile === false || typeof window === 'undefined' || !window.matchMedia?.('(max-width: 767px)').matches) return;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) return;
    const old = meta.getAttribute('content');
    meta.setAttribute('content', D.ground);
    return () => { if (old !== null) meta.setAttribute('content', old); };
  }, [isMobile]);
  // Set by the lazy owner layer (null for everyone else): pencils + drafted values.
  const [eip, setEip] = useState<EipBridge | null>(null);
  // Owner layer only: the name's box hugs its widest line so the Name pencil sits right beside the text.
  const nameRef = useHugText(!!eip);
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const [openSeriesEventId, setOpenSeriesEventId] = useState<string | null>(null);
  const [pastListOpen, setPastListOpen] = useState(false);
  const [activePastYear, setActivePastYear] = useState<string | null>(null);
  // The claim line's tap while the claim card's own button is not on the page yet: show the card itself.
  const [claimOpen, setClaimOpen] = useState(false);
  const claimSlotRef = useRef<HTMLDivElement | null>(null);
  const { data: entity, isLoading: entityLoadingRaw, error, refetch: refetchEntity, isFetching: entityFetching, isPaused: entityPaused } = useQuery({
    queryKey: organiserEntityQueryKey(id),
    queryFn: () => fetchOrganiserEntity(id as string),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });

  useProfilePageView(entity ? id : undefined, 'organiser');

  // The entity error screen stays up (pending) while its Try again runs (LOW-6).
  const { failed: entityReadFailed, retrying: entityRetrying } = useStickyFailure(!!error, entityFetching);
  // A failed address lookup, or a read waiting for signal, is the same "couldn't load" as a failed read.
  const entityFailed = entityReadFailed || resolved.isError || (entityPaused && !entity);
  const isLoading = (entityLoadingRaw || resolved.isLoading) && !entityFailed;

  // A page that is not found (retired, archived, or never existed) is kept out of search.
  // A transient read ERROR is not "not found" (E8): no noindex for it.
  useNoindexMeta(!isLoading && !entityFailed && !entity);

  // Ownership comes from entity_members through organiser_ownership_v1 (never the
  // legacy claimed_by pointer). Skipped for a signed-out visitor with the
  // self-serve flag off: nothing on the page would use it. An RPC error is
  // "unknown" (null), which shows nothing rather than guessing.
  const userId = user?.id;
  const { data: ownership = null } = useQuery({
    queryKey: organiserOwnershipQueryKey(id, userId),
    queryFn: () => fetchOrganiserOwnership(id as string),
    enabled: !!id && !!entity && (!!userId || flags.organiserSelfServe),
    staleTime: 60 * 1000,
  });
  // The claim hint is signed-in only (anon is refused by the RPC).
  const { data: claimHint = null, isLoading: claimHintLoading } = useQuery({
    queryKey: organiserClaimHintQueryKey(id, userId),
    queryFn: () => fetchClaimHint(id as string),
    enabled: !!id && !!entity && !!userId && flags.organiserSelfServe,
    staleTime: 60 * 1000,
  });
  // The WhatsApp / Call rows: null unless the organiser is live AND the
  // show_phone_publicly switch is on. An RPC ERROR is its own state (E9):
  // Contact keeps the stored-link rows and says the details did not load.
  const { data: publicContact = NO_PUBLIC_CONTACT, isLoading: publicContactLoading, isError: publicContactErrorRaw, refetch: refetchPublicContact, isFetching: publicContactFetching } = useQuery({
    queryKey: organiserPublicContactQueryKey(id),
    queryFn: () => fetchPublicContactOrThrow(id as string),
    enabled: !!id && !!entity,
    staleTime: 5 * 60 * 1000,
  });

  const { failed: publicContactError, retrying: publicContactRetrying } = useStickyFailure(publicContactErrorRaw, publicContactFetching);

  // The ONE place that turns those answers into badge / card / claim button /
  // edit access (ownership.ts); nothing below re-derives any of them.
  const facts = ownershipFacts({ flagOn: flags.organiserSelfServe, signedIn: !!user, ownership, hint: claimHint, hintLoading: claimHintLoading });

  // Each feed query THROWS on an RPC error (S1) -- React Query retries it, and
  // its isError drives the page's error line instead of a false empty state.
  const { data: allEvents = [], isLoading: allEventsLoading, isError: allEventsErrorRaw, refetch: refetchAllEvents, isFetching: allEventsFetching } = useQuery({
    queryKey: organiserEventsQueryKey(id),
    queryFn: () => fetchOrganiserEvents(id as string),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });

  const { data: futureOccs = [], isLoading: futureOccsLoading, isError: futureOccsErrorRaw, refetch: refetchFutureOccs, isFetching: futureOccsFetching } = useQuery({
    queryKey: organiserOccEventsQueryKey(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
    queryFn: () => fetchOrganiserFutureOccEvents(id as string),
  });

  // Past occurrences. Separate query (and cache key) from the future feed above,
  // so the upcoming list never breaks even if the p_include_past RPC arg is not
  // yet deployed (PostgREST rejects the unknown param -> we degrade to empty).
  // The server tags each row with is_past (inverse of the 6h-grace keep-window);
  // we keep only is_past rows so today's already-ended events count as past.
  // The 10-year window itself lives in fetchOrganiserPastOccEvents now, shared
  // with app/routes/organiser.tsx's loader prefetch.
  const { data: pastOccs = [], isLoading: pastOccsLoading, isError: pastOccsErrorRaw, refetch: refetchPastOccs, isFetching: pastOccsFetching } = useQuery({
    queryKey: organiserOccEventsPastQueryKey(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
    queryFn: () => fetchOrganiserPastOccEvents(id as string),
  });

  // P2: the public Team is organiser_public_team_v1 -- owners, managers, then listed
  // people, already filtered (hides, opt-outs, inactive) and ordered (sort_key) by the
  // RPC. Its key is NOT ['organiser-team', id] (organiser_team_v1, the owner layer's
  // access read). The direct organiser_team_members read stays the edit layer's source.
  const { data: publicTeamRows = [], isLoading: teamMembersLoading, isError: teamMembersErrorRaw, refetch: refetchTeamMembers, isFetching: teamMembersFetching } = useQuery({
    queryKey: organiserPublicTeamKey(id),
    // Throws on error or a bad shape: a failed read is an error line, not "no team" (S1).
    queryFn: () => fetchOrganiserPublicTeam(id as string),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });

  // Fix round 1 (LOW-6): a failed read stays failed while its Try again runs, so
  // the error line can show its pending state instead of vanishing into loading.
  const { failed: allEventsError } = useStickyFailure(allEventsErrorRaw, allEventsFetching);
  const { failed: futureOccsError } = useStickyFailure(futureOccsErrorRaw, futureOccsFetching);
  const { failed: pastOccsError } = useStickyFailure(pastOccsErrorRaw, pastOccsFetching);
  const { failed: teamMembersError, retrying: teamMembersRetrying } = useStickyFailure(teamMembersErrorRaw, teamMembersFetching);

  // S3 (read side): the ONE Team mapping, in the RPC's order (teamFromPublicRows).
  const team = useMemo(() => teamFromPublicRows(publicTeamRows), [publicTeamRows]);
  const teamCount = team.people.length;
  const teamIds = useMemo(() => team.people.map((p) => p.personId), [team]);
  // Each circle's flag (dancer_profiles.nationality). A failed flag read only drops
  // the flags; it never hides the Team.
  const { data: teamNationality = EMPTY_NATIONALITY } = useQuery({
    queryKey: ['organiser-public-team-flags', id, teamIds],
    queryFn: async (): Promise<ReadonlyMap<string, string | null>> => {
      const { data, error } = await supabase.from('dancer_profiles').select('id, nationality').in('id', teamIds);
      if (error) throw new Error(error.message);
      return new Map((data ?? []).map((d) => [d.id, pickNationalityCode(d)]));
    },
    enabled: teamIds.length > 0,
    staleTime: 5 * 60 * 1000,
  });
  // The role-aware link from the people-badges mapping (TeamCircle's rule, now teamPersonLink).
  const { badges: teamBadges, isLoading: teamBadgesLoading, isError: teamBadgesError } = usePeopleBadges(teamIds);
  const teamBadgesState = teamBadgesLoading ? 'loading' : teamBadgesError ? 'error' : 'ready';

  // Start of London-today as a true-UTC instant; reactive so a long-lived tab
  // rolls the upcoming/past split over at midnight (was frozen at mount).
  const todayKey = useLondonToday();
  const todayMs = useMemo(() => londonDayRangeUtc(todayKey).start.getTime(), [todayKey]);

  const { upcomingEvents, pastEvents } = useMemo(() => {
    const eventById = new Map(allEvents.map((e) => [e.id, e]));
    const upcoming: OrgEvent[] = [];
    const eventsWithFutureOcc = new Set<string>();
    for (const occ of futureOccs) {
      if (occ.is_cancelled) continue;
      const e = eventById.get(occ.event_id);
      if (!e) continue;
      eventsWithFutureOcc.add(occ.event_id);
      const poster = occ.cover_image_url || (Array.isArray(occ.photo_url) ? occ.photo_url[0] : null) || e.poster_url;
      upcoming.push({ ...e, name: occ.name || e.name, poster_url: poster, location: occ.location ?? e.location, cityName: occ.city_name ?? null, displayStart: asWallClockOrNull(occ.start_time ?? occ.instance_date), occurrenceId: occ.occurrence_id, course: metaCourse((occ as { meta_data?: unknown }).meta_data) });
    }
    // Past list: driven by real past occurrences (server is_past flag), one
    // OrgEvent per past date. Cancelled rows are passed through by the RPC, so
    // skip them here to keep the "X hosted" count honest.
    const past: OrgEvent[] = [];
    const pastSeen = new Set<string>();
    for (const occ of pastOccs) {
      if (occ.is_cancelled) continue;
      if (!occ.is_past) continue;
      const e = eventById.get(occ.event_id);
      if (!e) continue;
      // startRaw stays a RAW string: it feeds the dedupe key (a template
      // interpolation, which the brand forbids). displayStart is branded below.
      const startRaw = occ.start_time ?? occ.instance_date ?? null;
      const dedupeKey = occ.occurrence_id ?? `${occ.event_id}:${startRaw}`;
      if (pastSeen.has(dedupeKey)) continue;
      pastSeen.add(dedupeKey);
      const poster = occ.cover_image_url || (Array.isArray(occ.photo_url) ? occ.photo_url[0] : null) || e.poster_url;
      past.push({ ...e, name: occ.name || e.name, poster_url: poster, location: occ.location ?? e.location, cityName: occ.city_name ?? null, displayStart: asWallClockOrNull(startRaw), occurrenceId: occ.occurrence_id });
    }
    // Base-date fallback only for legacy events the occurrence feed never
    // surfaced (no future AND no past occurrence row at all). EventRow.start_time
    // / .date stay RAW strings -- their semantics are genuinely mixed and this
    // fallback is unreachable on live data (0 of 15 organisers sampled); displayStart
    // is branded at the push.
    const eventsWithAnyOcc = new Set<string>([...eventsWithFutureOcc, ...pastOccs.map((o) => o.event_id)]);
    // Skipped while either occurrence feed has FAILED (S1): "no occurrence row"
    // is then unknowable, and the fallback would list every series by its base
    // date in place of the error line.
    if (!futureOccsError && !pastOccsError) for (const e of allEvents) {
      if (eventsWithAnyOcc.has(e.id)) continue;
      const baseRaw = e.start_time ?? e.date;
      const baseMs = baseRaw ? new Date(baseRaw).getTime() : NaN;
      const nextStart = baseRaw && !Number.isNaN(baseMs) && baseMs >= todayMs ? baseRaw : null;
      if (nextStart) { upcoming.push({ ...e, displayStart: asWallClockOrNull(nextStart), occurrenceId: null }); }
      else if (!baseRaw) { upcoming.push({ ...e, displayStart: null, occurrenceId: null }); }
      else { past.push({ ...e, displayStart: asWallClockOrNull(baseRaw), occurrenceId: null }); }
    }
    // Sort by a reader-derived key, NOT `displayStart ?? ''` -- coercing a branded
    // WallClock to '' launders it to `string & WallClock` (defeats the brand).
    const sortKey = (wc: WallClock | null): string =>
      formatWallClockLocal(wc, "yyyy-MM-dd'T'HH:mm") ?? '';
    upcoming.sort((a, b) => sortKey(a.displayStart).localeCompare(sortKey(b.displayStart)));
    past.sort((a, b) => sortKey(b.displayStart).localeCompare(sortKey(a.displayStart)));
    return { upcomingEvents: upcoming, pastEvents: past };
  }, [allEvents, futureOccs, pastOccs, futureOccsError, pastOccsError, todayMs]);

  // S1: the stats strip is ONE pure mapping (organiserStats, via
  // organiserStatsByFeed). It reads the same joined, non-cancelled nights the two
  // lists show, so a stat can never disagree with a list. No strip until the feeds
  // settle (no pop-in). Per-feed (fix round 1, review MED-3): a FAILED feed
  // contributes nothing and its own stat is a marked dash, while the stats the
  // working feed alone proves still show -- never a stat from a failed read (S5).
  // The events feed is the join source, so it failing fails both.
  // A failed feed being retried counts as settled (it is still failed), so the strip does not blink.
  const statsFeedsSettled = (!allEventsLoading || allEventsError) && (!futureOccsLoading || futureOccsError) && (!pastOccsLoading || pastOccsError);
  const statsUpcomingFailed = allEventsError || futureOccsError;
  const statsPastFailed = allEventsError || pastOccsError;
  const entityFoundedYear = (entity as EntityProfile | null | undefined)?.founded_year ?? null;
  const stats = useMemo(() => {
    if (!statsFeedsSettled) return [];
    const nightKey = (wc: WallClock | null) => formatWallClockLocal(wc, "yyyy-MM-dd'T'HH:mm");
    return organiserStatsByFeed({
      now: new Date(),
      upcoming: upcomingEvents.map((e) => ({ start: nightKey(e.displayStart) })),
      past: pastEvents.map((e) => ({ start: nightKey(e.displayStart) })),
      upcomingFailed: statsUpcomingFailed,
      pastFailed: statsPastFailed,
      foundedYear: entityFoundedYear,
    });
    // todayKey: a long-lived tab re-derives "Next night" when London rolls over.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- todayKey is the clock tick, read via new Date()
  }, [statsFeedsSettled, statsUpcomingFailed, statsPastFailed, upcomingEvents, pastEvents, entityFoundedYear, todayKey]);

  // No useSeo() here. OrganiserProfile renders only under app/routes/organiser.tsx,
  // which wraps in InitialVisiblePageTransition and so sets RouteOwnsHeadContext --
  // useSeo returns before touching the head. That route's loader + meta() own it,
  // running resolvePublicName over the same ['entity', id] row this page hydrates,
  // so the nameless-organiser soft-404 is closed on the served HTML.
  //
  // A call stood here, annotated as inert but 'kept correct anyway' in case the
  // wrapper invariant changed. That claimed more than it could: the route's meta()
  // overrides `description` with the truncated bio and has a locked / no-data
  // branch, so a woken call would contradict the document rather than back it up.
  // Deleted for the reason BentoPage.tsx gives, whose census also says which
  // useSeo calls are LIVE -- do not generalise from route type (arc W22).

  // Claiming goes through claim_organiser_v1 (Lever 2 W7, PublicClaimCard
  // below). The direct `claimed_by` UPDATE that stood here is retired: D4's
  // contract pairs every claimed_by with an entity_members owner row, which
  // only the RPC writes.
  // Groups upcomingEvents (one OrgEvent per occurrence, already sorted
  // ascending) by event_id: a recurring series (3+ upcoming dates sharing an
  // event_id) collapses to one 'series' item; 1-2-date groups stay as
  // individual 'single' items. Because upcomingEvents is sorted ascending and
  // grouping preserves first-seen order, `items` comes out "soonest first"
  // for both singles and series with no secondary sort needed -- a series'
  // position is anchored to its earliest upcoming date, which is what we want.
  // Must be before early returns (Rules of Hooks).
  const upcomingListItems = useMemo((): UpcomingListItem[] => {
    return groupByEventId(upcomingEvents).map((g): UpcomingListItem => {
      if (g.kind === 'single') return g;
      const first = g.dates[0];
      return {
        kind: 'series',
        eventId: g.eventId,
        name: first.name,
        posterUrl: first.poster_url,
        location: first.location,
        dates: g.dates,
      };
    });
  }, [upcomingEvents]);

  // Tickets, not dates: a series is one ticket, so the button hides at 4 or fewer tickets.
  const visibleItems = showAllUpcoming ? upcomingListItems : upcomingListItems.slice(0, UPCOMING_VISIBLE);
  // "dates" counts individual occurrences, not list rows -- a collapsed
  // series row counts for all of its dates, not just 1, so this matches what
  // "Show all" actually reveals.
  const itemDateCount = (item: UpcomingListItem): number => (item.kind === 'series' ? item.dates.length : 1);
  const totalUpcomingDateCount = upcomingListItems.reduce((sum, item) => sum + itemDateCount(item), 0);

  const wording = upcomingWording(totalUpcomingDateCount);

  const openSeries = upcomingListItems.find(
    (it): it is Extract<UpcomingListItem, { kind: 'series' }> =>
      it.kind === 'series' && it.eventId === openSeriesEventId,
  ) ?? null;

  // pastEvents is already sorted descending (most recent first), so grouping
  // by first-seen year preserves that order -- no re-sort needed. Memoized
  // like upcomingListItems above: the past window is 10 years, so this walk
  // is worth skipping on unrelated re-renders (edit modal, showAllUpcoming).
  // Must be before early returns (Rules of Hooks).
  const pastByYear = useMemo((): { year: string; events: OrgEvent[] }[] => {
    const byYear = new Map<string, OrgEvent[]>();
    const groups: { year: string; events: OrgEvent[] }[] = [];
    for (const e of pastEvents) {
      // No date, no year chip and no list row: an "Unknown" chip would open an empty list.
      const year = formatWallClockLocal(e.displayStart, 'yyyy');
      if (!year) continue;
      if (!byYear.has(year)) { byYear.set(year, []); groups.push({ year, events: byYear.get(year)! }); }
      byYear.get(year)!.push(e);
    }
    return groups;
  }, [pastEvents]);

  // --- Loading ---
  if (isLoading) {
    return (
      <GlobalLayout showSubheader={false} backHref="/organisers" subheaderTone="onDark" showGradientBg={false} showProgressBar={false}>
        <div className={cn('org-page', flags.organiserPhotoHeader && 'org-look')}>
          <div style={{ height: 320 }} />
          <div style={{ padding: '32px 20px' }}>
            <Skeleton className="h-3 w-48 mb-4" style={{ background: 'rgba(246,241,234,0.1)' }} />
            <Skeleton className="h-10 w-3/4 mb-3" style={{ background: 'rgba(246,241,234,0.1)' }} />
            <Skeleton className="h-4 w-1/2" style={{ background: 'rgba(246,241,234,0.08)' }} />
          </div>
        </div>
      </GlobalLayout>
    );
  }

  // --- Entity read error (E8) ---
  // A transient network/DB failure: say so, offer a retry, keep it indexable.
  // Only a real miss (the read succeeded and found no public row) is "not found".
  if (entityFailed && !entity) {
    return (
      <GlobalLayout showSubheader={false} backHref="/organisers" subheaderTone="onDark" showGradientBg={false} showProgressBar={false}>
        <div data-testid="org-entity-error" role="status" style={{ minHeight: '100vh', background: D.ground, color: D.cream, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: BODY }}>
          <div className="text-center px-6">
            <h1 style={{ fontFamily: SERIF, fontSize: 32, color: D.cream, marginBottom: 12 }}>Couldn&rsquo;t load this organiser</h1>
            <p style={{ color: 'rgba(246,241,234,0.75)', fontSize: 14, maxWidth: 320, margin: '0 auto 20px' }}>
              Check your connection and try again.
            </p>
            <RetryButton
              onRetry={() => (resolved.isError ? resolved.refetch() : void refetchEntity())}
              pending={entityRetrying}
              style={{ background: D.gold, color: D.black, borderRadius: 100, padding: '0 16px' }}
            />
          </div>
        </div>
      </GlobalLayout>
    );
  }

  // --- Not found ---
  if (!entity) {
    return (
      <GlobalLayout showSubheader={false} backHref="/organisers" subheaderTone="onDark" showGradientBg={false} showProgressBar={false}>
        <div style={{ minHeight: '100vh', background: D.ground, color: D.cream, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: BODY }}>
          <div className="text-center px-6">
            <h1 style={{ fontFamily: SERIF, fontSize: 48, color: D.cream, marginBottom: 12 }}>Organiser not found</h1>
            <p style={{ color: 'rgba(246,241,234,0.55)', fontSize: 14, maxWidth: 320, margin: '0 auto 24px' }}>
              The organiser profile you&rsquo;re looking for doesn&rsquo;t exist.
            </p>
            <button
              onClick={() => navigate('/organisers')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-full"
              style={{ background: 'rgba(246,241,234,0.1)', border: '1px solid rgba(246,241,234,0.2)', color: D.cream, cursor: 'pointer' }}
            >
              <ChevronLeft className="w-4 h-4" /> Back to organisers
            </button>
          </div>
        </div>
      </GlobalLayout>
    );
  }

  // --- Data prep ---
  // An owner's unsaved drafts are shown in place (eip.overlay is {} otherwise).
  const ep = { ...(entity as EntityProfile), ...(eip?.overlay ?? {}) } as EntityProfile;
  const socials          = ep.socials as { instagram?: string; website?: string } | null;
  const instagramRaw     = ep.instagram  || socials?.instagram  || null;
  const websiteRaw       = ep.website    || socials?.website    || null;
  const contactPhone     = publicContact.contact_phone;
  const contactEmail     = publicContact.contact_email;
  const organisationCategory = ep.organisation_category || null;

  // withNormalizedProtocol is the shared normaliser (organiserProfileUpdate.ts),
  // the same one the edit-in-place save path builds its patch with.
  // hostMatchesDomain, never a substring test -- a stored value that only
  // MENTIONS "instagram.com"/"facebook.com" (a query string, a look-alike
  // subdomain) must not render as a live link under that platform's label.
  const instagramUrl = instagramRaw
    ? (hostMatchesDomain(instagramRaw, 'instagram.com')
        ? withNormalizedProtocol(instagramRaw, 'instagram.com')
        : /^https?:\/\//i.test(instagramRaw)
          ? null
          : `https://instagram.com/${instagramRaw.replace('@', '')}`)
    : null;
  const websiteUrl   = websiteRaw ? withNormalizedProtocol(websiteRaw) : null;
  const whatsappUrl = buildWhatsAppHref(contactPhone);

  // Facebook and email are not Contact rows (owner decisions): the values stay
  // stored and editable in the owner layer, they just are not offered here.
  const igHandle = instagramUrl ? extractIgHandle(instagramRaw) : null;
  const contactRows = buildContactRows({
    phone: contactPhone, whatsappHref: whatsappUrl, telHref: buildTelHref(contactPhone),
    instagramUrl, instagramHandle: igHandle, websiteUrl,
  });
  // Unknown (null), not false, while WhatsApp/Email failed to load and no stored
  // link shows (fix round 1, review L2): an owner is never told to complete
  // contact details that may well be there.
  const hasContact: boolean | null = contactRows.length > 0 || contactEmail ? true : publicContactError ? null : false;

  // S1: which sections FAILED (after React Query's retry). The events feed is
  // the join source for both lists, so it failing fails both; the future and
  // past feeds fail independently, and one failing never hides the other list.
  const upcomingFailed = allEventsError || futureOccsError;
  const pastFailed = allEventsError || pastOccsError;
  const retryUpcoming = () => { if (allEventsError) void refetchAllEvents(); if (futureOccsError) void refetchFutureOccs(); };
  const retryPast = () => { if (allEventsError) void refetchAllEvents(); if (pastOccsError) void refetchPastOccs(); };
  const retryingUpcoming = (allEventsError && allEventsFetching) || (futureOccsError && futureOccsFetching);
  const retryingPast = (allEventsError && allEventsFetching) || (pastOccsError && pastOccsFetching);
  // Contact, upcoming and past all failed: one line for the page, not three
  // (drawing: did-not-load). What did load (stored links, team) still shows.
  const pageFailed = publicContactError && upcomingFailed && pastFailed;
  const retryPage = () => { void refetchPublicContact(); if (allEventsError) void refetchAllEvents(); if (futureOccsError) void refetchFutureOccs(); if (pastOccsError) void refetchPastOccs(); };
  const shownStats = posterStats(stats, { count: pastEvents.length, failed: statsPastFailed })
    .filter((s) => statsFeedsSettled && !(pageFailed && s.failed));
  // No empty state while a NIGHTS feed has failed: "no nights" / "nothing
  // upcoming" is a fact a failure cannot prove; the error lines say what
  // happened instead. A team or contact failure does not hide it (fix round 1,
  // review LOW-5): it passes the unknown as null, which is never "blank".
  const emptyKind = upcomingFailed || pastFailed ? null : organiserEmptyState({
    loading: allEventsLoading || futureOccsLoading || pastOccsLoading || (teamMembersLoading && !teamMembersError) || (publicContactLoading && !publicContactError),
    upcoming: upcomingListItems.length,
    past: pastEvents.length,
    hasBio: !!entity.bio?.trim(),
    hasContact,
    team: teamMembersError ? null : teamCount,
    canEdit: facts.canEdit,
  });
  // W7: the badge and the "Is this you?" card come from `facts` (computed above,
  // behind the self-serve flag, off in production until launch).
  const claimUser = user ? { id: user.id, email: user.email } : null;
  const publicPath = `/organisers/${resolved.slug ?? routeParam ?? ''}`;

  // ep, not entity: an owner's drafted City shows in place.
  const cityName = ep.cities?.name ?? ep.city ?? null;

  // The bio is shown once, in the header: two lines, More for the rest.
  const hero = heroBio(ep.bio, cityName, organisationCategory);
  // The claim card keeps every state; this line only presses its button.
  const openClaim = () => {
    const button = claimSlotRef.current?.querySelector<HTMLButtonElement>('[data-testid="public-claim-open"]');
    if (button) button.click();
    else setClaimOpen(true);
  };
  const showMoreBtn: React.CSSProperties = { display: 'block', width: '100%', minHeight: 46, margin: '2px 0 0', padding: '1px 6px', background: 'none', border: '1px solid rgba(231,190,110,0.45)', borderRadius: 12, color: D.gold, fontFamily: 'system-ui, sans-serif', fontSize: 13.5, fontWeight: 700, cursor: 'pointer', textAlign: 'center' };

  // --- Render ---
  return (
    <GlobalLayout showSubheader={false} backHref="/organisers" subheaderTone="onDark" showGradientBg={false} showProgressBar={false}>
      <article className={cn('org-page', flags.organiserPhotoHeader && 'org-look')}>
        <div className="org-cols">
        <div className={cn('org-aside', eip && 'org-aside-own')}>
        <OrganiserHeroM
          key={entity.id}
          avatarUrl={ep.avatar_url ?? null}
          name={ep.name}
          initials={initials(ep.name)}
          line={eip ? null : [cityName, organisationCategory].filter(Boolean).join(' \u00b7 ') || null}
          meta={eip?.slot('meta')}
          badge={facts.showBadge ? <ManagedBadge size="md" /> : null}
          nameRef={nameRef}
          nameClassName={eip?.mark('name')}
          nameSlot={eip?.slot('name')}
          bio={hero.text && !hero.fallback ? <HeroBio short={hero.text} full={(ep.bio ?? '').trim()} truncated={hero.truncated} className={eip?.mark('bio')} /> : null}
          aboutSlot={eip?.slot(ep.bio ? 'about' : 'about-empty')}
          photoSlot={eip?.slot('photo')}
        />

        <OrganiserStatsStrip stats={shownStats} onNextNight={() => scrollToId('upcoming')} />
        {pageFailed && (
          <div className="org-fail" role="status" data-testid="org-page-error" style={{ paddingTop: 24 }}>
            <p>This page didn&rsquo;t fully load.</p>
            <RetryButton onRetry={retryPage} pending={publicContactRetrying || retryingUpcoming || retryingPast} />
          </div>
        )}
        {eip?.slot('card')}

        <OrganiserGetInTouch rows={contactRows} contactFailed={publicContactError && !pageFailed} retrying={publicContactRetrying} onRetry={() => void refetchPublicContact()} />
        {eip?.slot('contact')}
        {eip?.slot('links')}

        <OrganiserTeamSection
          team={team}
          failed={teamMembersError}
          ownEmptyHref={facts.canEdit && !teamMembersLoading ? ORG_PATHS.team : null}
          retrying={teamMembersRetrying}
          onRetry={() => void refetchTeamMembers()}
          nationality={teamNationality}
          badges={teamBadges}
          badgesState={teamBadgesState}
        />
        {eip?.slot('team')}
        </div>

        <div className="org-main">
        {/* Owner-only (canEdit): a wholly blank profile is prompted to complete
            itself. organiserEmptyState never returns 'owner-blank' for a visitor. */}
        {emptyKind === 'owner-blank' && (
          <section className="px-5 md:px-12 py-8 md:py-10 text-center" data-testid="org-public-empty" data-kind={emptyKind}>
            <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase' as const, color: D.gold, margin: '0 0 12px' }}>Your profile</p>
            <h2 style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 'clamp(22px,4vw,30px)', color: D.cream, margin: '0 0 10px' }}>Just getting started</h2>
            {/* retireLegacyEditDialog: the one editor is edit-in-place. The copy names
                only controls the owner layer puts on screen (the photo pencil in the
                hero, the Your links pencils, the About pencil here); until the lazy
                layer has loaded it names none and the action is disabled with a
                reason. docs/design/organiser-retire-legacy-edit-dialog.md */}
            <p style={{ fontSize: 14, color: 'rgba(246,241,234,0.6)', maxWidth: 420, margin: '0 auto 22px', lineHeight: 1.5 }}>
              {eip
                // Rule 18: ONE prompt for About. The layer's "Complete your page" card at the
                // top asks for the bio (a blank page always shows it), so this box does not.
                ? <>Use Complete your page at the top to add your logo, the year you started, Instagram, your website and About, so dancers know who you are before your first night goes up.</>
                : <>Add a bio, photo and your social links so dancers know who you are before your first night goes up.</>}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 8 }}>
              {eip ? null : (
                <button type="button" disabled aria-disabled="true" data-testid="org-blank-loading" style={{ minHeight: 44, padding: '0 18px', borderRadius: 100, background: 'transparent', color: 'rgba(246,241,234,0.6)', fontSize: 13, fontWeight: 700, border: '1px solid rgba(246,241,234,0.25)', cursor: 'default' }}>
                  Loading your editor&hellip;
                </button>
              )}
              {eip?.slot('create-first-event')}
            </div>
          </section>
        )}
        {/* NEXT EVENTS (lower-fable ticket wall) */}
        {upcomingFailed && !pageFailed && upcomingListItems.length === 0 && <FeedErrorLine feed="upcoming" what="dates" onRetry={retryUpcoming} retrying={retryingUpcoming} />}
        {upcomingListItems.length > 0 && (
          <section id="upcoming" className="scroll-mt-16" style={{ ...SEC_PAD, fontVariantNumeric: 'lining-nums' }}>
            <h2 className="org-title">Next events</h2>
            {eip && <div style={{ display: 'flex', justifyContent: 'center', margin: '4px 0 4px' }}>{eip.slot('create-event')}</div>}
            {/* Plain anchor (no handler, no role) so a walk can scroll to the cards without clicking one. */}
            <div id="next-nights-list">
              {visibleItems.map((item, i) => {
                const first = item.kind === 'single' ? item.event : item.dates[0];
                const monthKey = (formatWallClockLocal(first.displayStart, 'yyyy-MM-dd') ?? '').slice(0, 7);
                const prev = i > 0 ? visibleItems[i - 1] : null;
                const prevFirst = prev ? (prev.kind === 'single' ? prev.event : prev.dates[0]) : null;
                const prevMonthKey = prevFirst ? (formatWallClockLocal(prevFirst.displayStart, 'yyyy-MM-dd') ?? '').slice(0, 7) : null;
                const divider = !prev || monthKey !== prevMonthKey ? monthDividerLabel(formatWallClockLocal(first.displayStart, 'yyyy-MM-dd')) : null;
                const soonest = i === 0;
                return (
                  <div key={item.kind === 'single' ? stableRowKey(item.event.occurrenceId, item.event.id, i) : item.eventId}>
                    {divider && <MonthDivider label={divider} />}
                    <div style={{ marginBottom: 8 }}>
                      {item.kind === 'single' ? (
                        <NightsCard impressionRef={trackImpression(item.event.id)} isSoonest={soonest} {...buildNightsCardProps(item.event, todayKey, ep.name)} />
                      ) : (
                        <NightsCard
                          impressionRef={trackImpression(item.eventId)}
                          isSoonest={soonest}
                          {...buildNightsCardProps(item.dates[0], todayKey, ep.name, {
                            name: item.name,
                            posterUrl: item.posterUrl,
                            location: item.location,
                            dateCount: item.dates.length,
                            onClick: () => setOpenSeriesEventId(item.eventId),
                          })}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {upcomingListItems.length > UPCOMING_VISIBLE && (
              <button onClick={() => { if (showAllUpcoming) scrollBackIfAbove('upcoming'); setShowAllUpcoming((v) => !v); }} aria-expanded={showAllUpcoming} data-testid="org-upcoming-more" style={showMoreBtn}>
                {showAllUpcoming ? 'Show fewer' : wording.showMoreLabel}
              </button>
            )}
            {wording.capLine && (
              <p data-testid="org-upcoming-cap-line" style={{ textAlign: 'center', fontSize: 12, opacity: 0.6, margin: '8px 0 0' }}>{wording.capLine}</p>
            )}
          </section>
        )}

        {/* Nothing upcoming: a dashed empty ticket with one way out (brand new, or past events only). */}
        {(emptyKind === 'none' || emptyKind === 'past-only') && (
          <section id="upcoming" className="scroll-mt-16" style={{ ...SEC_PAD, fontVariantNumeric: 'lining-nums' }}>
            <h2 className="org-title">Next events</h2>
            <div data-testid="org-public-empty" data-kind={emptyKind} style={{ border: '1.5px dashed rgba(231,190,110,0.45)', borderRadius: 14, padding: '14px 14px 12px', textAlign: 'center', marginTop: 8 }}>
              <p style={{ fontFamily: SERIF, fontSize: 21, lineHeight: 1.15, fontWeight: 600, margin: '0 0 10px', color: D.cream }}>{NO_DATES_ANNOUNCED}.</p>
              {emptyKind === 'none' && <small style={{ display: 'block', fontSize: 12.5, color: 'rgba(246,241,234,0.72)', margin: '-4px 0 10px' }}>Events show here once the organiser publishes one.</small>}
              <BrowseNightsLink />
              {eip && <div style={{ display: 'flex', justifyContent: 'center', marginTop: 10 }}>{eip.slot(emptyKind === 'none' ? 'create-first-event' : 'create-another-event')}</div>}
            </div>
          </section>
        )}

        {/* PAST EVENTS */}
        {pastFailed && !pageFailed && pastEvents.length === 0 && <FeedErrorLine feed="past" what="past dates" onRetry={retryPast} retrying={retryingPast} />}
        {pastEvents.length > 0 && (
          <div aria-hidden="true" data-testid="org-lower-rule" style={{ height: 1, margin: '16px 20px 0', background: 'linear-gradient(90deg,rgba(231,190,110,0),rgba(231,190,110,.35),rgba(231,190,110,0))' }} />
        )}
        {pastEvents.length > 0 && (
          <section id="past" className="scroll-mt-16" style={{ ...SEC_PAD, fontVariantNumeric: 'lining-nums' }}>
            <h2 className="org-title">{emptyKind === 'past-only' ? 'Recently hosted' : 'Past events'}</h2>
            <PastHighlights
              total={pastEvents.length}
              latest={pastEvents.slice(0, 6).map((e, i) => ({
                key: stableRowKey(e.occurrenceId, e.id, i),
                href: e.occurrenceId ? `/event/${e.id}?occurrenceId=${e.occurrenceId}` : `/event/${e.id}`,
                name: e.name,
                posterUrl: e.poster_url,
                weekday: formatWallClockLocal(e.displayStart, 'EEEE'),
                dateLabel: shortDateLabel(formatWallClockLocal(e.displayStart, 'yyyy-MM-dd')),
                venue: e.location?.trim() || null,
              }))}
              listOpen={pastListOpen}
              onToggleList={() => { if (pastListOpen) { scrollBackIfAbove('past'); setActivePastYear(null); } setPastListOpen((v) => !v); }}
              years={pastByYear.map((g) => g.year)}
              activeYear={activePastYear ?? pastByYear[0]?.year ?? null}
              onYear={(year) => {
                setPastListOpen(true);
                setActivePastYear(year);
                // First month header of that year (the list is newest first).
                setTimeout(() => document.querySelector(`[id^="past-${year}-"]`)?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' }), 50);
              }}
              organiserName={ep.name}
            />
            {pastListOpen && (
              <PastFullList
                // Year-filtered on purpose: the past fetch limit is 5000 rows, so one year at a time keeps the list light.
                rows={pastEvents.filter((e) => !pastByYear.length || (formatWallClockLocal(e.displayStart, 'yyyy-MM-dd') ?? '').startsWith(activePastYear ?? pastByYear[0]?.year ?? '\u0000')).map((e, i) => ({
                  key: stableRowKey(e.occurrenceId, e.id, i),
                  href: e.occurrenceId ? `/event/${e.id}?occurrenceId=${e.occurrenceId}` : `/event/${e.id}`,
                  name: e.name,
                  dateKey: formatWallClockLocal(e.displayStart, 'yyyy-MM-dd'),
                  weekday: formatWallClockLocal(e.displayStart, 'EEEE'),
                  dateLabel: shortDateLabel(formatWallClockLocal(e.displayStart, 'yyyy-MM-dd')),
                  venue: e.location?.trim() || null,
                }))}
              />
            )}
          </section>
        )}

        {/* "Is this your page?" while the organiser is unclaimed: the drawn line,
            with the claim card (every claim state) behind it, see .org-claim-slot.
            Renders nothing when the flag is off or the organiser is managed;
            signed out it offers sign-in back to this page. The RPCs decide. */}
        <div ref={claimSlotRef} className={cn('org-claim-slot', claimOpen && 'org-claim-open')}>
          {facts.showIsThisYou && (
            <p className="org-claim" data-testid="org-claim-line">
              Is this your page?{' '}
              {user ? (
                <button type="button" className="org-claim-go" onClick={openClaim} data-testid="org-claim-go">Claim it</button>
              ) : (
                <Link className="org-claim-go" to={signInToClaimHref(publicPath)} data-testid="org-claim-go">Claim it</Link>
              )}
            </p>
          )}
          <div className="org-claim-card">
            <PublicClaimCard
              key={entity.id}
              facts={facts}
              hint={claimHint}
              organiser={{ id: entity.id, name: entity.name }}
              user={claimUser}
              mailboxProven={mailboxProven}
              returnTo={publicPath}
              onChanged={(outcome) => {
                // The badge reads the refetched row; /account's home and request
                // lists are cached under the user and must not show the old state.
                if (outcome !== 'requested') {
                  void queryClient.invalidateQueries({ queryKey: organiserEntityQueryKey(id) });
                  void queryClient.invalidateQueries({ queryKey: organiserOwnershipQueryKey(id, userId) });
                  void queryClient.invalidateQueries({ queryKey: organiserClaimHintQueryKey(id, userId) });
                }
                if (outcome === 'claimed') void queryClient.invalidateQueries({ queryKey: organiserHomeQueryKey(user?.id) });
                if (outcome !== 'stale') void queryClient.invalidateQueries({ queryKey: myAccessRequestsQueryKey(user?.id) });
              }}
            />
          </div>
        </div>
        <div className="org-wrong"><ReportProblemLink /></div>
        </div>
        </div>

        {facts.canEdit && id && (
          <Suspense fallback={null}>
            <EditInPlaceLayer key={id} organiserId={id} entity={entity} onBridge={setEip} userId={userId} />
          </Suspense>
        )}
      </article>

      <SeriesDatesSheet
        open={!!openSeries}
        onOpenChange={(o) => { if (!o) setOpenSeriesEventId(null); }}
        seriesName={openSeries?.name ?? ''}
        posterUrl={openSeries?.posterUrl ?? null}
        initials={fallbackInitials(openSeries?.name, ep.name)}
        venue={openSeries ? seriesTicketVenue(openSeries.dates) : null}
        dates={(openSeries?.dates ?? []).map((e, i): SeriesSheetDate => {
          const key = formatWallClockLocal(e.displayStart, 'yyyy-MM-dd');
          const chip = countdownChip(key, todayKey);
          const sameYear = (key ?? '').slice(0, 4) === todayKey.slice(0, 4);
          return {
            key: stableRowKey(e.occurrenceId, e.id, i),
            href: e.occurrenceId ? `/event/${e.id}?occurrenceId=${e.occurrenceId}` : `/event/${e.id}`,
            weekday: formatWallClockLocal(e.displayStart, 'EEEE') ?? '',
            dateLabel: formatWallClockLocal(e.displayStart, sameYear ? 'd MMMM' : 'd MMMM yyyy') ?? 'TBA',
            chipText: chip?.text ?? null,
            chipSoon: chip?.soon ?? false,
          };
        })}
      />
    </GlobalLayout>
  );
};

export default OrganiserProfile;
