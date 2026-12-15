import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { createServerQueryClient } from "@/App";
import { SEO_LANDING_WINDOWS, loadSeoLandingDay } from "@/lib/seoLandingEvents";
import BachataWeekend, { weekendSeoInput } from "@/pages/seo/BachataWeekend";
import { stampSeoLanding } from "../cacheTags";
import { cacheHeaders, taggedData } from "../detailLoader";
import { InitialVisiblePageTransition } from "../InitialVisiblePageTransition";
import { withSsrLoaderTimeout } from "../lib/ssrLoaderTimeout";
import { seoInputToMeta } from "../seoMeta";
import type { Route } from "./+types/bachata-this-weekend";

// /bachata-this-weekend-london: on-demand SSR + tagged ISR, same pattern and 7-day
// guide window as the weekday pages (one shared query key with the page).
export const loader = withSsrLoaderTimeout("bachata-weekend-loader", async function loaderImpl() {
  const qc = createServerQueryClient();

  // The London day this document was rendered on. It ships to the client and
  // pins the first render's window -- see BachataWeekday's serverTodayKey doc.
  // One helper: it derives that key, fills the cache via fetchQuery (NOT
  // prefetchQuery -- a transient RPC error must THROW out of the loader, so the
  // 500 carries no Vercel-Cache-Tag and cacheHeaders leaves it uncached rather
  // than edge-caching an empty listing for an hour; mirrors /festivals), and
  // reports how much of the pinned day is left.
  const { todayKey, edgeTtlBoundSeconds } = await loadSeoLandingDay(
    qc,
    SEO_LANDING_WINDOWS.guide,
  );

  // Cap how long the edge may serve THIS generation. Both `todayKey` and the
  // event window it opens are frozen at render time, while the default policy
  // keeps one generation servable for 25 hours -- so an unbounded document
  // rendered at 23:50 is still served at 00:50 listing yesterday's window. See
  // loadSeoLandingDay for why the key is derived above the fetch and the bound
  // below it; the two cannot swap places here.
  return taggedData({ dehydratedState: dehydrate(qc), todayKey }, stampSeoLanding(), {
    edgeTtlBoundSeconds,
  });
});

export const meta: Route.MetaFunction = () =>
  seoInputToMeta(weekendSeoInput());

// Edge-cache the SSR response + forward the loader's Vercel-Cache-Tag for
// on-demand purge on event/festival writes. Mirrors festivals.tsx.
export function headers({ loaderHeaders }: Route.HeadersArgs) {
  return cacheHeaders(loaderHeaders);
}

export default function BachataWeekendRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData.dehydratedState}>
      <InitialVisiblePageTransition>
        <BachataWeekend serverTodayKey={loaderData.todayKey} />
      </InitialVisiblePageTransition>
    </HydrationBoundary>
  );
}
export { sameUrlNoRevalidate as shouldRevalidate } from "../lib/sameUrlRevalidate";
