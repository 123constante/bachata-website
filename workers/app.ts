// SPIKE claude/cf-spike2 -- never merge. Workers entry.
//
//   default (Gateway, UNCACHED)  -> vercel.json redirects, middleware.ts,
//                                   then either renders directly (requests that
//                                   must never touch the cache) or calls
//   CachedApp (Workers Cache on) -> the React Router render, with the host
//                                   passed in ctx.props.
//
// Why two entrypoints: the Workers Cache key does NOT include the hostname, and
// this site serves different pages per subdomain (<label>.bachatacalendar.co.uk
// is an event, www is the city site). So the gateway also puts the host INTO
// the path of the internal request ("/__h/<host>/<path>"), making the key
// differ per host whether or not props take part in it.
//
// Spike-only test helpers: `?__host=<hostname>` sets the hostname the app sees;
// Server-Timing; X-Spike-* headers; /__spike/og (from spike 1).
import { WorkerEntrypoint } from "cloudflare:workers";
import { createRequestHandler } from "react-router";
import middleware, { config as middlewareConfig } from "../middleware";
import { pathToRegexp } from "path-to-regexp";
import { applyHeaderRules, matchRedirect } from "./redirects";
import { eventCardSvg, imageCardSvg, renderPng } from "./og-spike";

const requestHandler = createRequestHandler(
  // @ts-expect-error virtual module provided by @react-router/dev
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE,
);

type Props = { host: string; proto: string };
type PurgeFn = (tags: string[]) => Promise<void>;

const MIDDLEWARE_MATCHERS = middlewareConfig.matcher.map((m) => pathToRegexp(m));
const INTERNAL_ORIGIN = "https://cached-app.internal";

/** Requests that must never be answered from, or stored in, the cache. */
function mustBypassCache(request: Request): boolean {
  if (request.method !== "GET" && request.method !== "HEAD") return true;
  if (request.headers.has("authorization")) return true;
  // Signed-in or session-bearing: any Supabase auth cookie (sb-<ref>-auth-token*).
  const cookie = request.headers.get("cookie") ?? "";
  return /(?:^|;\s*)sb-[^=]*auth/i.test(cookie);
}

/** Vercel header names -> Cloudflare ones, and "never cache" enforcement. Runs
 *  inside CachedApp, i.e. BEFORE the cache sees the response. */
function toCloudflareCacheHeaders(res: Response, pathname: string): Response {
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
  // else it says. Without an explicit CDN directive, nothing is stored either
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

async function render(request: Request, url: URL, purge?: PurgeFn): Promise<Response> {
  const t0 = Date.now();
  const res = await requestHandler(request, { workersCachePurge: purge });
  const out = toCloudflareCacheHeaders(res, url.pathname);
  out.headers.append("Server-Timing", `app;dur=${Date.now() - t0}`);
  // Unique per render: a cached copy repeats it, a fresh render does not.
  out.headers.set("X-Spike-Rendered", `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`);
  return out;
}

/** The request as the app must see it: the real (or ?__host=) hostname. */
function appRequest(request: Request, url: URL, host: string, proto: string): Request {
  const target = new URL(url.pathname + url.search, `${proto}://${host}`);
  const req = new Request(target, request);
  req.headers.set("host", host);
  req.headers.set("x-forwarded-host", host);
  req.headers.set("x-forwarded-proto", proto);
  return req;
}

export class CachedApp extends WorkerEntrypoint<unknown, Props> {
  async fetch(request: Request): Promise<Response> {
    const { host, proto } = this.ctx.props;
    const inner = new URL(request.url);
    const prefix = `/__h/${host}`;
    if (!inner.pathname.startsWith(prefix)) return new Response("bad internal path", { status: 400 });
    const url = new URL((inner.pathname.slice(prefix.length) || "/") + inner.search, `${proto}://${host}`);
    const purge: PurgeFn = async (tags) => {
      const cache = this.ctx.cache;
      if (!cache) throw new Error("ctx.cache is undefined: Workers Cache is not enabled for this entrypoint");
      const r = await cache.purge({ tags });
      if (!r.success) throw new Error(`ctx.cache.purge failed: ${JSON.stringify(r.errors)}`);
    };
    const res = await render(appRequest(request, url, host, proto), url, purge);
    res.headers.set("X-Spike-Entry", "cached");
    res.headers.set("X-Spike-Seen-Host", host);
    // The key the cache sees (no hostname in it): the host is in the path.
    res.headers.set("X-Spike-Cache-Key-Path", inner.pathname + inner.search);
    res.headers.set("X-Spike-Has-Ctx-Cache", String(!!this.ctx.cache));
    return res;
  }
}

async function spikeOg(request: Request, url: URL): Promise<Response> {
  const t0 = performance.now();
  const q = url.searchParams;
  const svg =
    q.get("kind") === "dancer"
      ? imageCardSvg(new Uint8Array(await request.arrayBuffer()), request.headers.get("content-type") || "image/png")
      : eventCardSvg(q.get("title") || "Bachata Calendar", q.get("date"), q.get("venue"));
  const png = await renderPng(svg);
  return new Response(png, {
    headers: { "Content-Type": "image/png", "Server-Timing": `og;dur=${Math.round(performance.now() - t0)}` },
  });
}

function finish(res: Response, pathname: string, t0: number, path: string): Response {
  const out = new Response(res.body, res);
  if (path !== "cached") {
    // Responses that never went through CachedApp still get the Cloudflare names
    // and the vercel.json header rules (CachedApp already applied them).
    const mapped = toCloudflareCacheHeaders(out, pathname);
    mapped.headers.append("Server-Timing", `worker;dur=${Date.now() - t0}`);
    mapped.headers.set("X-Spike-Path", path);
    return mapped;
  }
  out.headers.append("Server-Timing", `worker;dur=${Date.now() - t0}`);
  out.headers.set("X-Spike-Path", path);
  return out;
}

export default class Gateway extends WorkerEntrypoint {
  async fetch(request: Request): Promise<Response> {
    const t0 = Date.now();
    const url = new URL(request.url);
    // SPIKE-ONLY: ?__host= overrides the hostname the app sees. Stripped before the app.
    const hostParam = url.searchParams.get("__host");
    if (hostParam !== null) url.searchParams.delete("__host");
    const host = (hostParam || url.host).toLowerCase();
    const proto = hostParam ? "https" : url.protocol.replace(":", "");

    if (url.pathname === "/__spike/og") return spikeOg(request, url);

    // 1. vercel.json redirects (before anything else, as on Vercel).
    const redirect = matchRedirect(url.pathname, url.search);
    if (redirect) {
      const res = new Response(null, { status: redirect.status, headers: { Location: redirect.location } });
      return finish(res, url.pathname, t0, "redirect");
    }

    // 2. middleware.ts, unchanged, on its own matcher. next() from @vercel/edge
    //    is a null-body Response with x-middleware-next: 1 -> pass through.
    if (MIDDLEWARE_MATCHERS.some((re) => re.test(url.pathname))) {
      const mw = await middleware(appRequest(request.clone(), url, host, proto));
      if (mw.headers.get("x-middleware-next") !== "1") return finish(mw, url.pathname, t0, "middleware");
    }

    // 3. Never-cache requests render here, in the uncached gateway. The purge
    //    route must reach CachedApp (ctx.cache only exists there).
    if (mustBypassCache(request) && url.pathname !== "/api/revalidate") {
      return finish(await render(appRequest(request, url, host, proto), url), url.pathname, t0, "direct");
    }

    // 4. Everything else goes through the cached entrypoint, host in props AND path.
    const app = (this.ctx.exports as Record<string, (o: { props: Props }) => Fetcher>).CachedApp({
      props: { host, proto },
    });
    const internal = new Request(`${INTERNAL_ORIGIN}/__h/${host}${url.pathname}${url.search}`, request);
    return finish(await app.fetch(internal), url.pathname, t0, "cached");
  }
}
