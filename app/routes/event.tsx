import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { redirect } from "react-router";
import { stampEvent } from "../cacheTags";
import { cacheHeaders, resolveOgCardImageSized, taggedData } from "../detailLoader";
import { createServerQueryClient } from "@/App";
import { supabase } from "@/integrations/supabase/client";
import { eventPageQueryKey, parseEventPageSnapshot } from "@/modules/event-page/useEventPageQuery";
import { forAskedNight } from "@/modules/event-page/noComingDate";
import { festivalDetailQueryKey, fetchFestivalDetail } from "@/modules/event-page/useFestivalDetailQuery";
import type { EventPageSnapshot, FestivalDetail } from "@/modules/event-page/types";
import { festivalEventQueryKey, fetchFestivalEventRow, sniffIsFestival } from "@/modules/event-page/festivalEventQuery";
import { InitialVisiblePageTransition } from "../InitialVisiblePageTransition";
import { withSsrLoaderTimeout } from "../lib/ssrLoaderTimeout";
import { HEAD_DESCRIPTION_MAX, truncate } from "../truncate";
import { subdomainRedirectQuery } from "@/lib/refCode";
import { SITE_ORIGIN } from "@/lib/seo";
import { resolvePublicEventRef } from "@/lib/seo/resolvePublicEventRef";
import { hiddenEventResponse } from "../lib/hiddenEventResponse";
import { buildEventSeoHead } from "../lib/eventSeoText";
import {
  EVENT_SUBDOMAIN_WWW_HOME,
  eventSubdomainOrigin,
  isSubdomainLabel,
  isWwwOrApexHost,
  parseEventHost,
  parseNightPath,
  nextDateKey,
  nightFallbackDateKey,
  pickNightOccurrenceId,
} from "../lib/eventSubdomain";
import type { NightSpec } from "../lib/eventSubdomain";
import { measureWholeFlyerCanvas, resolveOgTallPreview } from "../lib/ogTallPreview.server";
import { LEGACY_CARD_H, LEGACY_CARD_W, OG_LAYOUT_POLICY, WF_LAYOUT } from "../lib/ogLayout";
import { buildEventShareDescription } from "@/modules/event-page/endedShareDescription";
import { prefetchEndedDoor } from "@/modules/event-page/sections/MoreEventsSection";
import EventPage from "@/pages/EventPage";
import type { Route } from "./+types/event";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Matches a UUID prefix without the strict 12-char suffix — a malformed-UUID
// attempt that can't be a slug either. Mirrors useEntitySlugOrId's short-circuit
// so we skip a pointless slug DB query. (Keep in sync with that hook.)
const UUID_PREFIX_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-/i;
const OG_FALLBACK = `${SITE_ORIGIN}/og-image.jpg`;
// Ceiling on the ended page's door prefetch (see endedDoorPrefetch below).
const ENDED_DOOR_BUDGET_MS = 1500;
// Ceiling on the TEST-ONLY ?ogtest=tall lookup (an RPC + a flyer fetch): slow
// means "no tall card", never a page timeout.
const OG_TALL_BUDGET_MS = 2500;
const OG_TALL_HEADER = "X-OG-Tall";
const OG_LAYOUT_HEADER = "X-OG-Layout";
// Event SEO title/description switch (server env, default OFF). Off: loader data + meta are exactly as before.
const SEO_TITLE_HEADER = "X-Seo-Title";
const SEO_GEO_BUDGET_MS = 1500;
export function eventSeoTitlesEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.EVENT_SEO_TITLES === "true";
}

type SeoGeo = { area: string | null; country: string | null; countryCode: string | null; ok: boolean };

// One anonymous read of the venue's neighbourhood/country and the city's
// country_code. Any failure or timeout -> ok:false (title built without area).
export async function fetchSeoGeo(venueId: string | null, cityId: string | null, budgetMs = SEO_GEO_BUDGET_MS): Promise<SeoGeo> {
  const miss: SeoGeo = { area: null, country: null, countryCode: null, ok: false };
  if (!venueId && !cityId) return { ...miss, ok: true };
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const read = Promise.all([
      venueId
        ? supabase.from("venues").select("neighbourhood, country").eq("id", venueId).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      cityId
        ? supabase.from("cities").select("country_code").eq("id", cityId).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);
    const res = await Promise.race([
      read,
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), budgetMs);
      }),
    ]);
    if (!res || res[0].error || res[1].error) return miss;
    const v = res[0].data as { neighbourhood?: string | null; country?: string | null } | null;
    const c = res[1].data as { country_code?: string | null } | null;
    return {
      area: v?.neighbourhood ?? null,
      country: v?.country ?? null,
      countryCode: c?.country_code ?? null,
      ok: true,
    };
  } catch {
    return miss;
  } finally {
    clearTimeout(timer);
  }
}

// The snapshot RPC the page mounts (mirrors useEventPageQuery). Shared by the
// prefetch and the subdomain night lookup so both build the identical entry.
async function fetchEventSnapshot(eventId: string, occurrenceId: string | null) {
  const { data, error } = await supabase.rpc("event_view_p5" as never, {
    p_target: {
      series_id: eventId,
      ...(occurrenceId ? { occurrence_id: occurrenceId } : {}),
    },
    p_viewer: { role: "anon", shape: "snapshot_compat" },
  } as never);
  if (error) throw new Error((error as { message?: string }).message ?? JSON.stringify(error));
  return forAskedNight(parseEventPageSnapshot(data), occurrenceId);
}

// A night outside the snapshot's occurrence window: the public calendar RPC
// (anon, include_past) lists that date's occurrences with their event id.
// Range end is exclusive. Any miss or error -> null = plain event page.
async function fetchNightOccurrenceId(eventId: string, spec: NightSpec): Promise<string | null> {
  const day = nightFallbackDateKey(spec);
  if (!day) return null;
  const { data, error } = await supabase.rpc("get_calendar_events_v2", {
    range_start: day,
    range_end: nextDateKey(day),
    p_include_past: true,
  });
  if (error || !Array.isArray(data)) return null;
  const rows = data as Array<{ event_id?: string; instance_date?: string; occurrence_id?: string | null }>;
  const hit = rows.find((r) => r.event_id === eventId && r.instance_date === day && r.occurrence_id);
  return hit?.occurrence_id ?? null;
}

// SPIKE — the /event/:id server loader. Folds the client-side slug→uuid resolve
// (useEntitySlugOrId) + snapshot fetch (useEventPageQuery) onto the server, then
// dehydrates the React Query cache so the client hydrates without refetching.
// Both queryFns MIRROR the hooks byte-for-byte (same keys, same parser) so the
// cache entries are identical. Phase 3 extracts these into a shared fetcher; the
// spike duplicates them to keep the change surface small.
// See app/lib/ssrLoaderTimeout.ts -- #425: a stalled Supabase call anywhere in
// this loader previously hung the whole /event/:id response indefinitely instead
// of failing into the route ErrorBoundary. ONE deadline wraps every await below
// (the ref resolve, both prefetches, resolveOgCardImage, festivalPrefetch) --
// the prior per-call-site draft left the last two reachable unguarded.
export const loader = withSsrLoaderTimeout("event-loader", async function loaderImpl({
  params,
  request,
}: Route.LoaderArgs) {
  const routeParam = params.id;
  const isUuid = UUID_RE.test(routeParam);

  // Event subdomains (#2147). <label>.bachatacalendar.co.uk is served by the app
  // itself: routes/index.tsx ("/") and routes/event-night.tsx ("/<day>-<mon>",
  // passed in as ?night=) call this loader with params.id = <label>. The flag /
  // test-label gate and host rules live here. www / apex / *.vercel.app hosts
  // parse to "none" and fall straight through, exactly as before.
  const requestHost =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
  const hostInfo = parseEventHost(requestHost);
  if (hostInfo.kind !== "none") {
    if (hostInfo.kind === "www-event") {
      const night = new URL(request.url).searchParams.get("night");
      throw redirect(`${eventSubdomainOrigin(hostInfo.label)}${night ? `/${night}` : ""}`, 301);
    }
  }
  // Subdomain mode: the host's own label is the route param (set by the host routes).
  const sub = hostInfo.kind === "event" && hostInfo.label === routeParam ? hostInfo : null;

  // Malformed-UUID attempt (UUID-shaped prefix, invalid length): can't match a
  // slug either — skip the DB round-trip and 404, mirroring useEntitySlugOrId.
  if (!isUuid && UUID_PREFIX_RE.test(routeParam)) {
    throw new Response("Event not found", { status: 404, headers: { "X-Robots-Tag": "noindex" } });
  }

  const qc = createServerQueryClient();

  // 1. Resolve slug -> uuid (mirrors useEntitySlugOrId, idColumn 'id'). Identity
  //    comes from P5 via the SHARED resolvePublicEventRef (src/lib/seo), which
  //    wraps resolve_public_event_ref_v1: it reads the canonical
  //    event_series_p5.slug, branches slug-vs-uuid internally on the client UUID
  //    regex, and returns {id, slug} where id = COALESCE(legacy_event_id, series
  //    id) -- or SQL NULL, never RAISE. 'throw' distinguishes a TRANSIENT DB error
  //    from a genuine miss, surfacing a retryable 500 rather than 404-ing
  //    (deindexing) a valid event on a blip. One definition, so this stays
  //    byte-parity with the client hook's events branch and the dehydrated
  //    ["entity-resolve","events","id",param] entry matches what the client reads.
  const resolved = await qc.fetchQuery({
    queryKey: ["entity-resolve", "events", "id", routeParam],
    queryFn: () => resolvePublicEventRef(routeParam, "throw"),
    staleTime: 5 * 60 * 1000,
  });

  // The resolver is the authority AND the visibility gate (hidden/archived/draft
  // -> null), so NEVER re-inject the raw uuid: an archived event fetched by its
  // uuid must 404, not 200. Mirrors app/detailLoader.ts.
  const eventId = resolved?.id ?? null;
  const slug = resolved?.slug ?? (isUuid ? null : routeParam);

  if (!eventId) {
    // Not a public page: 410 Gone if taken down (archived), else 404; noindex.
    // A subdomain that does not resolve goes to the main site (never a soft 200).
    if (sub) throw redirect(EVENT_SUBDOMAIN_WWW_HOME, 302);
    throw await hiddenEventResponse(routeParam);
  }

  const url = new URL(request.url);
  const rawOcc = url.searchParams.get("occurrenceId");
  let occurrenceId = rawOcc && UUID_RE.test(rawOcc) ? rawOcc : null;

  // oldSubdomainRedirect: after a rename the resolver answers an old label with
  // the CURRENT slug, so forward the old sub-address there in one hop (same night
  // path, occurrenceId and ref only) instead of serving a duplicate page.
  if (sub && isSubdomainLabel(resolved?.slug) && resolved!.slug!.toLowerCase() !== sub.label) {
    const night = url.searchParams.get("night")?.replace(/^\/+|\/+$/g, "");
    const path = night && parseNightPath(night) ? night : "";
    const qs = subdomainRedirectQuery(occurrenceId, url.searchParams);
    // Revalidate: a rename back to an old label must not loop on a cached 301.
    throw redirect(`${eventSubdomainOrigin(resolved!.slug as string)}/${path}${qs}`, {
      status: 301,
      headers: { "Cache-Control": "public, max-age=0, must-revalidate" },
    });
  }

  // Night page (<label>.<domain>/19-dec): map the London calendar date onto one
  // of the occurrences the event page already loads (event_view_p5 snapshot, no
  // anon read of the P5 tables). A miss keeps the plain event page.
  const nightSpec = sub && !occurrenceId ? parseNightPath(url.searchParams.get("night")) : null;
  if (nightSpec) {
    const base = await qc.fetchQuery({
      queryKey: eventPageQueryKey(eventId, null),
      queryFn: () => fetchEventSnapshot(eventId, null),
      staleTime: 1000 * 30,
    });
    occurrenceId = pickNightOccurrenceId(base?.occurrences ?? [], nightSpec);
    // The snapshot list is a 52-row window, upcoming nights first, so a series
    // with a year of dates ahead carries no past nights (musketeers /22-nov
    // showed the next night). Ask the public calendar for that one date.
    if (!occurrenceId) occurrenceId = await fetchNightOccurrenceId(eventId, nightSpec);
    // The night's own snapshot is fetched below; drop the base entry so the
    // dehydrated state carries one snapshot, as /event/<slug>?occurrenceId= does.
    if (occurrenceId) qc.removeQueries({ queryKey: eventPageQueryKey(eventId, null) });
  }

  // D2a: www/apex /event/<slug|uuid|old-slug> -> the CURRENT slug's subdomain in
  // ONE hop. Runs before the 301s below so it replaces them when it
  // applies. Not for the subdomain's own path (hostInfo none only) nor *.vercel.app.
  if (
    hostInfo.kind === "none" &&
    isWwwOrApexHost(requestHost) &&
    isSubdomainLabel(resolved?.slug)
  ) {
    const qs = subdomainRedirectQuery(rawOcc && UUID_RE.test(rawOcc) ? rawOcc : null, url.searchParams);
    throw redirect(`${eventSubdomainOrigin(resolved!.slug as string)}/${qs}`, 301);
  }

  // UUID→slug 301 (query preserved, incl. ?occurrenceId): collapse the
  // /event/<uuid> and /event/<slug> cache entries into one canonical slug URL.
  if (isUuid && slug) {
    throw redirect(`/event/${slug}${url.search}`, 301);
  }

  // 2. Prefetch BOTH RPCs the page mounts — in parallel, since each depends only
  //    on eventId. (a) the snapshot (mirrors useEventPageQuery); (b) festival
  //    detail (mirrors useFestivalDetailQuery) — useEventPage fires it for EVERY
  //    event to content-sniff isFestival, so omitting it made the server render a
  //    BentoPage while the client could hydrate into FestivalDetail (structural
  //    mismatch) and always cost a post-hydration round-trip.
  await Promise.all([
    qc.prefetchQuery({
      queryKey: eventPageQueryKey(eventId, occurrenceId),
      queryFn: () => fetchEventSnapshot(eventId, occurrenceId),
      staleTime: 1000 * 30,
    }),
    qc.prefetchQuery({
      queryKey: festivalDetailQueryKey(eventId),
      // Shared fetcher = same RPC (_v2) + same parse as the client hook, so the
      // dehydrated entry matches what the client would fetch byte-for-byte.
      queryFn: async () => fetchFestivalDetail(eventId),
      staleTime: 1000 * 60,
    }),
  ]);

  const snap = qc.getQueryData(eventPageQueryKey(eventId, occurrenceId)) as EventPageSnapshot | null;
  const festivalDetail = qc.getQueryData(festivalDetailQueryKey(eventId)) as FestivalDetail | null;

  // Festival-format events render FestivalDetail at /event/<slug> too, and it
  // mounts a third query (["festival-event", id]) the two prefetches above do
  // not cover. Without it, isFestivalLoading stays true during SSR and the page
  // early-returns a skeleton -- no h1, no JSON-LD in the crawled HTML at the
  // festival's sitemap-canonical URL. Sniff with the same helper the client
  // uses (useEventPage) and prefetch, in parallel with the og:image resolve.
  //
  // It used to feed buildEventShareDescription too, gating the ended share copy
  // shut for anything that routed to FestivalDetail. That gate is GONE (arc
  // W14): FestivalDetail now renders the ended record and suppresses its passes
  // grid, ticket CTAs, promo codes and offers node, so the share copy and the
  // page agree whichever way the sniff goes. Its only remaining job here is the
  // festival-event prefetch below.
  const isFestival = sniffIsFestival(snap, festivalDetail);
  const festivalPrefetch = isFestival
    ? qc.prefetchQuery({
        queryKey: festivalEventQueryKey(eventId),
        queryFn: () => fetchFestivalEventRow(eventId),
      })
    : Promise.resolve();

  // An ended series' BentoPage puts the organiser "door" ABOVE the bento grid.
  // Client-fetched, it landed ~4.5s after first paint (4x CPU) and shoved the
  // grid down: CLS 0.12 on a phone. Prefetch it so it is in the first paint.
  // Same inputs BentoPage passes the door (organisers[0], the default city).
  // FestivalDetail renders no door, so festivals skip it. Cosmetic, so it gets
  // its own short budget inside the loader deadline: a stalled door RPC must not
  // turn the page into a timeout. A miss dehydrates nothing for it (pending
  // queries are not dehydrated) and the client fetches it as before.
  let endedDoorTimer: ReturnType<typeof setTimeout> | undefined;
  const endedDoorPrefetch =
    snap?.event?.lifecycleStatus === "ended" && !isFestival
      ? Promise.race([
          prefetchEndedDoor(qc, {
            currentEventId: eventId,
            organiserId: snap.organisers[0]?.id ?? null,
            citySlug: snap.locationDefault?.city?.slug ?? null,
          }),
          new Promise((resolve) => {
            endedDoorTimer = setTimeout(resolve, ENDED_DOOR_BUDGET_MS);
          }),
        ]).finally(() => clearTimeout(endedDoorTimer))
      : Promise.resolve();

  // Phase 5 — normalize og:image/twitter:image (prefer the R2-baked card, else
  // a live /api/og/card render) so WhatsApp/Facebook/Twitter/LinkedIn always
  // get a renderable JPEG instead of a raw (often WebP) cover URL. The
  // schema.org JSON-LD `image` field (buildEventJsonLd, rendered by BentoPage)
  // is unaffected — Google's structured-data parser handles WebP fine.
  // TEST-ONLY (docs/briefs/og-tall-card-test.md): ?ogtest=tall swaps og:image
  // for the flyer-shaped layout=tall card and declares its real size. Without
  // the param nothing below runs and the loader data has no `ogTall` key at all,
  // so the document is byte-identical to before. Canonical/og:url ignore it.
  let ogTallTimer: ReturnType<typeof setTimeout> | undefined;
  const ogTest = url.searchParams.get("ogtest") === "tall";
  const ogTallPrefetch =
    ogTest
      ? Promise.race([
          resolveOgTallPreview({ eventId, occId: occurrenceId, coverUrl: snap?.event?.imageUrl, request }),
          new Promise<null>((resolve) => {
            ogTallTimer = setTimeout(() => resolve(null), OG_TALL_BUDGET_MS);
          }),
        ]).finally(() => clearTimeout(ogTallTimer))
      : Promise.resolve(null);

  // Whole-flyer card (docs/design/whatsapp-whole-flyer.CONTRACT.md D2-D4):
  // ogLayoutFor (inside resolveOgCardImageSized) picks the layout; a live
  // whole-flyer URL is sized by measuring the flyer the CARD ROUTE renders,
  // never snap.event.imageUrl. ?ogtest=whole-flyer forces it in TEST mode only
  // (contract D3); off, allowlist and on ignore it. It is never baked. Mode off
  // with no param: the loader data and headers are exactly what they were.
  const ogTestWholeFlyer = url.searchParams.get("ogtest") === "whole-flyer" && OG_LAYOUT_POLICY.mode === "test";
  const seoOn = eventSeoTitlesEnabled();
  const [ogCard, , , ogTall, seoGeo] = await Promise.all([
    resolveOgCardImageSized({
      entityType: "event",
      entityId: eventId,
      occId: occurrenceId,
      coverUrl: snap?.event?.imageUrl,
      request,
      fallbackImage: OG_FALLBACK,
      measureWholeFlyer: () => measureWholeFlyerCanvas(eventId, occurrenceId),
      ...(ogTestWholeFlyer ? { forceLayout: WF_LAYOUT } : {}),
    }),
    festivalPrefetch,
    endedDoorPrefetch,
    ogTallPrefetch,
    seoOn
      ? fetchSeoGeo(snap?.locationDefault?.venue?.id ?? null, snap?.locationDefault?.city?.id ?? null)
      : Promise.resolve(null),
  ]);
  const seoHead =
    seoOn && snap?.event?.name
      ? buildEventSeoHead({
          name: snap.event.name,
          type: snap.event.type,
          description: snap.event.description,
          venue: snap.locationDefault?.venue?.name ?? null,
          area: seoGeo?.area ?? null,
          city: snap.locationDefault?.city?.name ?? snap.event.citySlug ?? null,
          country: seoGeo?.country ?? null,
          countryCode: seoGeo?.countryCode ?? null,
        })
      : null;

  const out = taggedData(
    {
      dehydratedState: dehydrate(qc),
      title: snap?.event?.name ?? null,
      // Clipped HERE, at the input, rather than inside seoInputToMeta or the
      // meta() below. The stored description is long-form marketing prose --
      // it is written to SELL the run, and one live event ships 5,536
      // characters of it -- and buildEventShareDescription returns it raw.
      // seoMeta's helper is shared by every route and should keep emitting
      // what it is handed, so the route that knows the copy is unbounded is
      // the one that bounds it. One clip covers both tags meta() emits below.
      //
      // `|| null` because truncate() returns '' for blank input and meta()
      // falls back with `??`, which does not fire on '': without it a
      // description-less event would ship an EMPTY description tag instead of
      // the generic sentence. The ended-run sentence is unaffected either way
      // -- measured at 142 characters worst-case, see HEAD_DESCRIPTION_MAX.
      description: truncate(buildEventShareDescription(snap), HEAD_DESCRIPTION_MAX) || null,
      ogImage: ogCard.url,
      slug,
      // Present only on <label>.<domain> pages: their canonical is the bare subdomain.
      ...(sub ? { subdomainLabel: sub.label } : {}),
      // Subdomain night (/19-dec): the resolved occurrence, for EventPage (the
      // night is a path there, so the client cannot read ?occurrenceId=).
      ...(sub && occurrenceId ? { subdomainOccurrenceId: occurrenceId } : {}),
      ...(ogTall ? { ogTall } : {}),
      ...(seoHead ?? {}),
      // Present ONLY when the card is not 1200x630 (a whole-flyer card), so a
      // legacy page's serialized loader data is byte-identical to before.
      ...(ogCard.width !== LEGACY_CARD_W || ogCard.height !== LEGACY_CARD_H
        ? { ogImageSize: { width: ogCard.width, height: ogCard.height } }
        : {}),
    },
    // The tag id is the public URL id — events.id for bridged events, the series
    // id for P5-native events — matching the DB emit's COALESCE(legacy_event_id, id).
    stampEvent(eventId),
  );
  // TEST-ONLY: ?ogtest=tall says whether the tall card made it (headers() reads
  // this). Without the param the loader headers are exactly taggedData's.
  if (ogTest) {
    const h = new Headers(out.init?.headers);
    h.set(OG_TALL_HEADER, ogTall ? "ok" : "miss");
    out.init = { ...out.init, headers: h };
  }
  // Whole-flyer measure miss (D2, r3 R3): the page declares the legacy l-less
  // card and says so; headers() makes that response no-store so one slow
  // measure cannot pin the legacy card to the edge for this page.
  if (ogCard.legacyFallback) {
    const h = new Headers(out.init?.headers);
    h.set(OG_LAYOUT_HEADER, "legacy-fallback");
    out.init = { ...out.init, headers: h };
  }
  if (seoOn && seoGeo && !seoGeo.ok) {
    const h = new Headers(out.init?.headers);
    h.set(SEO_TITLE_HEADER, "degraded");
    out.init = { ...out.init, headers: h };
  }
  return out;
});

// Phase 4a ISR — edge-cache the SSR response + forward the loader's cache tag
// (see ../detailLoader). A thrown 404/500 carries no tag and stays uncached.
// TEST-ONLY ?ogtest=tall: a miss (no flyer, fetch failed, over the budget) is
// never cached anywhere -- an edge-cached miss would hand the normal card to
// every later tester of that URL; an ok keeps the normal policy. Both say which
// in X-OG-Tall so `curl -sI` can check before a WhatsApp paste.
export function headers({ loaderHeaders }: Route.HeadersArgs) {
  const tall = loaderHeaders.get(OG_TALL_HEADER);
  if (loaderHeaders.get(OG_LAYOUT_HEADER) === "legacy-fallback") {
    return { "Cache-Control": "no-store", [OG_LAYOUT_HEADER]: "legacy-fallback", ...(tall ? { [OG_TALL_HEADER]: tall } : {}) };
  }
  if (loaderHeaders.get(SEO_TITLE_HEADER) === "degraded") {
    return { "Cache-Control": "no-store", ...(tall ? { [OG_TALL_HEADER]: tall } : {}), [SEO_TITLE_HEADER]: "degraded" };
  }
  if (tall === "miss") return { "Cache-Control": "no-store", [OG_TALL_HEADER]: "miss" };
  if (tall === "ok") return { ...cacheHeaders(loaderHeaders), [OG_TALL_HEADER]: "ok" };
  return cacheHeaders(loaderHeaders);
}

// Route-level SEO for the SSR document -- for EVERY visitor, bots included. The
// note that used to stand here said middleware.ts still intercepted bot UAs for
// /event and that this was only a fallback head; that is false and was false when
// written. middleware.ts's matcher is ['/teachers/:path*', '/city/:path*'] -- /event
// was retired from it in Phase 5 (2026-07-06), once this route's own JSON-LD
// (BentoPage's buildEventJsonLd) and og:image normalization (resolveOgCardImage in
// ../detailLoader) were verified byte-identical to what middleware emitted. So this
// head IS what WhatsApp, Facebook and Googlebot read, which is why the ended-series
// share copy (buildEventShareDescription, called from the loader) is computed
// server-side rather than anywhere in the client render.
//
// Emits a PER-PAGE canonical (root.tsx's static homepage canonical would otherwise
// self-canonicalize every event to "/").
export const meta: Route.MetaFunction = ({ data }) => {
  const canonical = data?.subdomainLabel
    ? eventSubdomainOrigin(data.subdomainLabel)
    : data?.slug
      ? `${SITE_ORIGIN}/event/${data.slug}`
      : SITE_ORIGIN;
  const name = data?.title;
  if (!name) {
    return [
      { title: "Event — Bachata Calendar" },
      { tagName: "link", rel: "canonical", href: canonical },
    ];
  }
  const description =
    data?.description ?? "Bachata event details, line-up and tickets on Bachata Calendar.";
  // ogTall is present only on ?ogtest=tall (see the loader); otherwise these
  // three values are exactly what they always were.
  const ogTall = data?.ogTall;
  const ogImage = ogTall?.url ?? data?.ogImage ?? OG_FALLBACK;
  // ogImageSize is present only for a whole-flyer card (its real pixel size,
  // contract D2); a legacy card keeps the constant 1200x630.
  const ogImageWidth = ogTall ? String(ogTall.width) : String(data?.ogImageSize?.width ?? 1200);
  const ogImageHeight = ogTall ? String(ogTall.height) : String(data?.ogImageSize?.height ?? 630);
  return [
    { title: data?.seoTitle || `${name} — Bachata Calendar` },
    { name: "description", content: data?.seoDescription || description },
    { tagName: "link", rel: "canonical", href: canonical },
    { property: "og:type", content: "website" },
    { property: "og:title", content: name },
    { property: "og:description", content: description },
    { property: "og:url", content: canonical },
    { property: "og:image", content: ogImage },
    // The og:image is always a 1200x630 JPEG (R2-baked card or live /api/og/card;
    // see app/lib/ogCardRender). Declare its dimensions + type so WhatsApp and
    // other crawlers render the link preview at the right size — omitting these
    // on the dynamic-card path degraded event previews (the most-shared surface).
    { property: "og:image:width", content: ogImageWidth },
    { property: "og:image:height", content: ogImageHeight },
    { property: "og:image:type", content: "image/jpeg" },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:image", content: ogImage },
  ];
};

export default function EventRoute({ loaderData, params }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData.dehydratedState}>
      {/* key={params.id} reproduces today's full-remount on /event/a → /event/b
          (AnimatedRoutes keyed <Routes> on location.pathname) so param-only
          navigations reset per-event component state (e.g. BentoPage popovers). */}
      <InitialVisiblePageTransition key={params.id ?? loaderData.subdomainLabel}>
        <EventPage
          routeParam={loaderData.subdomainLabel}
          occurrenceId={loaderData.subdomainOccurrenceId}
        />
      </InitialVisiblePageTransition>
    </HydrationBoundary>
  );
}

export { sameUrlNoRevalidate as shouldRevalidate } from "../lib/sameUrlRevalidate";
