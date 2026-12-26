import { authHopSearch } from "@/lib/entryReferrer";
import { EVENT_SUBDOMAIN_DOMAIN, parseEventHost, parseNightPath } from "./eventSubdomain";

// Event subdomain hosts only serve their own event: "/" and "/<night>" (served by
// the app, routes/index.tsx + routes/event-night.tsx). Every OTHER path on such a
// host is forwarded to the same path on www. Pure: the root loader calls it with
// the request host + URL.

const EXEMPT_PREFIXES = ["/assets/", "/api/", "/_vercel/"];
const THANKS_RE = /^\/tickets\/thanks\/?$/;
const STATIC_FILE_RE = /\.(?:png|jpe?g|ico|svg|webp|avif|gif|woff2?|webmanifest|txt|xml|js|css|map)$/i;

/** www URL to 302 to, or null when the request must be served as is. */
export function eventHostForwardUrl(
  rawHost: string | null | undefined,
  pathname: string,
  search: string = "",
): string | null {
  const host = parseEventHost(rawHost);
  if (host.kind === "none") return null;
  if (pathname === "/" || parseNightPath(pathname)) return null;
  // Ticket checkout started here returns here (P254): the order id sits in this
  // origin's sessionStorage, so the thank-you page must be served on this host.
  if (THANKS_RE.test(pathname)) return null;
  if (EXEMPT_PREFIXES.some((p) => pathname.startsWith(p))) return null;
  if (STATIC_FILE_RE.test(pathname)) return null;
  // React Router single-fetch data requests (/x.data, /_root.data): never forward,
  // a redirect here would send the browser to a www .data URL.
  if (pathname.endsWith(".data")) return null;
  return `https://www.${EVENT_SUBDOMAIN_DOMAIN}${pathname}${authHopSearch(pathname, search)}`;
}
