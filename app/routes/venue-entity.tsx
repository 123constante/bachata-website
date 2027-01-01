import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { createServerQueryClient } from "@/App";
import { buildSeoForRoute, DEFAULT_OG_IMAGE } from "@/lib/seo";
import { fetchPublicVenue } from "@/services/venuePublicService";
import { fetchVenueUpcomingEvents } from "@/services/venueUpcomingService";
import VenueEntity from "@/pages/VenueEntity";
import { InitialVisiblePageTransition } from "../InitialVisiblePageTransition";
import {
  resolveEntityInLoader,
  throwDetailNotFound,
  cacheHeaders,
  taggedData,
  redirectUuidToSlug,
  normalizeOgImage,
} from "../detailLoader";
import { withSsrLoaderTimeout } from "../lib/ssrLoaderTimeout";
import { stampVenue } from "../cacheTags";
import { seoInputToMeta } from "../seoMeta";
import type { Route } from "./+types/venue-entity";

// Venue detail route. Mirrors VenueEntity's
// ['public-venue', id] query (fetchPublicVenue) + dehydrates → content SSRs.
// See app/lib/ssrLoaderTimeout.ts -- #425.
// The events read is only there to put links in the server HTML (P835), so it has its
// own shorter deadline, kept inside what is left of the loader's 8 s.
const EVENTS_READ_MS = 3_000;
const LOADER_SPEND_MS = 7_500;
// Event writes do not purge venue tags, so cap how long a cancelled night stays linked.
const EDGE_BOUND_S = 3_600;

export const loader = withSsrLoaderTimeout("venue-loader", async function loaderImpl({
  params,
  request,
}: Route.LoaderArgs) {
  const startedAt = Date.now();
  const qc = createServerQueryClient();
  const ref = await resolveEntityInLoader(qc, "venues", params.id);
  if (!ref.id) throwDetailNotFound("Venue");
  redirectUuidToSlug(ref, request, "/venue-entity");

  // null = genuine miss (→ 404); a transient error propagates (→ retryable 500,
  // not a 404+noindex of a valid venue). See app/routes/event.tsx.
  const venue = await qc.fetchQuery({
    queryKey: ["public-venue", ref.id],
    queryFn: () => fetchPublicVenue(ref.id as string),
  });
  if (!venue) throwDetailNotFound("Venue");

  // Same key and shape as VenueEntity's query with no ?from= / ?occ= (both null).
  // prefetchQuery never throws: a failed or slow read is left out of the dehydrated
  // state and the browser fetches as before.
  // With ?from= / ?occ= the page reads under another key, so the read would be wasted.
  const search = new URL(request.url).searchParams;
  const eventsMs = Math.min(EVENTS_READ_MS, LOADER_SPEND_MS - (Date.now() - startedAt));
  if (eventsMs > 0 && !search.has("from") && !search.has("occ")) {
    await qc.prefetchQuery({
      queryKey: ["venue-upcoming-events", ref.id, null, null],
      queryFn: withSsrLoaderTimeout(
        "venue-events-read",
        async () => {
          const rows = await fetchVenueUpcomingEvents(ref.id as string);
          return { all: rows, list: rows };
        },
        eventsMs,
      ),
    });
  }

  const img = venue.image_url;
  const rawCover = (Array.isArray(img) ? img[0] : img) ?? null;
  // Phase 5 — normalize og:image/twitter:image through /api/og/card?kind=image
  // (a letterboxed JPEG) so WebP/oversized venue photos still render as social
  // link-preview cards. Mirrors middleware.ts's ogNormalizedImage (venues get the
  // simple normalize, not the branded event/festival R2-bake), and lets the
  // /venue-entity matcher be retired. The buildVenueJsonLd structured data
  // (rendered by VenueEntity) is unaffected — it isn't a social-card image.
  return taggedData(
    {
      dehydratedState: dehydrate(qc),
      entityName: venue.name,
      entitySlug: ref.slug ?? params.id,
      cityDisplay: venue.city_name ?? undefined,
      ogImage: normalizeOgImage({ rawUrl: rawCover, request, fallbackImage: DEFAULT_OG_IMAGE }),
    },
    // NOTE: ref.id = venues.id (this route resolves by PK). The Phase-2 DB emit
    // must match this id (see the plan's venue entity_id-vs-id open item).
    stampVenue(ref.id),
    { edgeTtlBoundSeconds: EDGE_BOUND_S },
  );
});

// Phase 4a ISR — edge-cache + forward the loader's cache tag (see ../detailLoader).
export function headers({ loaderHeaders }: Route.HeadersArgs) {
  return cacheHeaders(loaderHeaders);
}

export const meta: Route.MetaFunction = ({ data }) => {
  if (!data) {
    return [
      { title: "Coming soon — Venue — Bachata Calendar" },
      { name: "robots", content: "noindex,nofollow" },
    ];
  }
  return seoInputToMeta(
    buildSeoForRoute("venue.detail", {
      entityName: data.entityName,
      entitySlug: data.entitySlug,
      cityDisplay: data.cityDisplay,
      ogImage: data.ogImage,
    }),
  );
};

export default function VenueEntityRoute({ loaderData, params }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData.dehydratedState}>
      <InitialVisiblePageTransition key={params.id}>
        <VenueEntity />
      </InitialVisiblePageTransition>
    </HydrationBoundary>
  );
}
export { sameUrlNoRevalidate as shouldRevalidate } from "../lib/sameUrlRevalidate";
