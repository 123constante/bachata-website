// The visitor's city guess (cities S3, P920). Cloudflare knows it per request
// (request.cf); the page reads it back from the navigation's Server-Timing
// entry. Set ONLY by the uncached gateway, so one visitor's guess never enters
// the shared cache. Crawlers are never guessed.
import { isbot } from "isbot";

type Cf = { country?: unknown; city?: unknown; latitude?: unknown; longitude?: unknown };

// Crawlers isbot lets through.
const CRAWLER = /google-inspectiontool|googleother|mediapartners|bingpreview|slurp|whatsapp/i;
export const CHECK_PATH = "/guess-check";

/** `geo;desc="..."` or null. desc is URI-encoded JSON: header values must be ASCII. */
export function geoServerTiming(cf: Cf | undefined, userAgent: string | null): string | null {
  if (!cf || !userAgent || isbot(userAgent) || CRAWLER.test(userAgent)) return null;
  const lat = Number(cf.latitude ?? NaN);
  const lng = Number(cf.longitude ?? NaN);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const desc = { country: String(cf.country ?? ""), city: String(cf.city ?? ""), lat, lng };
  return `geo;desc="${encodeURIComponent(JSON.stringify(desc))}"`;
}

/** Adds the guess to the home page and the check page; everything else is untouched. */
export function withGeo(request: Request, res: Response): Response {
  const { pathname } = new URL(request.url);
  if (request.method !== "GET" || (pathname !== "/" && pathname !== CHECK_PATH)) return res;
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

/** Temporary page to prove on a real iPhone that Safari can read the guess. */
export function checkPage(): Response {
  const html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Guess check</title><body style="font:18px system-ui;padding:16px"><p id="out">Reading...</p>
<script>
var n = performance.getEntriesByType("navigation")[0];
var g = n && n.serverTiming && Array.prototype.find.call(n.serverTiming, function (e) { return e.name === "geo"; });
var text = "No guess arrived.";
if (g) { var d = JSON.parse(decodeURIComponent(g.description)); text = "Guess arrived: " + d.city + ", " + d.country + " (" + d.lat + ", " + d.lng + ")"; }
document.getElementById("out").textContent = text;
</script>`;
  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" },
  });
}
