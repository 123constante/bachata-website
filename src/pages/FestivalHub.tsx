import { Suspense, useCallback, useMemo, useState, useEffect, type MouseEvent } from "react";
import { PageErrorBoundary } from "@/components/ErrorBoundary";
import { motion } from "framer-motion";
import { Users, Home, Car, Heart, ChevronRight, Plane, Music, Star } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Link, useNavigate } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import { ScrollReveal, StaggerContainer, StaggerItem } from "@/components/ScrollReveal";
import GlobalLayout from "@/components/layout/GlobalLayout";
import { useListImpressions } from '@/lib/listImpressions';
import { FESTIVALS_LIST_QUERY_KEY, fetchPublicFestivalsList, filterUpcomingFestivals, type FestivalListItem } from "@/lib/festivalsList";
import { useLondonToday } from "@/hooks/useLondonToday";
import { londonDayRangeUtc } from "@/lib/londonDate";
import { AuthPromptModal } from "@/components/AuthPromptModal";
import { GOING_CHECKIN_ENABLED } from "@/lib/goingCheckin";
import { festivalCountLabel } from "@/pages/festivalCountLabel";
import { GOING_COPY } from "@/modules/going/goingCopy";
import type { FestivalTap } from "@/pages/FestivalHubSignIn";
import { lazyWithRetry } from "@/lib/lazyWithRetry";
import { fetchFestivalNight, festivalNightQueryKey, type FestivalNight } from "@/pages/festivalHubNights";
import { FestivalGoing } from "@/pages/FestivalHubGoing";
import { flags } from "@/lib/featureFlags";
import { LoadFailedBox } from "@/modules/person-page/restore/StateBoxes";
import { FestivalGridCard } from "@/pages/FestivalGridCard";
import { useHomeNow } from "@/modules/home-map/homeClock";

// signinPopup: the email and the code inside the popup, loaded on the tap.
const FestivalSignIn = lazyWithRetry(() => import("@/pages/FestivalHubSignIn").then((m) => ({ default: m.FestivalSignIn })));

// Small flyer under the days countdown. No flyer uploaded: a tile with the festival initial.
const FestivalFlyer = ({ name, posterUrl }: { name: string | null; posterUrl: string | null }) => {
  const [broken, setBroken] = useState(false);
  return posterUrl && !broken ? (
    <img
      src={posterUrl}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setBroken(true)}
      data-testid="festival-flyer"
      className="w-16 h-[86px] rounded-md object-cover border border-primary/20"
    />
  ) : (
    <div
      aria-hidden="true"
      data-testid="festival-flyer-placeholder"
      className="w-16 h-[86px] rounded-md flex items-center justify-center text-2xl font-extrabold text-primary bg-gradient-to-br from-purple-500/30 to-orange-500/30 border border-primary/20"
    >
      {name?.trim().charAt(0).toUpperCase() || String.fromCharCode(9733)}
    </div>
  );
};

const FestivalHubInner = ({ serverTodayKey }: { serverTodayKey?: string }) => {
  // First render pinned to the day the server filtered on (hydration-safe), then
  // re-anchored by the hook on mount and at London midnight.
  const todayKey = useLondonToday(serverTodayKey);
  const trackImpression = useListImpressions('festivals');
  // No useSeo() here: FestivalHub renders only under app/routes/festivals.tsx,
  // which wraps in InitialVisiblePageTransition and so sets RouteOwnsHeadContext --
  // useSeo returns before touching the head. That route's meta() owns it, from the
  // same buildSeoForRoute('festivals'). Which useSeo calls are inert and which are
  // live is a census, not a rule of thumb -- see BentoPage.tsx (arc W22).
  const navigate = useNavigate();
  const [showAuthModal, setShowAuthModal] = useState(false);
  // signinPopup: which festival was tapped, for its card and the remembered tap.
  const [signIn, setSignIn] = useState<FestivalTap | null>(null);
  const askSignIn = (festival: FestivalListItem, night: FestivalNight | null | undefined, going: number | null) =>
    (flags.signinPopup && night ? setSignIn({ festival, night, going }) : setShowAuthModal(true));
  // The countdown is time-derived (getCountdown reads `now`), so its text differs
  // between the build-time prerender and the client's first render → React #425
  // hydration mismatch. (suppressHydrationWarning doesn't help: framer-motion's
  // motion.div drops that React-special prop.) Gate the pill on mount so server +
  // client-first-render agree (pill absent), then it appears + ticks client-side.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // Nothing on this page shows seconds, so it redraws once a minute (and on tab return).
  const clockMs = useHomeNow();
  // Null until mounted (see above). Feeds both looks and "night ended".
  const now = mounted ? new Date(clockMs) : null;

  const getCountdown = (date: Date, now: Date) => {
    const diff = date.getTime() - now.getTime();
    if (diff <= 0) return "Now!";

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    return `${days}d ${hours}h`;
  };

  const selectUpcoming = useCallback(
    (rows: FestivalListItem[]) => filterUpcomingFestivals(rows, todayKey),
    [todayKey],
  );

  const { data: festivals = [], isLoading, isError, isPaused, refetch } = useQuery({
    queryKey: FESTIVALS_LIST_QUERY_KEY,
    queryFn: fetchPublicFestivalsList,
    // Matches the ISR edge window (s-maxage=3600) -- the /festivals loader
    // dehydrates this key; see useEventPageQuery for the full rationale. The
    // going reads below stay short-lived (they're personalised and never
    // dehydrated).
    staleTime: 1000 * 60 * 60,
    // The RPC returns every public festival, past included; the shared rule (as the
    // home rail) keeps upcoming only. select re-runs on render, so London midnight rolls over.
    select: selectUpcoming,
  });

  const failed = festivals.length === 0 && (isError || isPaused);

  const festivalIds = useMemo(() => festivals.map((festival) => festival.id), [festivals]);

  // Each festival's ONE night (its P5 occurrence id), only while the going switch
  // is on: off = no request at all. One small read per card; the going read
  // itself is ONE batched request for every card (FestivalGoing's batchIds).
  const nightQueries = useQueries({
    queries: festivalIds.map((id) => ({
      queryKey: festivalNightQueryKey(id),
      queryFn: () => fetchFestivalNight(id),
      enabled: GOING_CHECKIN_ENABLED,
      staleTime: 1000 * 60 * 5,
    })),
  });
  const nightsReady = GOING_CHECKIN_ENABLED && nightQueries.every((q) => !q.isPending);
  // Keyed on the ids, not the query objects (useQueries returns a fresh array every render).
  const nightIdsKey = nightQueries.map((q) => q.data?.occurrenceId).filter(Boolean).join(',');
  const nightIds = useMemo(() => (nightIdsKey ? nightIdsKey.split(',') : []), [nightIdsKey]);
  const floatingIcons = [Plane, Music, Heart, Star, Home, Users];

  return (
    <GlobalLayout
      showSubheader={false}
      showGradientBg={false}
      hero={{
        emoji: '🎪',
        titleWhite: 'Festival',
        // Hidden search words inside the H1 (as on the home page). The cast: PageHero types this as a string.
        titleOrange: (
          <>
            Hub<span className="sr-only"> &mdash; bachata festivals</span>
          </>
        ) as unknown as string,
        subtitle: '',
        floatingIcons: floatingIcons,
        largeTitle: true,
      }}
    >
      {/* Floating confetti emojis removed (owner click 2026-12-02): they overlapped cards and text. */}

      {/* Carnival Gradient Background — preserved as custom page background */}
      <div className="fixed inset-0 bg-gradient-to-br from-pink-500/10 via-purple-500/5 to-orange-500/10 pointer-events-none z-0" />

      <section className="mx-auto max-w-3xl px-4 pt-3 pb-1 relative z-10">
        <p className="text-sm sm:text-base leading-relaxed text-muted-foreground text-center">
          Upcoming bachata festivals and congresses - weekend intensives,
          international line-ups, and travel-worthy events across the UK and Europe.
          Looking for weekly socials instead? See the{' '}
          <Link to="/parties" className="text-primary underline">parties listing</Link>.
        </p>
      </section>

      {/* Stats */}
      {festivalCountLabel(festivals.length) && (
        <div className="flex items-center justify-center gap-2 mt-2 mb-6 relative z-10">
          <span className="text-xs text-muted-foreground">
            {festivalCountLabel(festivals.length)}
          </span>
        </div>
      )}

      {/* Festival Cards Grid */}
      <section id="festivals" className="px-4 mb-24 relative z-10">
        {isLoading ? (
          <p role="status" className="py-8 text-center text-[14px] text-muted-foreground">Loading festivals&hellip;</p>
        ) : failed ? (
          <LoadFailedBox onRetry={() => void refetch()} />
        ) : flags.festivalCardGrid ? (
          <div
            data-testid="festival-grid"
            className="grid grid-cols-3 gap-x-[18px] gap-y-5 p-5 items-stretch md:grid-cols-[repeat(auto-fill,150px)] md:justify-start md:gap-x-[22px] md:gap-y-[26px] md:p-[26px]"
          >
            {festivals.map((festival, index) => {
              const nightQuery = nightQueries[index];
              return (
                <div key={festival.id} ref={trackImpression(festival.id)} className="min-w-0">
                  <FestivalGridCard
                    name={festival.name}
                    city={festival.city}
                    posterUrl={festival.poster_url}
                    dateRaw={festival.date || festival.start_time}
                    now={now}
                    href={`/event/${festival.id}`}
                    cancelled={festival.cancelled}
                  >
                    {GOING_CHECKIN_ENABLED && !festival.cancelled && (
                      <FestivalGoing
                        compact
                        festivalId={festival.id}
                        night={nightQuery?.data}
                        nightFailed={Boolean(nightQuery?.isError)}
                        onRetryNight={() => void nightQuery?.refetch()}
                        batchIds={nightIds}
                        ready={nightsReady}
                        now={now}
                        onSignIn={(going) => askSignIn(festival, nightQuery?.data, going)}
                        signingIn={signIn !== null}
                      />
                    )}
                  </FestivalGridCard>
                </div>
              );
            })}
          </div>
        ) : (
        <StaggerContainer staggerDelay={0.15} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {festivals.map((festival, index) => {
            const nightQuery = nightQueries[index];
            const startDateRaw = festival.date || festival.start_time;
            // A date key is a London calendar day: it starts at London midnight, not UTC midnight.
            const startDate = festival.date ? londonDayRangeUtc(festival.date).start : startDateRaw ? new Date(startDateRaw) : null;
            const dateLabel = startDate
              ? startDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Europe/London' })
              : 'Date TBA';
            const locationLabel = festival.city || 'Location TBA';

            return (
              <StaggerItem key={festival.id} className="h-full">
                <motion.div
                  className="h-full"
                  ref={trackImpression(festival.id)}
                  whileHover={{ scale: 1.02, y: -4 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Card
                    className="p-6 bg-gradient-to-br from-card via-card to-primary/5 border-primary/20 hover:border-primary/40 transition-all cursor-pointer overflow-hidden relative h-full flex flex-col"
                    onClick={() => navigate(`/event/${festival.id}`)}
                  >
                    {/* Carnival stripe decoration */}
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-pink-500 via-purple-500 to-orange-500" />

                    {/* Festival Header */}
                    <div className="flex items-start justify-between mb-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">★</span>
                          <h3 className="font-bold text-foreground text-lg">{festival.name}</h3>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">{dateLabel} · {locationLabel}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1.5 shrink-0 ml-3">
                        {now && (
                          <motion.div
                            animate={{ scale: [1, 1.1, 1] }}
                            transition={{ repeat: Infinity, duration: 2 }}
                            className="text-xs font-medium text-primary bg-primary/10 px-2 py-1 rounded-full"
                          >
                            {startDate ? getCountdown(startDate, now) : 'TBA'}
                          </motion.div>
                        )}
                        {flags.festivalCardFlyer && (
                          <FestivalFlyer name={festival.name} posterUrl={festival.poster_url} />
                        )}
                      </div>
                    </div>

                    {/* Dance Styles */}
                    <div className="flex flex-wrap gap-1 mb-3">
                      <span className="text-[10px] bg-accent/50 text-accent-foreground px-2 py-0.5 rounded-full">
                        Festival
                      </span>
                    </div>

                    {/* Who's going to this festival's night (Going P2): behind the switch. */}
                    {GOING_CHECKIN_ENABLED && (
                      <FestivalGoing
                        festivalId={festival.id}
                        night={nightQuery?.data}
                        nightFailed={Boolean(nightQuery?.isError)}
                        onRetryNight={() => void nightQuery?.refetch()}
                        batchIds={nightIds}
                        ready={nightsReady}
                        now={now}
                        onSignIn={(going) => askSignIn(festival, nightQuery?.data, going)}
                        signingIn={signIn !== null}
                      />
                    )}
                    {/* Crew Finder Stats: the counts were never stored, so the pills showed no
                        numbers. Removed behind flags.festivalCrewPillsRemoved (default on). */}
                    {!flags.festivalCrewPillsRemoved && (
                      <div className="flex items-center gap-2 mb-3" data-testid="festival-crew-pills">
                        <div className="flex items-center gap-1 bg-muted/50 px-2 py-1 rounded-full">
                          <Home className="w-3 h-3 text-blue-400" />
                          <span className="text-[10px]" />
                        </div>
                        <div className="flex items-center gap-1 bg-muted/50 px-2 py-1 rounded-full">
                          <Car className="w-3 h-3 text-yellow-400" />
                          <span className="text-[10px]" />
                        </div>
                        <div className="flex items-center gap-1 bg-muted/50 px-2 py-1 rounded-full">
                          <Heart className="w-3 h-3 text-pink-400" />
                          <span className="text-[10px]" />
                        </div>
                      </div>
                    )}

                    {/* View Details Arrow */}
                    <div className="flex items-center justify-center mt-auto pt-3 text-primary">
                      <span className="text-[10px]">View details & find crew</span>
                      <ChevronRight className="w-3 h-3 ml-1" />
                    </div>
                  </Card>
                </motion.div>
              </StaggerItem>
            );
          })}
        </StaggerContainer>
        )}
      </section>

      {/* Bottom CTA */}
      <ScrollReveal animation="scale" duration={0.8}>
        <section className="px-4 mt-24 mb-16 relative z-10">
          <Card className="p-6 bg-gradient-to-r from-pink-500/20 via-purple-500/20 to-orange-500/20 border-primary/20 flex flex-col items-center text-center">
            <motion.div
              animate={{ scale: [1, 1.05, 1] }}
              transition={{ repeat: Infinity, duration: 2 }}
            >
              <span className="text-2xl">&#127914;</span>
            </motion.div>
            <h3 className="text-xl font-bold text-foreground mt-2">More festivals coming soon!</h3>
            <p className="text-xs text-muted-foreground mt-1">We're adding new festivals every week</p>
          </Card>
        </section>
      </ScrollReveal>

      <AuthPromptModal
        open={showAuthModal}
        onOpenChange={setShowAuthModal}
        title={GOING_COPY.signInTitle}
        description={GOING_COPY.signInBody}
        returnTo="/festivals"
      />
      {signIn && (
        <Suspense fallback={null}>
          <FestivalSignIn tap={signIn} onDone={() => setSignIn(null)} />
        </Suspense>
      )}
    </GlobalLayout>
  );
};

const FestivalHub = ({ serverTodayKey }: { serverTodayKey?: string }) => (
  <PageErrorBoundary>
    <FestivalHubInner serverTodayKey={serverTodayKey} />
  </PageErrorBoundary>
);

export default FestivalHub;
