// The visitor's city guess (cities S3, P920). Cloudflare knows it per request
// (request.cf); the page reads it back from the navigation's Server-Timing
// entry. Set ONLY by the uncached gateway, so one visitor's guess never enters
// the shared cache. Crawlers are never guessed.
import { isbot } from "isbot";

type Cf = { country?: unknown; city?: unknown; latitude?: unknown; longitude?: unknown };

// Crawlers isbot lets through.
const CRAWLER = /google-inspectiontool|googleother|mediapartners|bingpreview|slurp|whatsapp/i;

/** `geo;desc="..."` or null. desc is URI-encoded JSON: header values must be ASCII. */
export function geoServerTiming(cf: Cf | undefined, userAgent: string | null): string | null {
  if (!cf || !userAgent || isbot(userAgent) || CRAWLER.test(userAgent)) return null;
  const lat = Number(cf.latitude ?? NaN);
  const lng = Number(cf.longitude ?? NaN);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const desc = { country: String(cf.country ?? ""), city: String(cf.city ?? ""), lat, lng };
  return `geo;desc="${encodeURIComponent(JSON.stringify(desc))}"`;
}

/** Adds the guess to the home page; everything else is untouched. */
export function withGeo(request: Request, res: Response): Response {
  const { pathname } = new URL(request.url);
  if (request.method !== "GET" || pathname !== "/") return res;
  const cf = (request as Request & { cf?: Cf }).cf;
  const value = geoServerTiming(cf, request.headers.get("user-agent"));
  if (!value) return res;
  const out = new Response(res.body, res);
  out.headers.append("Server-Timing", value);
  // A response carrying one visitor's position is for that visitor only.
  if (!out.headers.get("cache-control")?.includes("no-store")) {
    out.headers.set("cache-control", "private, max-age=0, must-revalidate");
  }
  out.headers.set("cloudflare-cdn-cache-control", "no-store");
  out.headers.delete("cache-tag");
  return out;
}
