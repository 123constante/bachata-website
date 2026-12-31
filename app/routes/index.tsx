import { useContext } from "react";
import { data as routerData, redirect, UNSAFE_RouteContext } from "react-router";
import { resolvePublicEventRef } from "@/lib/seo/resolvePublicEventRef";
import { resolvePublicOrganiserRef } from "@/lib/seo/resolvePublicOrganiserRef";
import { HOME_ROOT_CITY_SLUG, homeOnRootOnClient, homeServedOnRoot } from "@/lib/homeOnRoot";
import { OpenSavedCity } from "@/modules/city-switch/openSavedCity";
import { loadNearbyHome, NearbyPage } from "@/pages/Index";
import { InitialVisiblePageTransition } from "../InitialVisiblePageTransition";
import { isSubdomainLabel, parseEventHost } from "../lib/eventSubdomain";
import { organiserHostServable, organiserSubdomainOrigin } from "../lib/organiserSubdomain";
import EventRoute, { headers as eventHeaders, loader as eventLoader, meta as eventMeta } from "./event";
import OrganiserRoute, { loader as organiserLoader, meta as organiserMeta } from "./organiser";
import HomeRoute, { headers as homeHeaders, loader as homeLoader, meta as homeMeta } from "./home";

// Bare "/" has no content of its own — the homepage is /city/london-gb. Redirect
// on the SERVER (loader) so the root NEVER depends on client JS.
//
// Before this route, "/" fell through to the client-gated catchall
// (app/routes/catchall.tsx renders null on the server, then <AnimatedRoutes/>
// after hydration), whose only output for "/" was a client-side <Navigate>. When
// hydration bailed (the site-wide React #421, now fixed) OR the client bundle
// failed to load (stale chunk after a deploy), that navigate never ran and the
// root served a blank page. A loader redirect removes that whole failure class:
// the edge/server answers "/" with a 307 to /city/london-gb (an on-demand SSR +
// tagged-ISR route, edge-cached and purged via the home-feed tag), with zero
// reliance on the client.
//
// While HOME_ON_ROOT and LONDON_301 are both off this is a 307 to /city/london-gb. With either on, "/" renders the home itself (no redirect) and, with both on, /city/london-gb 301s back here (app/routes/home.tsx).
//
// 307 (temporary) so it is not hard-cached by browsers — keeps future geo /
// last-city root routing possible without fighting a cached permanent redirect.
//
// EXCEPT on an event subdomain (<label>.bachatacalendar.co.uk): there "/" IS the
// event page. vercel.json rewrites do not change the path React Router sees, so
// this route runs the /event loader with params.id = <label> (flag / test-label
// gate and www fallbacks live in that loader).
//
// ORGANISER sub-address (flag ORGANISER_SUBDOMAIN_LINKS / test labels): the label is
// resolved as an EVENT first, unchanged. Only when no event answers does it try an
// organiser. Flag off and label not listed = this block is skipped entirely.
function withOrganiserLabel(res: unknown, label: string): unknown {
  const r = res as { type?: string; data?: object; init?: ResponseInit | null } | null;
  if (r && r.type === "DataWithResponseInit") {
    return routerData({ ...(r.data as object), organiserLabel: label }, r.init ?? undefined);
  }
  return { ...(res as object), organiserLabel: label };
}

// HOME_ON_ROOT (src/lib/homeOnRoot.ts, default OFF): "/" off an event host IS the
// London home page -- the /city/:slug loader with slug london-gb, so the same
// payload, cache tags (home-feed,city-london-gb) and empty-feed gate. Its data
// carries citySlug and nothing else here does: that is how headers/meta/the
// component below tell home data from event/organiser data.
function isHomeData(d: unknown): d is { citySlug: string } {
  return !!d && typeof d === "object" && "citySlug" in d && "seoEventLinks" in d && !("organiserLabel" in d);
}

export async function loader(args: { request: Request; context?: unknown }) {
  const url = new URL(args.request.url);
  const host = args.request.headers.get("x-forwarded-host") ?? args.request.headers.get("host") ?? url.host;
  const info = parseEventHost(host);
  if (info.kind === "event" && organiserHostServable(info.label)) {
    const event = await resolvePublicEventRef(info.label, "throw");
    if (!event?.id) {
      const org = await resolvePublicOrganiserRef(info.label, "throw");
      if (org?.id && org.slug) {
        // Old slug -> the current sub-address, one hop.
        if (org.slug !== info.label) {
          throw redirect(
            isSubdomainLabel(org.slug)
              ? `${organiserSubdomainOrigin(org.slug)}/`
              : `https://www.bachatacalendar.co.uk/organisers/${org.slug}`,
            301,
          );
        }
        const res = await organiserLoader({ ...args, params: { id: info.label } } as unknown as Parameters<
          typeof organiserLoader
        >[0]);
        return withOrganiserLabel(res, info.label);
      }
    }
  }
  if (info.kind !== "none") {
    return eventLoader({ ...args, params: { id: info.label } } as unknown as Parameters<typeof eventLoader>[0]);
  }
  // homeServedOnRoot, not homeOnRootEnabled: with LONDON_301 on, "/" must never 307
  // back to /city/london-gb (a cached 301 there would loop).
  if (homeServedOnRoot()) {
    return homeLoader({ ...args, params: { slug: HOME_ROOT_CITY_SLUG } } as unknown as Parameters<
      typeof homeLoader
    >[0]);
  }
  // Keep the query string (utm_*, etc.): the old vercel.json rule did.
  throw redirect(`/city/london-gb${url.search}`, 307);
}

// Client-side navigation to "/": on www (header logo, Link to="/") the server
// loader would 307 to the city page, so redirect here too (a null would render
// a blank page). On an event host, fetch the event page from the server.
export async function clientLoader({
  request,
  serverLoader,
}: {
  request: Request;
  serverLoader: () => Promise<unknown>;
}) {
  if (parseEventHost(window.location.host).kind !== "none") return serverLoader();
  // Switch on (root loader said so): "/" is the home page -- fetch it, no redirect.
  if (homeOnRootOnClient()) return serverLoader();
  // Search comes from the TARGET request: window.location is still the page being left.
  throw redirect(`/city/london-gb${new URL(request.url).search}`);
}

export function headers(args: { loaderHeaders: Headers }) {
  // headers() gets no loader data; home's loader marks its response by its tag
  // (home-feed,...) or its degraded marker, neither of which an event emits.
  const h = args.loaderHeaders;
  if (h.get("X-Home-Degraded") || (h.get("Vercel-Cache-Tag") ?? "").split(",").includes("home-feed")) {
    return homeHeaders(args as unknown as Parameters<typeof homeHeaders>[0]);
  }
  return eventHeaders(args as unknown as Parameters<typeof eventHeaders>[0]);
}

export function meta(args: { data?: unknown }) {
  if (isHomeData(args.data)) {
    return homeMeta({ ...args, params: { slug: args.data.citySlug } } as unknown as Parameters<typeof homeMeta>[0]);
  }
  if (args.data && typeof args.data === "object" && "organiserLabel" in args.data) {
    return organiserMeta(args as unknown as Parameters<typeof organiserMeta>[0]);
  }
  return args.data ? eventMeta(args as unknown as Parameters<typeof eventMeta>[0]) : [];
}

// useParams() in the organiser page reads :id from the route match; "/" has none, so
// hand it the label by REPLACING the last match with a copy carrying params.id. Do NOT
// append a match with a new route id: the framework plugin wraps every route default
// export in withComponentProps, which ignores props and reads useLoaderData() as
// state.loaderData[<route id of the LAST match>]; a new id has no loader data, so the
// organiser page got undefined and rendered "Organiser not found".
export function OrganiserOnSubdomain(props: { loaderData: { organiserLabel: string } }) {
  const ctx = useContext(UNSAFE_RouteContext);
  const label = props.loaderData.organiserLabel;
  const last = ctx.matches[ctx.matches.length - 1];
  const match = { ...last, params: { ...last.params, id: label } };
  return (
    <UNSAFE_RouteContext.Provider value={{ ...ctx, matches: [...ctx.matches.slice(0, -1), match as never] }}>
      <OrganiserRoute
        {...(props as unknown as Parameters<typeof OrganiserRoute>[0])}
        params={{ id: label } as never}
      />
    </UNSAFE_RouteContext.Provider>
  );
}

// Renders on an event host, or on www with HOME_ON_ROOT on (else the loader redirected first).
export default function RootIndex(props: { loaderData?: unknown }) {
  if (!props.loaderData) return null;
  if (isHomeData(props.loaderData)) {
    return (
      <>
        <OpenSavedCity
          load={() => loadNearbyHome()}
          nearby={(found) => (
            <InitialVisiblePageTransition>
              <NearbyPage {...found} />
            </InitialVisiblePageTransition>
          )}
        >
          <HomeRoute {...(props as unknown as Parameters<typeof HomeRoute>[0])} />
        </OpenSavedCity>
      </>
    );
  }
  if (typeof props.loaderData === "object" && "organiserLabel" in props.loaderData) {
    return <OrganiserOnSubdomain loaderData={props.loaderData as { organiserLabel: string }} />;
  }
  return <EventRoute {...(props as unknown as Parameters<typeof EventRoute>[0])} />;
}

export { sameUrlNoRevalidate as shouldRevalidate } from "../lib/sameUrlRevalidate";
