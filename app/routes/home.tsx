import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import {
  HOME_ROOT_CITY_SLUG,
  homeOnRootEnabled,
  homeOnRootOnClient,
  homeServedOnRoot,
  london301Enabled,
} from "@/lib/homeOnRoot";
import { parseEventHost } from "../lib/eventSubdomain";
import { createServerQueryClient } from "@/App";
import { getCalendarEvents, getMapEvents, type CalendarEventRow } from "@/integrations/supabase/eventRpcs";
import { soonestLiveStatusChangeMs, type MapEvent } from "@/modules/home-map/mapTypes";
import { eventHref } from "@/lib/seo/eventHref";
import { isFestivalByFormat } from "@/lib/eventFormat";
import {
  LONDON_TZ,
  addDaysToKey,
  londonDateKey,
  londonDayRangeUtc,
  secondsUntilKeyRollsOver,
} from "@/lib/londonDate";
import { buildSeoForRoute } from "@/lib/seo";
import Index, { NearbyPage } from "@/pages/Index";
import { stampHome } from "../cacheTags";
import { cacheHeaders, taggedData, throwDetailNotFound } from "../detailLoader";
import { cityNearby, isRealCitySlug, type CityNearby } from "@/lib/cityValidity";
import { InitialVisiblePageTransition } from "../InitialVisiblePageTransition";
import { data, redirectDocument } from "react-router";
import { isSsrLoaderTimeoutError, withSsrLoaderTimeout } from "../lib/ssrLoaderTimeout";
import { seoInputToMeta } from "../seoMeta";
import type { Route } from "./+types/home";

// Slug → display name, mirroring Index.tsx's cityDisplayName: drop a trailing
// 2-letter country code ('london-gb' → 'London') and title-case the rest.
function cityDisplayFromSlug(slug: string): string | undefined {
  if (!slug) return undefined;
  const parts = slug.split("-");
  if (parts.length > 1 && parts[parts.length - 1].length === 2) parts.pop();
  return parts.map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(" ") || undefined;
}

// The two query keys this page's data is filed under, both derived from the
// pinned London day. ONE derivation, because three call sites have to agree on
// it -- the fetch, the read-back for the sr-only nav, and the eviction of a
// superseded day below. A key the dehydrated entry is not filed under hydrates
// against a miss and refetches over server HTML that already had events.
function homeQueryKeys(citySlug: string, todayKey: string) {
  const { start: weekStart, end: weekEnd } = londonDayRangeUtc(todayKey, 7);
  const rangeEnd90 = addDaysToKey(todayKey, 90);
  return {
    weekStart,
    weekEnd,
    rangeEnd90,
    calendar: ["calendar-events", weekStart.toISOString(), weekEnd.toISOString(), citySlug],
    map: ["map-events", citySlug, todayKey, rangeEnd90],
  };
}

// Both of the loader's queries for ONE pinned London day. Extracted so the
// midnight-straddle retry below can re-run the identical fetch under a new key
// rather than restate it -- a second copy would be the thing that drifts.
async function fetchHomeDay(
  qc: ReturnType<typeof createServerQueryClient>,
  citySlug: string,
  todayKey: string,
) {
  const keys = homeQueryKeys(citySlug, todayKey);
  // Deadline is the OUTER withSsrLoaderTimeout wrap on the exported loader below
  // -- #425 review: this used to be its own raceSsrLoaderTimeout with an 8s
  // budget, and the midnight-straddle retry called this fn a second time under a
  // second independent 8s budget, for an undocumented ~16s worst case. Both
  // calls now share ONE outer deadline.
  await Promise.all([
    // This week's events -> the JSON-LD ItemList (useCalendarEvents key). Use
    // fetchQuery (NOT prefetchQuery) for this SEO-critical query so a transient
    // RPC error THROWS out of loaderImpl instead of edge-caching an empty
    // ItemList for an hour. The exported `loader` below turns a transient DB
    // failure into a short-lived, untagged degraded shell; anything else 500s.
    qc.fetchQuery({
      queryKey: keys.calendar,
      queryFn: () =>
        getCalendarEvents({
          range_start: keys.weekStart.toISOString(),
          range_end: keys.weekEnd.toISOString(),
          city_slug_param: citySlug,
        }),
      staleTime: 1000 * 60 * 5,
    }),
    // 90-day map window (useMapEvents key). This is now the ABOVE-THE-FOLD feed's
    // data, not just the map's: HomeMapShell renders the event list from it on the
    // server. fetchQuery, so a failure throws (see `loader` below for what the
    // response becomes) rather than edge-caching an empty homepage for an hour
    // under the home-feed tag -- it used to be prefetchQuery,
    // which was right when the only consumer was the client-only map.
    qc.fetchQuery({
      queryKey: keys.map,
      queryFn: () =>
        getMapEvents({ city_slug_param: citySlug, range_start: todayKey, range_end: keys.rangeEnd90 }),
      staleTime: 1000 * 60 * 5,
    }),
  ]);
  return keys;
}

// A real town with nothing on in 90 days shows what is closest instead of an empty feed (cities S3).
// null = its normal home, also when the lookup fails: the page then behaves as before.
// So does one that hangs: the feed is already here and must not be lost to the loader's own deadline.
const NEARBY_TIMEOUT_MS = 2_500;
async function nearbyIfEmpty(citySlug: string): Promise<CityNearby | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), NEARBY_TIMEOUT_MS); });
    const found = await Promise.race([cityNearby({ slug: citySlug }), late]);
    return found && found.has_events_90d === false ? found : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// LONDON_301 (city-home 2, src/lib/homeOnRoot.ts): with BOTH switches on, the bare
// /city/london-gb on www / apex / *.vercel.app is a permanent move to "/" (query
// kept: utm_*, occurrenceId). Exactly that path only (case and one trailing slash
// forgiven): /city/london-gb/parties etc. and other cities are untouched. "/"
// reaches this loader too (routes/index.tsx), but its path is "/", so never here.
// A client .data fetch sees the same path: React Router strips ".data" and
// "_routes" from request.url before loaders run. redirectDocument (301, no cache tag; a client .data request reloads the document so a stale tab cannot loop) --
// same as the event/festival 301s.
function london301(request: Request | undefined): void {
  if (!request || !london301Enabled() || !homeOnRootEnabled()) return;
  const url = new URL(request.url);
  const path = url.pathname.toLowerCase().replace(/\/$/, "");
  if (path !== `/city/${HOME_ROOT_CITY_SLUG}`) return;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host;
  if (parseEventHost(host).kind !== "none") return;
  throw redirectDocument(`/${url.search}`, 301);
}

// Framework route for /city/:slug (the homepage) -- on-demand SSR + tagged ISR
// (moved off build-time prerender, which froze the dehydrated feed at deploy time
// with no revalidation, so a swapped cover / cancelled event stayed stale in the
// SSR HTML until the next deploy). The loader mirrors Index.tsx's two data hooks
// BYTE-FOR-BYTE (same query keys + London date-range derivation) and dehydrates
// them, so the document ships the JSON-LD ItemList (crawlable SEO) AND the
// above-the-fold feed as real server-rendered HTML, and the client hydrates from
// cache without a refetch. Edge-cached on s-maxage and purged on any
// event/festival write via the `home-feed` cache tag (see api.revalidate tagsFor
// + the Supabase revalidation webhook). ISR also unfreezes the
// build-time-frozen London `todayKey` below. The Leaflet map itself is client-only.
// See app/lib/ssrLoaderTimeout.ts -- #425: a stalled Supabase call anywhere in
// this loader (including the midnight-straddle retry's second fetchHomeDay
// call) previously hung the whole /city/:slug response indefinitely instead of
// failing. ONE deadline covers both; the exported `loader` below decides what a
// deadline or DB failure renders as.
const loaderWithDeadline = withSsrLoaderTimeout("home-loader", async function loaderImpl({
  params,
  request,
}: Route.LoaderArgs) {
  london301(request);
  const citySlug = (params.slug ?? "").toLowerCase();
  const qc = createServerQueryClient();

  // The instant this document was rendered at. It ships to the client and pins
  // the first render's time-derived output (the London "today" grouping, the
  // "On now" badges, the "Added 2h ago" stamps) to the server's clock -- see
  // Index.tsx / modules/home-map/homeClock. This response is edge-cached, so
  // "now" on the client is emphatically NOT "now" on the server, and the feed is
  // server-rendered markup that has to hydrate byte-identically. How long the
  // edge may keep serving THIS instant is bounded at the bottom of the loader --
  // it used to be a flat hour fresh plus a day stale, which is 25 hours of
  // servability for one clock read.
  //
  // `let`, because the straddle retry below re-pins it. The INVARIANT it and
  // todayKey are held to on every path out of this loader is that they name the
  // same London day: they are always read from one Date.now(), never two.
  let nowMs = Date.now();
  // Same London-clock derivation Index uses (useLondonToday -> londonDateKey).
  //
  // DERIVED BEFORE THE FETCH, WHICH IS WHY THE STRADDLE IS HANDLED BELOW rather
  // than by moving this line down. /festival/:id fixed the same defect by
  // deriving its key last; that option does not exist here, because this key is
  // an INPUT to both queries and seeds the keys they dehydrate under. Moving it
  // below the await ships a key the cache entries are not filed under.
  let todayKey = londonDateKey(new Date(nowMs));

  // A made-up slug used to render "Bachata in <Made Up>" at 200 with canonical
  // "/" (soft 404). The DB's is_valid_city_slug is the one answer (see
  // @/lib/cityValidity); it runs alongside the feed fetch so a real city pays no
  // extra round trip. A FAILED lookup throws into the same handling as a failed
  // feed (`loader` below): degrade or 500, never a 404 guess about a real city.
  const [isCity, firstKeys] = await Promise.all([
    isRealCitySlug(citySlug),
    fetchHomeDay(qc, citySlug, todayKey),
  ]);
  if (!isCity) throwDetailNotFound("City");
  let keys = firstKeys;

  // THE MIDNIGHT STRADDLE. A fetch spanning London midnight leaves the pin stale
  // before the document is even emitted, and the bound alone cannot save it --
  // declining to CACHE a false claim does not unsay it to the requester, which
  // may be the single crawl Googlebot makes. Same treatment as
  // loadSeoLandingDay: re-derive and re-fetch, bounded at one retry, with
  // secondsUntilKeyRollsOver -- keyed on the PIN, not on `now` -- as the
  // backstop should the second fetch straddle too (it reads 0, and that document
  // is served but never cached).
  //
  // ONE clock read feeds BOTH re-pins. Re-deriving the key while leaving `nowMs`
  // on the previous day does not merely leave the pin stale, it makes the PAIR
  // false: londonMinutesOfDay(nowMs) reads 1439 while todayKey names the day
  // after, so todayLiveStatus opens its today gate on the new day's rows and
  // then measures them against 23:59 -- and any row whose window contains that
  // minute server-renders "On now" for an event up to 20 hours away. The badge
  // bound below would then be sized off that false status and cache it. The
  // invariant is cheap to state and cheap to hold: nowMs and todayKey are two
  // readings of the same instant.
  const emissionMs = Date.now();
  const keyAtEmission = londonDateKey(new Date(emissionMs));
  if (keyAtEmission !== todayKey) {
    const supersededKeys = keys;
    todayKey = keyAtEmission;
    nowMs = emissionMs;
    keys = await fetchHomeDay(qc, citySlug, todayKey);
    // Evict yesterday's entries before dehydrate() sees them. The client only
    // reads the key shipped below, so leaving them would not be WRONG -- but
    // dehydrate serialises every entry in the cache, and one of these is a
    // 90-day London window. Shipping that array twice would double the
    // dehydrated payload of the site's busiest document to buy a cache entry
    // nothing reads.
    qc.removeQueries({ queryKey: supersededKeys.calendar });
    qc.removeQueries({ queryKey: supersededKeys.map });
  }
  // Crawlable event links for the sr-only <nav> below (SEO plan 1.1, restored
  // after the RR7 migration dropped it -- the server HTML had 0 /event/ links).
  // Read back the two prefetches, dedupe by event_id, skip cancelled, and link
  // the canonical slug URL WITHOUT ?occurrenceId so link equity lands on the
  // page Google indexes.
  //
  // Read back through `keys`, NOT a second hand-built literal. These used to be
  // restated here, which was survivable while one derivation fed one fetch; it
  // is not now that a midnight straddle can re-file both entries under a new
  // day. A literal built from the ORIGINAL key would read back undefined after
  // the retry, emptying the crawlable nav and -- since mapRows also feeds the
  // badge bound below -- silently restoring the day-only bound this change
  // exists to replace. Two failures, no throw, on the one path no request
  // normally takes.
  const calendarRows =
    (qc.getQueryData(keys.calendar) as CalendarEventRow[] | undefined) ?? [];
  const mapRows = (qc.getQueryData(keys.map) as MapEvent[] | undefined) ?? [];
  const seen = new Set<string>();
  const seoEventLinks: Array<{ href: string; name: string }> = [];
  for (const e of [...calendarRows, ...mapRows]) {
    if (!e?.event_id || !e.name || seen.has(e.event_id)) continue;
    if (e.is_cancelled === true) continue;
    seen.add(e.event_id);
    seoEventLinks.push({ href: eventHref(e), name: e.name });
  }

  // Asked only when the feed holds no night to go to, so a city with events pays nothing and is unchanged.
  // Festivals do not count: the feed carries other cities' ones, and has_events_90d leaves them out too.
  const nearby =
    citySlug !== HOME_ROOT_CITY_SLUG && mapRows.every((e) => e.is_cancelled === true || isFestivalByFormat(e))
      ? await nearbyIfEmpty(citySlug)
      : null;

  // stampHome = `home-feed,city-<slug>` (see ../cacheTags): `home-feed` is purged
  // on any event/festival write, `city-<slug>` is reserved for future per-city
  // precision. taggedData passes the unwrapped payload to the component + meta();
  // seoEventLinks rides along for the sr-only <nav>.
  // HOW LONG THIS DOCUMENT STAYS TRUE -- the lesser of TWO independent expiries,
  // because this route pins two clock reads with different shelf lives.
  //
  // `todayKey` expires at London midnight. It drives the feed's day grouping,
  // the "N on tonight" counts and both query windows above.
  //
  // `nowMs` expires far sooner: the feed server-renders an "On now" / "Soon"
  // badge from it (cards.tsx LiveBadge -> todayLiveStatus), and that claim goes
  // false the moment an event starts or ends -- 23:30 is the same calendar day
  // as the 22:55 the document was rendered at, so the day bound does not reach
  // it. Bounding on the day alone would fix the grouping and leave a finished
  // social reading "On now" to Googlebot, which is worse than not bounding at
  // all: the page would then LOOK fixed.
  //
  // WHAT IS DELIBERATELY NOT BOUNDED, and this is where the TTL is won or lost.
  // The badge's null -> "Soon" edge is excluded (see soonestLiveStatusChangeMs):
  // it is a third mark on every row, 90 minutes ahead of every start, and it
  // buys precision on the one transition where a stale document does not make a
  // false claim. A document not yet saying "Soon" omits an advance warning; one
  // saying "Soon" mid-event, or "On now" after closing, asserts something untrue
  // about right now, and those two are bounded.
  //
  // The number that drove the exclusion, stated with its scope because it is NOT
  // a measurement of what shipped: walking a plausible 15-event London Friday
  // minute by minute, the THREE-mark variant gave a mean bound of ~17 minutes, a
  // floor of 60 seconds, and 28% of evening minutes under 10 -- against a flat
  // 3600 before. Dropping the soon mark removes a third of the marks and the
  // earliest of them; the resulting distribution has not been measured. If this
  // route's origin load matters later, measure the two-mark variant rather than
  // quoting the figure above, which describes the variant that was rejected.
  //
  // The freshness stamps ("Added 2h ago",
  // relativeShort) move every minute, so bounding on them would collapse the TTL
  // to ~60s whenever a recently-added event is in the feed -- on the site's
  // busiest route, to buy precision on a decorative cell that never makes a
  // false claim about an event's STATE and self-corrects a tick after hydration.
  // They ride inside whichever bound wins below. That is a chosen trade, not an
  // oversight; the same reasoning is why the coarse useHomeNowStatic readers
  // (isRecentlyChanged's 14 days, isFreshNew's 30) need nothing here at all.
  //
  // MEASURED AT EMISSION, against Date.now() rather than `nowMs`. The gap
  // between them is the fetch above, and it runs one way: sizing the bound from
  // the pin would over-grant by however long the RPCs took. A badge edge that
  // fell INSIDE that gap yields a non-positive number, which edgeCacheControl
  // floors to no caching at all -- the honest answer, since the document is
  // already stale on emission.
  //
  // WHO THIS BOUND ACTUALLY PROTECTS, measured 2026-08-19 while cutting Vercel
  // Fluid Active CPU. The badge is a client-subscribing leaf --
  // home-map/homeClock.tsx's useHomeNow() ticks every 60 seconds -- so a real
  // browser self-corrects a "On now" / "Soon" claim within a minute of
  // hydration NO MATTER how stale the served document was. The only reader this
  // bound can protect is one that does not execute JS: a crawler reading raw
  // HTML. So the whole cost of a tight bound falls on the site's busiest route,
  // to buy precision for non-JS bots alone.
  //
  // Hence a FLOOR, not a blanket widen: a badge edge inside the fetch-to-render
  // gap legitimately yields <= 0, which must keep flowing through as "already
  // stale, don't cache" (see the emission-lag note above) -- flooring THAT would
  // silently reintroduce the false-claim risk this bound exists to prevent. The
  // floor only raises an otherwise-tiny-but-honest positive bound, capping the
  // worst-case evening collapse toward 60s at five minutes instead. Bots that
  // could see the residual staleness are separately suppressed by the Vercel
  // WAF challenge rule added the same day.
  const MIN_BADGE_BOUND_SECONDS = 300;
  const nextBadgeChangeMs = soonestLiveStatusChangeMs(mapRows, todayKey, nowMs);
  const badgeBoundSeconds =
    nextBadgeChangeMs === null
      ? Number.POSITIVE_INFINITY
      : (nextBadgeChangeMs - Date.now()) / 1000;
  const boundSeconds = Math.min(
    secondsUntilKeyRollsOver(todayKey, LONDON_TZ),
    badgeBoundSeconds > 0
      ? Math.max(MIN_BADGE_BOUND_SECONDS, badgeBoundSeconds)
      : badgeBoundSeconds,
  );

  return taggedData(
    {
      dehydratedState: dehydrate(qc),
      citySlug,
      // isRealCitySlug said yes above. Root hands it to CityProvider so the browser does not ask
      // again; the degraded document below never carries it (nothing was proven there).
      checkedCitySlug: citySlug,
      cityDisplay: nearby?.city?.name ?? cityDisplayFromSlug(citySlug),
      seoEventLinks,
      todayKey,
      nowMs,
      ...(nearby ? { nearby } : {}),
    },
    stampHome(citySlug),
    // Unclamped on purpose: edgeCacheControl is the single owner of the clamping
    // rule (see its note in app/detailLoader.ts), and a second copy here would
    // let the header and the directive drift apart.
    { edgeTtlBoundSeconds: boundSeconds },
  );
});

// Loader -> headers() marker for the degraded document below. Consumed by
// headers() and never re-emitted, so it does not reach the client.
const DEGRADED_HEADER = "X-Home-Degraded";

// DEGRADE, DON'T 500 (2026-10-06 DB incident). get_map_events_v1 /
// get_calendar_events_v2 hit Postgres statement timeout 57014 while the DB was
// starved, the fetchQuery gate above threw, and the homepage plus every
// /city/:slug answered 500. The gate's PURPOSE -- never edge-cache an empty
// feed under the home-feed tag -- is kept, by a cheaper route than a 500: on a
// TRANSIENT DB failure ship the page shell with an EMPTY dehydrated cache,
// untagged, browser `no-store` and a 30s edge window (headers() below). The
// client's useMapEvents/useCalendarEvents miss the cache and fetch on mount,
// and HomeMapShell's RetryNotice covers a client-side failure too. The 30s
// window is deliberate: each degraded render costs the starved DB two more RPCs
// (Postgres keeps running them past our deadline), so collapsing concurrent
// misses at the edge matters more than a few extra seconds of empty shell.
//
// DELIBERATELY NARROW. Only a starvation-shaped failure degrades; a code bug, a
// renamed RPC (PGRST202), a thrown Response/data() still 500s, so the
// post-merge prod alarm and synthetic monitor keep seeing deterministic
// breakage instead of a green 200 over an empty feed.
//   - the SSR deadline (SsrLoaderTimeoutError)
//   - SQLSTATE 57xxx (57014 statement timeout), 53xxx (insufficient
//     resources), 08xxx (connection exception)
//   - PostgREST PGRST000-003 (cannot connect / pool acquisition timed out)
const TRANSIENT_DB_CODE = /^(57|53|08)[0-9A-Z]{3}$|^PGRST00[0-3]$/;
function isTransientDbFailure(error: unknown): boolean {
  if (isSsrLoaderTimeoutError(error)) return true;
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && TRANSIENT_DB_CODE.test(code);
}

export async function loader(args: Route.LoaderArgs) {
  try {
    return await loaderWithDeadline(args);
  } catch (error) {
    if (args.request?.signal?.aborted || !isTransientDbFailure(error)) throw error;
    const err = error as { name?: unknown; message?: unknown; code?: unknown; stack?: unknown };
    console.error(
      JSON.stringify({
        tag: "ssr-degraded",
        route: "home",
        kind: isSsrLoaderTimeoutError(error) ? "ssr_loader_timeout" : "db_transient",
        url: args.request?.url,
        name: typeof err?.name === "string" ? err.name : undefined,
        code: typeof err?.code === "string" ? err.code : undefined,
        message: typeof err?.message === "string" ? err.message : String(error),
        stack: typeof err?.stack === "string" ? err.stack : undefined,
      }),
    );
    const citySlug = (args.params.slug ?? "").toLowerCase();
    // Same single-clock-read invariant as the healthy path: both pins name one day.
    const nowMs = Date.now();
    return data(
      {
        dehydratedState: dehydrate(createServerQueryClient()),
        citySlug,
        cityDisplay: cityDisplayFromSlug(citySlug),
        seoEventLinks: [] as Array<{ href: string; name: string }>,
        todayKey: londonDateKey(new Date(nowMs)),
        nowMs,
      },
      { headers: { [DEGRADED_HEADER]: "1" } },
    );
  }
}

const nearbyOf = (d: unknown) => (d as { nearby?: CityNearby } | null | undefined)?.nearby;

export const meta: Route.MetaFunction = ({ data, params, matches }) => {
  // The root loader's answer, when the root match exists: right on both server
  // and client, even on a client navigation before Root has recorded the flag.
  const rootMatch = (matches as Array<{ id?: string; data?: unknown }> | undefined)?.find((m) => m?.id === "root");
  const rootSays = rootMatch ? (rootMatch.data as { homeOnRoot?: boolean } | undefined)?.homeOnRoot === true : undefined;
  return seoInputToMeta(
    buildSeoForRoute("home", {
      cityDisplay: data?.cityDisplay,
      // Slug from loader data first: "/" (HOME_ON_ROOT, routes/index.tsx) has no
      // :slug param. /city/:slug output is unchanged (data.citySlug === slug).
      entitySlug: data?.citySlug ?? (params.slug ? params.slug.toLowerCase() : undefined),
      // meta runs on the server (env) and on the client (root loader's answer).
      homeOnRoot: rootSays ?? (typeof document === "undefined" ? homeServedOnRoot() : homeOnRootOnClient()),
      ...(nearbyOf(data) ? { noindex: true } : {}),
    }),
  );
};

// Edge-cache the SSR response (s-maxage/SWR) + forward the loader's Vercel-Cache-Tag
// so a content edit can purge it on demand. Mirrors the detail routes (event.tsx).
// A degraded document (see loader): browser never stores it, edge holds it 30s
// with no stale window and no tag, so it can never outlive the incident.
export function headers({ loaderHeaders }: Route.HeadersArgs) {
  if (loaderHeaders.get(DEGRADED_HEADER)) {
    return { "Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "public, s-maxage=30" };
  }
  return cacheHeaders(loaderHeaders);
}

export default function HomeRoute({ loaderData, params }: Route.ComponentProps) {
  const nearby = nearbyOf(loaderData);
  if (nearby) {
    return (
      <InitialVisiblePageTransition key={loaderData.citySlug ?? params.slug}>
        <NearbyPage data={nearby} />
      </InitialVisiblePageTransition>
    );
  }
  return (
    <HydrationBoundary state={loaderData.dehydratedState}>
      {/* key by slug so /city/a → /city/b fully remounts (matches today's
          location.pathname-keyed <Routes>). */}
      <InitialVisiblePageTransition key={loaderData.citySlug ?? params.slug}>
        <Index todayKey={loaderData.todayKey} serverNowMs={loaderData.nowMs} />
        {/* Loader-data-driven so server and client render byte-identically
            (zero hydration-mismatch surface). sr-only: invisible, but a real
            <nav> for crawlers (internal-link equity from the highest-authority
            page) and an honest a11y win for screen-reader users on the
            map-only homepage. Plain <a> (not <Link>): these exist for the
            crawler; a full navigation on activation is fine. */}
        <nav aria-label="Upcoming events in this city" className="sr-only">
          <ul>
            {loaderData.seoEventLinks.map((l) => (
              <li key={l.href}>
                <a href={l.href}>{l.name}</a>
              </li>
            ))}
          </ul>
        </nav>
      </InitialVisiblePageTransition>
    </HydrationBoundary>
  );
}
export { sameUrlNoRevalidate as shouldRevalidate } from "../lib/sameUrlRevalidate";
