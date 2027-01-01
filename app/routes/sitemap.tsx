import { cityNearby } from "@/lib/cityValidity";
import { isThinDancerProfile } from "@/lib/seo/thinDancerProfile";
import { allRows } from "@/lib/allRows";
import { withPublicNames } from "@/lib/publicDancerNames";
import { supabase } from "@/integrations/supabase/client";
import { flags } from "@/lib/featureFlags";
import { HOME_ROOT_CITY_SLUG, homeOnRootEnabled } from "@/lib/homeOnRoot";
import { personCardPhoto } from "@/lib/seo/personCard";
import { edgeCacheControl } from "../detailLoader";
import { resolvePublicName, type PublicNameSource } from "@/lib/publicName";
import { NOT_DEACTIVATED } from "@/lib/notDeactivatedFilter";
import { NOT_PUBLIC_LIFECYCLE } from "@/modules/profile/organiserPublicProfile";
import { fetchOrganiserDirectoryHiddenIds, withoutHiddenOrganisers } from "@/lib/organiserDirectoryHiddenIds";
import { fetchDancerDirectoryHiddenIds, withoutHiddenDancers } from "@/lib/dancerDirectoryHiddenIds";
import { withSsrLoaderTimeout } from "../lib/ssrLoaderTimeout";
import { eventSubdomainOrigin, isSubdomainLabel } from "../lib/eventSubdomain";
import { organiserSubdomainLinksEnabled, organiserSubdomainOrigin } from "../lib/organiserSubdomain";
import {
  teacherListSitemapPaths,
  teachersSitemapPaths,
  type CityRow,
  type TeacherListRow,
} from "@/modules/teachers-directory/teachersCity";
import { OTHER_CITIES_ARGS, OTHER_CITIES_RPC } from "@/modules/teachers-directory/otherCities";

// Live /sitemap.xml resource route (loader-only, no component) - replaces the
// dead build-time scripts/generate-sitemap.mjs, which `react-router build`
// never ran (only the unused build:no-prerender script did), so the committed
// public/sitemap.xml went stale the day the RR7 migration landed. Serving it
// from a loader keeps it fresh on every edge-cache expiry (1h TTL below vs the
// 24h cron-coupled redeploy), and a Supabase blip now 500s (Google keeps its
// previous copy and retries) instead of shipping a silently empty sitemap the
// way the old generator's swallow-to-[] fetchers did.
//
// Pattern: app/routes/api.ics.calendar.tsx (Response + explicit headers).

const BASE_URL = "https://www.bachatacalendar.co.uk";

// Generated DB types lag the live schema (events.slug etc. - same pre-existing
// cast issue as app/routes/event.tsx's entity-resolve), so the fetchers below
// go through an untyped handle and shape their own rows.
//
// The query-builder methods (and, since fetchEvents, the top-level db.rpc call)
// used below are MIRRORED in the mock in tests/sitemapEdgeTtl.test.ts. Adding a
// new one here without adding it there makes that spec throw; it will name the
// method for you.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

type StaticRoute = { path: string; changefreq: string; priority: string };

const STATIC_ROUTES: StaticRoute[] = [
  { path: "/city/london-gb",                   changefreq: "daily",   priority: "1.0" },
  { path: "/parties",                          changefreq: "daily",   priority: "0.9" },
  { path: "/classes",                          changefreq: "daily",   priority: "0.9" },
  { path: "/tonight",                          changefreq: "daily",   priority: "0.8" },
  { path: "/bachata-this-weekend-london",      changefreq: "daily",   priority: "0.8" },
  { path: "/festivals",                        changefreq: "weekly",  priority: "0.8" },
  { path: "/venues",                           changefreq: "weekly",  priority: "0.7" },
  { path: "/djs",                              changefreq: "weekly",  priority: "0.6" },
  { path: "/dancers",                          changefreq: "weekly",  priority: "0.6" },
  { path: "/videographers",                    changefreq: "weekly",  priority: "0.5" },
  { path: "/vendors",                          changefreq: "weekly",  priority: "0.5" },
  { path: "/learn-bachata-london",             changefreq: "monthly", priority: "0.9" },
  { path: "/for-organisers", changefreq: "monthly", priority: "0.6" },
  { path: "/bachata-counter", changefreq: "monthly", priority: "0.7" },
  { path: "/bachata-london-monday",            changefreq: "weekly",  priority: "0.8" },
  { path: "/bachata-london-tuesday",           changefreq: "weekly",  priority: "0.8" },
  { path: "/bachata-london-wednesday",         changefreq: "weekly",  priority: "0.8" },
  { path: "/bachata-london-thursday",          changefreq: "weekly",  priority: "0.8" },
  { path: "/bachata-london-friday",            changefreq: "weekly",  priority: "0.9" },
  { path: "/bachata-london-saturday",          changefreq: "weekly",  priority: "0.9" },
  { path: "/bachata-london-sunday",            changefreq: "weekly",  priority: "0.8" },
];

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

type UrlRow = { loc: string; lastmod?: string | null; changefreq?: string; priority?: string };

function urlEntry({ loc, lastmod, changefreq, priority }: UrlRow): string {
  const parts = [`  <url>\n    <loc>${escapeXml(loc)}</loc>`];
  if (lastmod) parts.push(`    <lastmod>${lastmod}</lastmod>`);
  if (changefreq) parts.push(`    <changefreq>${changefreq}</changefreq>`);
  if (priority) parts.push(`    <priority>${priority}</priority>`);
  parts.push("  </url>");
  return parts.join("\n");
}

function toDate(ts: string | null | undefined): string | null {
  if (!ts) return null;
  return new Date(ts).toISOString().split("T")[0];
}

type ProfileRow = { id: string; slug: string | null; updated_at: string | null };

// Every fetcher THROWS on error - a failed source must 500 the whole sitemap,
// never silently drop a section (Search Console reads a shrunken sitemap as
// "those URLs are gone").

// events: every publicly-resolvable event/festival series, up to 2000 most
// recently updated -- INCLUDING past (ended) ones, since this is a full URL
// listing, not a date-scoped calendar query.
//
// Repointed off the legacy `events` table onto the P5-native
// list_public_event_urls_v1 RPC (bachata-admin-11april repo,
// docs/m2-site-verdicts.json, app/routes/sitemap.tsx, must_repoint).
// event_series_p5 is NOT anon-selectable directly (its select policy is
// admin-only, (SELECT is_admin()), since admin D6 retired FF_DB_SELF_SERVE_RLS),
// so unlike fetchVenues/fetchDancerProfiles/fetchOrganiserProfiles below this
// goes through an RPC rather than `db.from(...)`. The RPC's visibility gate is
// the EXACT predicate resolve_public_event_ref_v1 uses to decide whether
// /event/<slug> resolves at all (live OR ended, bridged-to-legacy or pure-P5) --
// no calendar RPC covers past events, which is why nothing already listed this.
// id = COALESCE(legacy_event_id, series id), matching resolve_public_event_ref_v1
// byte-for-byte -- this also closes the prior divergence where the sitemap
// emitted legacy events.slug while that resolver canonicalises on
// event_series_p5.slug.
async function fetchEvents(): Promise<UrlRow[]> {
  const { data, error } = await db.rpc("list_public_event_urls_v1", { p_limit: 2000 });
  if (error) throw error;
  return ((data ?? []) as ProfileRow[]).map((e) => ({
    // D2a: a slug that can be a subdomain label -> the subdomain URL.
    loc: isSubdomainLabel(e.slug) ? `${eventSubdomainOrigin(e.slug)}/` : `${BASE_URL}/event/${e.slug || e.id}`,
    lastmod: toDate(e.updated_at),
    changefreq: "daily",
    priority: "0.8",
  }));
}

// venues: any non-draft venue (matches public.venue_is_public()).
async function fetchVenues(): Promise<UrlRow[]> {
  const { data, error } = await db
    .from("venues")
    .select("id, slug, created_at")
    .neq("publish_state", "draft")
    .limit(500);
  if (error) throw error;
  return ((data ?? []) as Array<{ id: string; slug: string | null; created_at: string | null }>).map(
    (v) => ({
      loc: `${BASE_URL}/venue-entity/${v.slug || v.id}`,
      lastmod: toDate(v.created_at),
      changefreq: "weekly",
      priority: "0.7",
    }),
  );
}

// dancer_profiles: feeds /dancers/:id, and the slug and lastmod of /teachers/:id.
//
// The name columns are selected so a profile with NO resolvable name can be left
// out. Those pages are not broken -- they render, and they deliberately emit
// noindex (app/routes/dancers.tsx, via resolvePublicName) -- but a sitemap is a
// request to index, so submitting one is a straight contradiction that Google
// reports as "Submitted URL marked noindex". 2 of 138 rows today.
//
// Must match app/routes/dancers.tsx's own visibility gate exactly (added
// alongside this filter) -- same reasoning as the organiser fetch below: a
// mismatch either submits a URL the route 404s, or silently drops one it still
// serves. 0 rows are is_active = false today, so this is a latent mismatch
// being closed, not a live one being repaired.
async function fetchDancerProfiles(): Promise<Array<ProfileRow & PublicNameSource & { avatar_url?: string | null }>> {
  const all: Array<ProfileRow & { first_name: string | null }> = [];
  // Read until an empty page: the API may return fewer rows than asked for.
  for (;;) {
    const { data, error } = await db
      .from("dancer_profiles")
      .select("id, slug, updated_at, first_name, avatar_url")
      .not(...NOT_DEACTIVATED)
      .order("updated_at", { ascending: false })
      .order("id")
      .range(all.length, all.length + 499);
    if (error) throw error;
    if (!data?.length) break;
    all.push(...data);
  }
  // Names come from the masked RPC, never the table columns (surname switch).
  // Unnamed rows stay in: DJ URLs take their slug from here.
  return (await withPublicNames(all)) as Array<ProfileRow & PublicNameSource>;
}

// DJ pages: the /djs page's own read, photo holders only. Like the teacher read, a failed
// or slow one omits the DJ links and never fails the sitemap.
type DjRow = PublicNameSource & { id: string; photo_url?: unknown };

const readDjs = withSsrLoaderTimeout(
  "sitemap-djs",
  async function (): Promise<DjRow[]> {
    const { data, error } = await db.rpc("list_public_djs_v1", { p_city_id: null, p_limit: 200 });
    if (error) throw error;
    return (data ?? []) as DjRow[];
  },
  4_000,
);

async function fetchDjRows(): Promise<DjRow[]> {
  try {
    const rows = await readDjs();
    return rows.filter((d) => personCardPhoto(null, d.photo_url) !== null && resolvePublicName(d) !== null);
  } catch (error) {
    console.error("[sitemap] DJ list failed; DJ links omitted", error);
    return [];
  }
}

// Teacher pages: the public list reads (every switched-on city, plus "other cities")
// are the set of people /teachers/:id renders; get_public_teacher_detail_v1 has the same
// gates. Unlike every fetcher above, this one never fails the sitemap: a failed or slow
// read omits the teacher links, all of them, and everything else still ships.
const TEACHER_LISTS_TIMEOUT_MS = 4_000;

// get_public_teachers_lists_batch_v1's limit per call.
const TEACHER_CITIES_PER_CALL = 100;

const readTeacherLists = withSsrLoaderTimeout(
  "sitemap-teacher-lists",
  async function (cities: CityRow[]): Promise<TeacherListRow[]> {
    const slugs = cities.map((c) => c.slug);
    const chunks = Array.from({ length: Math.ceil(slugs.length / TEACHER_CITIES_PER_CALL) }, (_, i) =>
      slugs.slice(i * TEACHER_CITIES_PER_CALL, (i + 1) * TEACHER_CITIES_PER_CALL),
    );
    const [others, ...lists] = await Promise.all([
      db.rpc(OTHER_CITIES_RPC, OTHER_CITIES_ARGS),
      ...chunks.map((p_city_slugs) => db.rpc("get_public_teachers_lists_batch_v1", { p_city_slugs, p_limit: 200 })),
    ]);
    const inCities = lists.flatMap(({ data, error }) => {
      if (error) throw error;
      return ((data ?? []) as Array<{ ok: boolean; data?: TeacherListRow[] | null; error?: unknown }>).flatMap((city) => {
        if (!city.ok) throw city.error;
        return city.data ?? [];
      });
    });
    if (others.error) throw others.error;
    return [...inCities, ...((others.data ?? []) as TeacherListRow[])];
  },
  TEACHER_LISTS_TIMEOUT_MS,
);

async function fetchTeacherRows(cities: CityRow[]): Promise<TeacherListRow[]> {
  try {
    return await readTeacherLists(cities);
  } catch (error) {
    console.error("[sitemap] teacher lists failed; teacher links omitted", error);
    return [];
  }
}

// organiser_profiles: /organisers/:id pages.
async function fetchOrganiserProfiles(): Promise<UrlRow[]> {
  // Hidden self-started pages (D3) come from the ONE shared helper and are
  // dropped from the returned rows below; the limit stays 500. This is one
  // deliberate exception to "match organiser.tsx exactly": a hidden page still
  // serves there, but D3 keeps it out of every directory read, this one included.
  const [{ data, error }, hiddenIds] = await Promise.all([db
    .from("organiser_profiles")
    .select("id, slug, updated_at, name")
    // Must match app/routes/organiser.tsx's own visibility gate exactly. That
    // loader 404s a row this filter would otherwise submit, which Google reports
    // as "Submitted URL not found (404)". 0 rows are is_active = false today, so
    // this is a latent mismatch being closed, not a live one being repaired.
    // NOT_PUBLIC_LIFECYCLE is the page read's own constant (one rule, D38): an
    // archived or rejected page 404s there, so it must not be submitted here.
    .not(...NOT_DEACTIVATED)
    .not(...NOT_PUBLIC_LIFECYCLE)
    .order("updated_at", { ascending: false })
    .limit(500), fetchOrganiserDirectoryHiddenIds(db)]);
  if (error) throw error;
  const subdomains = organiserSubdomainLinksEnabled();
  return withoutHiddenOrganisers((data ?? []) as Array<ProfileRow & PublicNameSource>, hiddenIds)
    .filter((o) => resolvePublicName(o) !== null)
    .map((o) => ({
    loc: subdomains && isSubdomainLabel(o.slug) ? `${organiserSubdomainOrigin(o.slug)}/` : `${BASE_URL}/organisers/${o.slug || o.id}`,
    lastmod: toDate(o.updated_at),
    changefreq: "weekly",
    priority: "0.7",
  }));
}

// cities with is_active = true: the teachers directory has one page per active
// city (/city/<slug>/teachers), and an inactive city has none to submit.
async function fetchActiveCities(): Promise<CityRow[]> {
  return allRows<CityRow>((from, to) => db.from("cities").select("slug, name").eq("is_active", true).order("slug").range(from, to));
}

// A listed city with nothing on in 90 days renders its home page noindex
// (app/routes/home.tsx), so it must not be submitted. A failed or unknown read
// keeps the URL. London is listed in STATIC_ROUTES and is not asked.
const readCity = withSsrLoaderTimeout("sitemap-quiet-city", (slug: string) => cityNearby({ slug }), 4_000);

async function fetchQuietCitySlugs(cities: CityRow[]): Promise<Set<string>> {
  const quiet = await Promise.all(cities
    .filter(({ slug }) => slug !== HOME_ROOT_CITY_SLUG)
    .map(({ slug }) => readCity(slug).then(
      (found) => (found && found.has_events_90d === false ? slug : null),
      () => null,
    )));
  return new Set(quiet.filter((slug): slug is string => slug !== null));
}

export const loader = withSsrLoaderTimeout("sitemap-loader", async function loaderImpl() {
  let xml: string;
  try {
    // HOME_ON_ROOT on: London's home is "/" (its canonical), so list "/" and
    // not /city/london-gb - never both. Read per call, not at module load.
    const homeOnRoot = homeOnRootEnabled();
    const staticRoutes = STATIC_ROUTES.map((r) =>
      homeOnRoot && r.path === "/city/london-gb" ? { ...r, path: "/" } : r,
    );
    // Feature-gated directory listings render noindex while off - keep them out
    // of the sitemap until the flag flips, else GSC logs "submitted URL marked
    // noindex". Same source of truth as the app (src/lib/featureFlags.ts).
    if (flags.organisersDirectory) staticRoutes.push({ path: "/organisers", changefreq: "weekly", priority: "0.7" });
    if (flags.rafflesPage) staticRoutes.push({ path: "/raffles", changefreq: "weekly", priority: "0.5" });

    const citiesRead = fetchActiveCities();
    const [events, venueUrls, dancerRows, organiserUrls, teacherRows, activeCities, djRows, hiddenDancerIds, quietCities] = await Promise.all([
      fetchEvents(),
      fetchVenues(),
      fetchDancerProfiles(),
      flags.organiserDetail ? fetchOrganiserProfiles() : Promise.resolve([] as UrlRow[]),
      flags.teacherDetail ? citiesRead.then(fetchTeacherRows) : Promise.resolve([] as TeacherListRow[]),
      citiesRead,
      fetchDjRows(),
      fetchDancerDirectoryHiddenIds(db),
      citiesRead.then(fetchQuietCitySlugs),
    ]);
    for (const path of teachersSitemapPaths(activeCities)) {
      staticRoutes.push({ path, changefreq: "weekly", priority: "0.7" });
    }
    // Every switched-on city's home page is its own canonical. London is already in
    // STATIC_ROUTES (as "/" under HOME_ON_ROOT).
    for (const { slug } of [...activeCities].sort((a, b) => a.slug.localeCompare(b.slug))) {
      if (slug !== HOME_ROOT_CITY_SLUG && !quietCities.has(slug)) staticRoutes.push({ path: `/city/${slug}`, changefreq: "daily", priority: "0.8" });
    }

    // Thin profiles (no photo) render noindex, so they stay out of the sitemap.
    // dancerRows is NOT filtered: teacher URLs take slug and lastmod from it.
    // Hidden test dancers are dropped from the /dancers/:id URLs only (B100).
    const dancerUrls: UrlRow[] = withoutHiddenDancers(dancerRows, hiddenDancerIds).filter((d) => !isThinDancerProfile(d) && resolvePublicName(d) !== null).map((d) => ({
      loc: `${BASE_URL}/dancers/${d.slug || d.id}`,
      lastmod: toDate(d.updated_at),
      changefreq: "weekly",
      priority: "0.6",
    }));
    const dancerById = new Map(dancerRows.map((d) => [d.id, d]));
    const djUrls: UrlRow[] = djRows.map((d) => ({
      loc: `${BASE_URL}/djs/${dancerById.get(d.id)?.slug || d.id}`,
      lastmod: toDate(dancerById.get(d.id)?.updated_at),
      changefreq: "weekly",
      priority: "0.6",
    }));
    const teacherUrls: UrlRow[] = teacherListSitemapPaths(
      teacherRows,
      new Map(dancerRows.map((d) => [d.id, d.slug])),
    ).map(({ id, path }) => ({
      loc: `${BASE_URL}${path}`,
      lastmod: toDate(dancerById.get(id)?.updated_at),
      changefreq: "weekly",
      priority: "0.6",
    }));

    xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...staticRoutes.map((r) =>
        urlEntry({ loc: `${BASE_URL}${r.path}`, changefreq: r.changefreq, priority: r.priority }),
      ),
      ...[...events, ...venueUrls, ...dancerUrls, ...djUrls, ...teacherUrls, ...organiserUrls].map(urlEntry),
      "</urlset>",
    ].join("\n");
  } catch (error) {
    // Log the CAUSE before discarding it. Six fetchers feed this try block, and
    // a bare rethrow tells neither the server log nor Sentry which one failed --
    // so a live /sitemap.xml 500 leaves no record at all, and in tests the
    // failure is an opaque `Response { status: 500 }`.
    console.error("[sitemap] generation failed", error);
    throw new Response("sitemap generation failed", { status: 500 });
  }

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml",
      // 1h edge TTL; a DB blip inside the window serves the stale copy for up
      // to a day instead of erroring the crawler. Routed through
      // edgeCacheControl() rather than restating its default literal, so a
      // future retune of EDGE_S_MAXAGE/EDGE_SWR cannot leave this route behind
      // silently.
      "Vercel-CDN-Cache-Control": edgeCacheControl(),
    },
  });
});
