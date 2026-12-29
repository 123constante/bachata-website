import type { LoaderFunctionArgs, MetaFunction } from "react-router";
import { redirect, useLoaderData, useParams } from "react-router";
import { rowsForCity } from "@/components/listing/EmptyCityNote";
import { isRealCitySlug } from "@/lib/cityValidity";
import { resolvePageCity } from "@/lib/pageCity";
import { buildSeoForRoute } from "@/lib/seo";
import { venueFaces } from "@/modules/venues-list/venueFaces";
import { stampSeoLanding } from "../cacheTags";
import { taggedData } from "../detailLoader";
import { withSsrLoaderTimeout } from "../lib/ssrLoaderTimeout";
import { loadVenuesRoute, VenuesRouteView, type VenuesRouteData } from "../components/VenuesRoute";
import { seoInputToMeta } from "../seoMeta";

// Framework route for /city/:slug/venues. London answers 301 to /venues, query kept. Any other city is
// titled and canonicalled as itself, by the same name the screen shows (resolvePageCity). A slug that is
// not a switched-on city keeps the 404 status the catchall gave it, and is noindex.
type LoaderData = VenuesRouteData & { hasStations: boolean; indexable: boolean };

const readRealCity = withSsrLoaderTimeout("city-venues-city-read", isRealCitySlug, 3_000);

export const meta: MetaFunction = ({ params, data }) => {
  const city = resolvePageCity(params?.slug);
  const d = data as LoaderData | undefined;
  return seoInputToMeta(buildSeoForRoute("venues", {
    cityDisplay: city.name,
    entitySlug: city.slug && encodeURIComponent(city.slug),
    hasStations: d?.hasStations,
    noindex: !d?.indexable,
  }));
};

export const loader = withSsrLoaderTimeout("city-venues-loader", async function loaderImpl({ params, request }: LoaderFunctionArgs) {
  const city = resolvePageCity(params.slug);
  if (city.isLondon) throw redirect(`/venues${new URL(request.url).search}`, 301);
  const [real, list] = await Promise.all([
    readRealCity(city.querySlug).catch((error) => {
      console.error("[city.venues] city read failed", error);
      return null;
    }),
    loadVenuesRoute(),
  ]);
  const hasStations = venueFaces(rowsForCity(list.rows, city), list.payload.today).some((v) => v.station);
  const answer = taggedData<LoaderData>({ ...list.payload, hasStations, indexable: real === true }, stampSeoLanding(), {
    // A failed city read must not hold a noindex at the edge for the usual hour.
    edgeTtlBoundSeconds: real === null ? Math.min(list.edgeTtlBoundSeconds, 60) : list.edgeTtlBoundSeconds,
  });
  if (real === false) answer.init = { ...answer.init, status: 404 };
  return answer;
});

export default function CityVenuesRoute() {
  const city = resolvePageCity(useParams().slug);
  return <VenuesRouteView data={useLoaderData() as LoaderData} city={city} path={`/city/${city.slug}/venues`} />;
}

export { headers, shouldRevalidate } from "./list.venues";
