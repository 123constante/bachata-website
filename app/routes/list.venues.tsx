import type { LoaderFunctionArgs, MetaFunction } from "react-router";
import { useLoaderData } from "react-router";
import { buildSeoForRoute } from "@/lib/seo";
import { resolvePageCity } from "@/lib/pageCity";
import { stampSeoLanding } from "../cacheTags";
import { cacheHeaders, taggedData } from "../detailLoader";
import { withSsrLoaderTimeout } from "../lib/ssrLoaderTimeout";
import { loadVenuesRoute, VenuesRouteView, type VenuesRouteData } from "../components/VenuesRoute";
import { seoInputToMeta } from "../seoMeta";

// Framework route for /venues (site structure S4b-4b), London's one venues address, registered only
// behind VITE_ENABLE_PEOPLE_SSR. The page itself is components/VenuesRoute.tsx.
export const meta: MetaFunction = () => seoInputToMeta(buildSeoForRoute('venues', { cityDisplay: 'London' }));

export const loader = withSsrLoaderTimeout("venues-list-loader", async function loaderImpl(_args: LoaderFunctionArgs) {
  const { payload, edgeTtlBoundSeconds } = await loadVenuesRoute();
  return taggedData(payload, stampSeoLanding(), { edgeTtlBoundSeconds });
});

export function headers({ loaderHeaders }: { loaderHeaders: Headers }) {
  return cacheHeaders(loaderHeaders);
}

export default function VenuesListRoute() {
  return <VenuesRouteView data={useLoaderData() as VenuesRouteData} city={resolvePageCity(null)} path="/venues" />;
}
// The loader reads no query: ?area and ?date never need a new load.
export const shouldRevalidate = ({ currentUrl, nextUrl }: { currentUrl: URL; nextUrl: URL }) =>
  currentUrl.pathname !== nextUrl.pathname;
