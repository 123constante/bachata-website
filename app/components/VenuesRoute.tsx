import { dehydrate, HydrationBoundary, type DehydratedState } from "@tanstack/react-query";
import { createServerQueryClient } from "@/App";
import { rowsForCity } from "@/components/listing/EmptyCityNote";
import { buildBreadcrumbs, renderBreadcrumbListJsonLd } from "@/lib/breadcrumbs";
import { renderVenueListJsonLd } from "@/lib/buildVenueListJsonLd";
import { formatKeyDayLabel, LONDON_TZ, pinDayAndBound } from "@/lib/londonDate";
import type { PageCity } from "@/lib/pageCity";
import { SITE_ORIGIN } from "@/lib/seo";
import { ABOUT_LONDON, upcomingRows, venueFaces, venuesInScreenOrder, walkLine } from "@/modules/venues-list/venueFaces";
import Venues from "@/pages/Venues";
import type { PublicVenueListItem } from "@/services/venuePublicService";
import { InitialVisiblePageTransition } from "../InitialVisiblePageTransition";
import { loadVenueRows } from "../lib/peopleListRows.places";
import { useHydrated } from "./ServerPeopleList";
import "@/modules/venues-list/venues.css";

// Shared by /venues (London) and /city/:slug/venues. The real screen says "Tonight" and "Today", which a
// cached page must not, so the server sends plain cards with full dates and the screen takes over after
// hydration. The rows travel under the screen's own query key, so it shows them at once.
export type VenuesRouteData = { dehydratedState: DehydratedState; today: string };

export async function loadVenuesRoute(): Promise<{ payload: VenuesRouteData; rows: PublicVenueListItem[]; edgeTtlBoundSeconds: number }> {
  const rows = await loadVenueRows();
  const qc = createServerQueryClient();
  // Failed or empty: nothing is handed over, so the screen loads the list itself and can say it failed.
  if (rows && rows.length > 0) qc.setQueryData(["venues-directory"], rows);
  const { dayKey, boundSeconds } = pinDayAndBound(LONDON_TZ);
  return {
    payload: { dehydratedState: dehydrate(qc), today: dayKey },
    rows: rows ?? [],
    // The dates are true until London midnight; a list that failed to load must not stay cached.
    edgeTtlBoundSeconds: rows && rows.length > 0 ? boundSeconds : Math.min(boundSeconds, 60),
  };
}

export function VenuesRouteView({ data, city, path }: { data: VenuesRouteData; city: PageCity; path: string }) {
  const hydrated = useHydrated();
  const { dehydratedState, today } = data;
  const rows = (dehydratedState.queries[0]?.state.data ?? []) as PublicVenueListItem[];
  const venues = venuesInScreenOrder(venueFaces(rowsForCity(rows, city), today), today);
  const itemList = renderVenueListJsonLd(venues, SITE_ORIGIN);
  const crumbs = renderBreadcrumbListJsonLd({ crumbs: buildBreadcrumbs("venues"), origin: SITE_ORIGIN, currentUrl: `${SITE_ORIGIN}${path}` });
  return (
    <HydrationBoundary state={dehydratedState}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: crumbs }} />
      {itemList && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: itemList }} />}
      <InitialVisiblePageTransition>
        {hydrated ? (
          <Venues />
        ) : (
          <div className="vl vl-page">
            <main className="vl-wrap">
              <h1 className="vl-h1">Bachata venues in {city.name}</h1>
              {venues.map((v, i) => (
                <a key={v.key} href={v.href} className="vl-card">
                  {v.photo && (
                    <span className="ph">
                      <img src={v.photo} alt={v.name} loading={i < 2 ? "eager" : "lazy"} decoding="async" />
                    </span>
                  )}
                  <span className="bd">
                    <b className="nm">{v.name}</b>
                    {upcomingRows([v], today).map(({ e }) => (
                      <span key={e.date} className="ev">
                        {`${formatKeyDayLabel(e.date)}${e.time ? `, ${e.time}` : ""}: ${e.name || "Upcoming event"}`}
                      </span>
                    ))}
                    {walkLine(v) && <span className="wk">{walkLine(v)}</span>}
                  </span>
                </a>
              ))}
              {city.isLondon && <p className="vl-about">{ABOUT_LONDON}</p>}
            </main>
          </div>
        )}
      </InitialVisiblePageTransition>
    </HydrationBoundary>
  );
}
