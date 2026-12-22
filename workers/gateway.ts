// Cloudflare Workers only. The pure parts of workers/app.ts, kept free of
// `cloudflare:workers` and the React Router virtual build so vitest can load
// them (tests/cfWorkersGateway.test.ts).
import { HSTS_HEADER, HSTS_VALUE, applyHeaderRules } from "./redirects";

export type Props = { host: string; proto: string };
export type PurgeFn = (tags: string[]) => Promise<void>;

const INTERNAL_ORIGIN = "https://cached-app.internal";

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

/** What Vercel sends when the app or middleware set no Cache-Control. */
export const DEFAULT_CACHE_CONTROL = "public, max-age=0, must-revalidate";

/** Vercel header names -> Cloudflare ones, the vercel.json header rules, and
 *  "never cache" enforcement. Runs BEFORE the cache sees the response. With
 *  `defaultCacheControl` (app and middleware answers) a response with no
 *  Cache-Control gets Vercel's default; an existing value is never replaced,
 *  and the default never makes a response storable (no CDN directive). */
export function toCloudflareCacheHeaders(
  res: Response,
  pathname: string,
  { defaultCacheControl = false }: { defaultCacheControl?: boolean } = {},
): Response {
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
  if (defaultCacheControl && !h.has("cache-control")) h.set("cache-control", DEFAULT_CACHE_CONTROL);
  return out;
}

/** Every answer the Worker gives carries Vercel's HSTS header (set last, on
 *  the way out of the gateway, so no path can miss it). */
export function withHsts(res: Response): Response {
  const out = new Response(res.body, res);
  out.headers.set(HSTS_HEADER, HSTS_VALUE);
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

const NO_STORE_404 = {
  "content-type": "text/plain; charset=utf-8",
  "cache-control": "no-store",
  "cloudflare-cdn-cache-control": "no-store",
};
const notFound = () => new Response("Not found", { status: 404, headers: NO_STORE_404 });

/** Loop guard on every fetch the Worker sends to the origin. Cloudflare's docs
 *  say a Worker Route cannot be the target of a same-zone fetch(), but also
 *  that such requests "can be subject to Cloudflare rules or loop back to the
 *  same Worker". So each origin fetch carries this header, and a request that
 *  already has it is answered 508 and never forwarded again. */
const HOP_HEADER = "x-cf-hop";
const isHop = (request: Request) => request.headers.has(HOP_HEADER);
const loopDetected = () =>
  new Response("Loop detected: request already forwarded by the Worker", { status: 508, headers: NO_STORE_404 });
/** `request` as sent to the origin: same method, headers (cookies and
 *  Authorization kept), body, plus the hop marker; redirects not followed. */
function toOrigin(request: Request): Request {
  const out = new Request(request, { redirect: "manual" });
  out.headers.set(HOP_HEADER, "1");
  return out;
}

export const isAssetPath = (pathname: string) => pathname.startsWith("/assets/");

type FetchFn = (request: Request) => Promise<Response>;

/** An `/assets/*` request the Worker's own static assets did not have (static
 *  files are served before the Worker runs, so reaching here means a miss: an
 *  old tab asking for a chunk of an earlier build). With CF_VERCEL_ORIGIN=1 it
 *  is fetched from the origin with the ORIGINAL request (cookies kept, so
 *  Vercel's __vdpl pinning still works). Anything but a 200 non-HTML file is a
 *  plain 404, no-store: never cached, never an HTML page with status 200. */
export async function assetMiss(request: Request, originOn: boolean, doFetch: FetchFn): Promise<Response> {
  if (!originOn || (request.method !== "GET" && request.method !== "HEAD")) return notFound();
  if (isHop(request)) return loopDetected();
  let res: Response;
  try {
    res = await doFetch(toOrigin(request));
  } catch {
    return notFound();
  }
  const type = (res.headers.get("content-type") ?? "").toLowerCase();
  if (res.status !== 200 || type.includes("text/html")) return notFound();
  return new Response(res.body, res);
}

function json(obj: unknown, status: number): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", "cloudflare-cdn-cache-control": "no-store" },
  });
}

async function bodyOf(res: Response): Promise<unknown> {
  const text = await res.text().catch(() => "");
  try {
    return JSON.parse(text);
  } catch {
    return text.slice(0, 200);
  }
}

/** POST /api/revalidate with CF_VERCEL_ORIGIN=1: the Workers purge AND the same
 *  request forwarded to the origin (Vercel), so a rollback never serves stale
 *  pages. A request that already carries the hop marker is a loop: 508, never
 *  forwarded. `workers()` runs first: a 4xx there (bad secret 401, bad body 400)
 *  is returned as is and NOT forwarded. A throw there still calls the origin.
 *  Otherwise the origin is always called, and the answer is 200 only when both
 *  sides are 2xx; either failing (a throw, a redirect, a network error, any
 *  non-2xx) is a 502 so the DB webhook retries. */
export async function revalidateBoth(
  request: Request,
  workers: (request: Request) => Promise<Response>,
  doFetch: FetchFn,
): Promise<Response> {
  if (isHop(request)) return loopDetected();
  const body = await request.arrayBuffer();
  const again = () => new Request(request.url, { method: "POST", headers: request.headers, body });
  let wStatus = 0;
  let wBody: unknown = null;
  try {
    const w = await workers(again());
    if (w.status >= 400 && w.status < 500) return w;
    wStatus = w.status;
    wBody = await bodyOf(w);
  } catch (err) {
    wBody = err instanceof Error ? err.message : String(err);
  }
  let oStatus = 0;
  let oBody: unknown = null;
  try {
    const o = await doFetch(toOrigin(again()));
    oStatus = o.status;
    oBody = await bodyOf(o);
  } catch (err) {
    oBody = err instanceof Error ? err.message : String(err);
  }
  const wOk = wStatus >= 200 && wStatus < 300;
  const oOk = oStatus >= 200 && oStatus < 300;
  return json({ ok: wOk && oOk, workers: { status: wStatus, body: wBody }, origin: { status: oStatus, body: oBody } }, wOk && oOk ? 200 : 502);
}
