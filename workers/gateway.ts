// Cloudflare Workers only. The pure parts of workers/app.ts, kept free of
// `cloudflare:workers` and the React Router virtual build so vitest can load
// them (workers/gateway.test.ts).
import { applyHeaderRules } from "./redirects";

export type Props = { host: string; proto: string };
export type PurgeFn = (tags: string[]) => Promise<void>;

export const INTERNAL_ORIGIN = "https://cached-app.internal";

/** Requests that must never be answered from, or stored in, the cache. */
export function mustBypassCache(request: Request): boolean {
  if (request.method !== "GET" && request.method !== "HEAD") return true;
  if (request.headers.has("authorization")) return true;
  // Signed-in or session-bearing: any Supabase auth cookie (sb-<ref>-auth-token*).
  const cookie = request.headers.get("cookie") ?? "";
  return /(?:^|;\s*)sb-[^=]*auth/i.test(cookie);
}

/** The hostname and protocol the app sees. `?__host=<hostname>` overrides the
 *  host ONLY when the runtime var CF_HOST_OVERRIDE is "1" (a workers.dev test
 *  aid, unset in production); the param is always stripped from `url`. */
export function resolveHost(url: URL, hostOverride: string | undefined): Props {
  const param = url.searchParams.get("__host");
  if (hostOverride !== "1" || param === null) {
    return { host: url.host.toLowerCase(), proto: url.protocol.replace(":", "") };
  }
  url.searchParams.delete("__host");
  if (!/^[a-z0-9.-]+$/i.test(param)) return { host: url.host.toLowerCase(), proto: url.protocol.replace(":", "") };
  return { host: param.toLowerCase(), proto: "https" };
}

/** The internal request URL CachedApp is called with. The Workers Cache key has
 *  no hostname, and this site serves different pages per subdomain, so the
 *  host goes INTO the path: two hosts never share a key. */
export function cacheKeyUrl(host: string, url: URL): string {
  return `${INTERNAL_ORIGIN}/__h/${host}${url.pathname}${url.search}`;
}

/** Inverse of cacheKeyUrl inside CachedApp; null when the path is not ours. */
export function fromCacheKeyUrl(internal: string, { host, proto }: Props): URL | null {
  const inner = new URL(internal);
  const prefix = `/__h/${host}`;
  if (inner.pathname !== prefix && !inner.pathname.startsWith(prefix + "/")) return null;
  return new URL((inner.pathname.slice(prefix.length) || "/") + inner.search, `${proto}://${host}`);
}

/** Vercel header names -> Cloudflare ones, the vercel.json header rules, and
 *  "never cache" enforcement. Runs BEFORE the cache sees the response. */
export function toCloudflareCacheHeaders(res: Response, pathname: string): Response {
  const out = new Response(res.body, res);
  const h = out.headers;
  const vcdn = h.get("vercel-cdn-cache-control");
  if (vcdn !== null) {
    h.delete("vercel-cdn-cache-control");
    h.set("cloudflare-cdn-cache-control", vcdn);
  }
  const vtag = h.get("vercel-cache-tag");
  if (vtag !== null) {
    h.delete("vercel-cache-tag");
    h.set("cache-tag", vtag);
  }
  applyHeaderRules(pathname, h);
  const cc = (h.get("cache-control") ?? "").toLowerCase();
  const cdn = (h.get("cloudflare-cdn-cache-control") ?? "").toLowerCase();
  // A cookie-setting, private or no-store response is never stored, whatever
  // else it says. Without an explicit CDN directive nothing is stored either
  // (Vercel only edge-caches what the app opts in with s-maxage).
  if (
    h.has("set-cookie") ||
    /no-store|private/.test(cc) ||
    /no-store|private/.test(cdn) ||
    (!cdn && !/s-maxage/.test(cc))
  ) {
    h.set("cloudflare-cdn-cache-control", "no-store");
  }
  return out;
}

/** The request as the app must see it: the real (or overridden) hostname. */
export function appRequest(request: Request, url: URL, { host, proto }: Props): Request {
  const target = new URL(url.pathname + url.search, `${proto}://${host}`);
  const req = new Request(target, request);
  req.headers.set("host", host);
  req.headers.set("x-forwarded-host", host);
  req.headers.set("x-forwarded-proto", proto);
  return req;
}

type PurgeCache = { purge(o: { tags: string[] }): Promise<{ success: boolean; errors?: unknown }> };

/** ctx.cache.purge as the app's purge function: a missing cache or a failed
 *  (incl. rate-limited) purge THROWS, so /api/revalidate answers 502. */
export function makePurge(cache: PurgeCache | undefined): PurgeFn {
  return async (tags) => {
    if (!cache) throw new Error("Workers Cache is not enabled for this entrypoint");
    const r = await cache.purge({ tags });
    if (!r.success) throw new Error(`Workers Cache purge failed: ${JSON.stringify(r.errors ?? null)}`);
  };
}
