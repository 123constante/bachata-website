import { useEffect, useState } from "react";
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  isRouteErrorResponse,
  redirect,
  useLoaderData,
  useMatches,
  useLocation,
  useRouteError,
  type LinksFunction,
  type MetaFunction,
} from "react-router";
// Hashed URL of the latin subset the body text actually renders with -- used
// by links() below to preload it (Inter is otherwise discovered only after the
// blocking stylesheet parses, guaranteeing a visible font swap on the h1).
import interLatinWoff2 from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
import { AppProviders, createQueryClient, getBrowserQueryClient, SeveralEmailsGate } from "@/App";
import { ScrollToTop } from "@/components/ScrollToTop";
import { CityProvider } from "@/contexts/CityContext";
import { SearchProvider } from "@/components/search/SearchProvider";
import { AppChrome } from "@/components/AppChrome";
import { reportClientErrorLazy } from "@/lib/reportClientErrorLazy";
import { homeServedOnRoot, noteHomeOnRoot } from "@/lib/homeOnRoot";
import { eventHostForwardUrl } from "./lib/eventHostForward";
import { installEventHostLinkForward } from "./lib/eventHostClientNav";
import { parseEventHost } from "./lib/eventSubdomain";
import { useStaleTabRefresh } from "./lib/staleTab";
import { shouldReloadOnRouteError, sessionStorageOrNull } from "./lib/routeErrorReload";

import { NavigationSplash } from "./NavigationSplash";
import { useNonce } from "./nonce";
import { useSkewCookieScript } from "./skewCookie";
import { STYLESHEET_RELOAD_SCRIPT } from "./lib/skewAssetUrl";
import "@/index.css";
import "@fontsource-variable/inter";

// Preload the Inter latin woff2 (~48KB, font-display:swap via @fontsource).
// unicode-range means latin is the only subset English content fetches, so one
// preload covers the real render path; other subsets stay lazy.
export const links: LinksFunction = () => [
  {
    rel: "preload",
    as: "font",
    type: "font/woff2",
    href: interLatinWoff2,
    crossOrigin: "anonymous",
  },
];

// The root ErrorBoundary's 404 (the only meta() that runs with `error`).
const NOT_FOUND_META = [{ title: "Page not found | Bachata Calendar" }, { name: "robots", content: "noindex" }];

// Site-wide SEO defaults. A leaf route's meta() REPLACES this (RR7 leaf-wins),
// so detail routes emit their own full set; everything else inherits these.
export const meta: MetaFunction = ({ error }) => isRouteErrorResponse(error) && error.status === 404 ? NOT_FOUND_META : [
  { title: "Bachata London — Events, Classes & Parties Calendar" },
  {
    name: "description",
    content:
      "Classes, socials and festivals for London's Bachata dance community. Find your next dance.",
  },
  { property: "og:type", content: "website" },
  { property: "og:site_name", content: "Bachata Calendar" },
  { property: "og:title", content: "Bachata London — Events, Classes & Parties Calendar" },
  {
    property: "og:description",
    content: "Classes, socials and festivals for London's Bachata dance community.",
  },
  { property: "og:image", content: "https://www.bachatacalendar.co.uk/og-image.jpg" },
  { name: "twitter:card", content: "summary_large_image" },
];

// Static <head> content lifted verbatim from index.html (charset/viewport/
// favicons/manifest/theme-color/preconnects). <Meta/> + <Links/> render the
// route-managed tags after these defaults.
export function Layout({ children }: { children: React.ReactNode }) {
  // Per-request CSP nonce (server); undefined on the client (see app/nonce.ts).
  const nonce = useNonce();
  const skewScript = useSkewCookieScript();
  const { pathname } = useLocation();
  // Boot watchdog (app/bootWatchdog.ts, rides in skewScript): hydration
  // reached, so cancel its reload and clear its once-per-tab key.
  useEffect(() => {
    window.__bcBoot?.();
  }, []);
  return (
    <html lang="en">
      <head>
        <meta charSet="UTF-8" />
        {/* Skew cookie first (see app/skewCookie.ts), then the stylesheet
            reload listener. Client hydration keeps the SSR text. */}
        <script
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: skewScript + STYLESHEET_RELOAD_SCRIPT }}
        />
        {/* interactive-widget: on Android the keyboard shrinks the page, so fixed
            bottoms and dvh sit above it; src/lib/keyboard/keyboardSafe.ts covers
            the browsers that overlay it instead (iOS Safari, in-app tabs). */}
        <meta name="viewport" content="width=device-width, initial-scale=1.0, interactive-widget=resizes-content" />
        {/* No hardcoded canonical here: it would self-canonicalize every route to
            the homepage AND duplicate the per-page canonical that detail routes
            emit via meta(). Routes own their canonical; the client useSeo effect
            still sets one for catchall pages, and bots get theirs from middleware. */}
        {/* No fonts.googleapis/gstatic preconnects: Inter is self-hosted
            (bundled + preloaded via links()), and the only Google-Fonts user is
            the DECORATIVE loader that runs at window.load (entry.client) --
            warming those connections during the critical path spent two mobile
            TLS handshakes on fonts nothing above the fold waits for. */}
        <link rel="preconnect" href="https://stsdtacfauprzrdebmzg.supabase.co" />
        {/* Basemap tiles -- ONE host. The previous provider sharded over {s}=a-d
            and needed a preconnect each; Esri serves every tile from one origin.
            NO crossOrigin: L.tileLayer sets no crossOrigin option, so tiles load
            as non-CORS <img>. An anonymous-CORS preconnect keys a DIFFERENT
            socket pool, so the warmed connection is never reused and the tile
            still pays a cold handshake -- the preconnect costs one and saves
            none. The old four CARTO links carried the same attribute, so the
            ~3.2s resourceLoadDelay once credited to them wants re-measuring
            before it is quoted again.

            THIS HOST IS NO LONGER THE DEFAULT PATH -- and it is not a dead
            hint either. The default basemap is vector (see vectorBasemap.ts),
            which never touches server.arcgisonline.com: it fetches
            basemapstyles-api.arcgis.com, basemaps-api.arcgis.com and
            cdn.arcgis.com. TWO states reach the raster pair now. A build with
            no VITE_ARCGIS_API_KEY, and -- since hasWebgl2() joined the branch
            in EventMap.tsx -- every visitor whose browser cannot run MapLibre
            at all: iOS < 15, older Android WebViews, GPU-blocklisted Chrome.
            The sentence struck here said this hint "warms a socket nothing
            uses" on a correctly configured deploy. That is now false for a
            whole device class, and it was the half of the argument the
            keep/remove decision leaned on. KEPT, as before, and now for a
            first-order reason rather than on caution alone. Retune the whole
            block at once, with numbers.

            The three vector hosts deliberately get NO hint yet, and that is a
            decision rather than an oversight. They would need the OPPOSITE
            keying -- MapLibre fetches all three with CORS `fetch`, so they need
            `crossOrigin`, the very attribute the paragraph above explains is
            wrong for the raster tiles -- and three more warmed sockets on every
            page load, including /faq and the landing pages, which never mount a
            map. Whether that trade pays is a browser measurement nobody has
            taken. Queued with the rest of the map tone work; do not add them on
            the strength of it sounding obviously right, which is exactly how
            the CARTO links above earned their retraction. */}
        <link rel="preconnect" href="https://server.arcgisonline.com" />
        <link rel="icon" type="image/x-icon" href="/favicon.ico" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        {/* The admin flyer inbox installs as its own app, to be a share target; every other page keeps the site's. */}
        <link rel="manifest" href={/^\/account\/flyer-inbox(?:\/|$)/.test(pathname) ? "/flyer-inbox.webmanifest" : "/site.webmanifest"} />
        <meta name="theme-color" content="#141519" />
        <meta property="og:locale" content="en_GB" />
        <meta property="fb:app_id" content="940936962157954" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <Scripts nonce={nonce} />
        {/* Deliberately NO <ScrollRestoration/>: the app keeps its existing
            ScrollToTop + history.scrollRestoration='manual' regime (set in
            entry.client). Two scroll managers fight. */}
      </body>
    </html>
  );
}

// RR7 root ErrorBoundary. Catches what the class boundaries CANNOT: loader/SSR
// throws (e.g. the intentional fetchQuery gate in routes/home.tsx) and render
// errors that escape a page's own boundary. Without this, RR7 renders its
// unstyled built-in error page. Rendered inside <Layout/> by the framework, so
// it must NOT depend on AppProviders/loader data — those may be exactly what
// failed. Server-side capture is handled by entry.server's handleError; this
// effect covers the client (hydration/navigation) case only.
export function ErrorBoundary() {
  const error = useRouteError();

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Reload once on a transient 502/503/504 (guard: ./lib/routeErrorReload.ts).
    if (isRouteErrorResponse(error) && shouldReloadOnRouteError(error.status, window.location.pathname, sessionStorageOrNull())) {
      window.location.reload();
      return;
    }
    // 404-style route responses are expected, not errors worth reporting.
    if (isRouteErrorResponse(error) && error.status < 500) return;
    // Raw, not wrapped: the reporter describes a 5xx route response itself.
    reportClientErrorLazy(error);
  }, [error]);

  // 410 is a taken-down event: app/lib/hiddenEventResponse, status decided by
  // eventPageSeoPolicy.hiddenEventStatus. The copy is inlined, not imported
  // from that module: importing it here put the policy in a shared chunk and
  // cost every landing page one extra first-load request (perf-budgets pin).
  const isGone = isRouteErrorResponse(error) && error.status === 410;
  const isNotFound = isGone || (isRouteErrorResponse(error) && error.status === 404);
  const heading = isGone ? "This event has been taken down" : isNotFound ? "Page not found" : "Something went wrong";
  const body = isGone
    ? "The organiser has removed this event from Bachata Calendar. Have a look at what else is on."
    : isNotFound
      ? "We couldn't find that page. It may have moved or been removed."
      : "This page ran into an unexpected error. Try again, or head back to the calendar.";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 pt-[84px] text-center">
      <div className="text-5xl">{isNotFound ? "🔍" : "🥲"}</div>
      <h1 className="text-2xl font-bold text-foreground">{heading}</h1>
      <p className="max-w-sm text-muted-foreground">{body}</p>
      <a
        href="/"
        className="mt-2 rounded-full bg-primary px-8 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 active:scale-95"
      >
        Back to the calendar
      </a>
    </div>
  );
}

// Event subdomain hosts (<label>.bachatacalendar.co.uk) only serve their own
// /event/<label>; every other path forwards to www, flag on or off. Returns
// null for all other hosts (www, apex, *.vercel.app), so nothing changes there.
export function loader({ request }: { request: Request }) {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host;
  const target = eventHostForwardUrl(host, url.pathname, url.search);
  if (target) throw redirect(target, 302);
  // HOME_ON_ROOT: tell the client "/" is the home page here (CityProvider's first
  // render, routes/index.tsx clientLoader). Off, or on an event host: null as before.
  // Same function as routes/index.tsx's loader, so its clientLoader agrees.
  if (homeServedOnRoot() && parseEventHost(host).kind === "none") return { homeOnRoot: true as const };
  return null;
}

// The host never changes inside one page load, so the root loader only needs to
// run on the document request. Without this, every client navigation (even to
// loader-less routes) would make an extra .data request (Vercel request cap).
export function shouldRevalidate() {
  return false;
}

export default function Root() {
  // Phase-2 invariant: getBrowserQueryClient() THROWS on the server, so a
  // server render mints a fresh per-request client; the browser reuses the
  // shared singleton. useState initializer runs once per mount.
  const [queryClient] = useState(() =>
    typeof window === "undefined" ? createQueryClient() : getBrowserQueryClient(),
  );
  const homeOnRoot = useLoaderData<typeof loader>()?.homeOnRoot === true;
  if (typeof window !== "undefined") noteHomeOnRoot(homeOnRoot);
  // Read HERE, not in the home route: that route can hydrate after CityProvider's effect has already asked.
  const checkedCitySlug =
    useMatches()
      .map((m) => (m.data as { checkedCitySlug?: string } | null | undefined)?.checkedCitySlug)
      .find(Boolean) ?? null;

  // Event subdomains: in-site links must leave for www (the root loader's 302
  // never runs on client navs, shouldRevalidate is false). Click capture covers
  // <Link>s; the pathname effect covers programmatic navigate().
  useEffect(() => {
    if (parseEventHost(window.location.host).kind === "none") return;
    return installEventHostLinkForward(window.location.host);
  }, []);
  useStaleTabRefresh();
  // A Stripe hold was given back (ticketCheckoutApi): re-read every ticket list. Cancel first,
  // or a first read already in flight (old stock) is what invalidate would hand back.
  useEffect(() => {
    const lists = { queryKey: ["public-ticket-types"] };
    const reread = () => void queryClient.cancelQueries(lists).then(() => queryClient.invalidateQueries(lists));
    window.addEventListener("bc:hold-released", reread);
    return () => window.removeEventListener("bc:hold-released", reread);
  }, [queryClient]);
  const { pathname, search } = useLocation();
  useEffect(() => {
    const to = eventHostForwardUrl(window.location.host, pathname, search);
    if (to) window.location.replace(to);
  }, [pathname, search]);

  // Error reporter: dynamic import on idle after the first commit, never on the
  // first-load path (tests/clientErrorReporterLazy.test.ts). Scheduled HERE, not
  // in entry.client: root already holds the loader and Vite's preload helper,
  // while giving entry.client an edge into that graph moved shared modules into
  // a new first-load chunk when tried (+1 request on every route, chunk ratchet).
  // Kept terse because every byte here is first-load on every route; the timer
  // covers iOS Safari < 16.4, which has no rIC. With no args the loader installs.
  useEffect(() => {
    if ("requestIdleCallback" in window) requestIdleCallback(() => reportClientErrorLazy());
    else setTimeout(reportClientErrorLazy, 3000); // no args: installs
  }, []);

  // Every text field stays visible above the phone keyboard (one site-wide rule,
  // src/lib/keyboard/keyboardSafe.ts). Loaded on idle, off the first-load path:
  // static, it put ~1.5 KB gz on every route (perf-budgets.json, dancer-app over).
  useEffect(() => {
    let off: (() => void) | undefined;
    let gone = false;
    const load = () =>
      void import("@/lib/keyboard/keyboardSafe").then((m) => {
        if (!gone) off = m.installKeyboardSafe();
      });
    if ("requestIdleCallback" in window) requestIdleCallback(load);
    else setTimeout(load, 1000);
    return () => {
      gone = true;
      off?.();
    };
  }, []);

  // AppShell minus BrowserRouter — the framework router provides the routing
  // context. AppChrome renders <Outlet/> in its <main> in place of the legacy
  // lazy <AnimatedRoutes/>.
  return (
    <AppProviders client={queryClient}>
      <ScrollToTop />
      <SeveralEmailsGate />
      {/* Pending-navigation feedback. Must sit INSIDE the router context
          (useNavigation) but outside AppChrome so it overlays the whole
          document, header and bottom nav included. */}
      <NavigationSplash />
      <CityProvider homeOnRoot={homeOnRoot} checkedCitySlug={checkedCitySlug}>
        <SearchProvider>
          <AppChrome>
            <Outlet />
          </AppChrome>
        </SearchProvider>
      </CityProvider>
    </AppProviders>
  );
}
