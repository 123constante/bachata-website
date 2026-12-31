// Cloudflare Workers entry (CF_WORKERS=1 builds only; Vercel never loads it).
//
//   default (Gateway, UNCACHED)  -> vercel.json redirects, middleware.ts,
//                                   then either renders directly (requests that
//                                   must never touch the cache) or calls
//   CachedApp (Workers Cache on) -> the React Router render, host in ctx.props,
//                                   and /_vercel/image variants (workers/images.ts).
//
// Stage B (all OFF until the switch sets CF_VERCEL_ORIGIN=1, see
// docs/handover/cf-website.md): an /assets/* miss is fetched from the origin,
// and POST /api/revalidate also purges the origin (Vercel). On a Worker Route a
// fetch() to the Worker's own zone goes to the origin, not back into a Worker
// on that zone. Both origin fetches still carry `x-cf-hop: 1`, and a request
// that arrives with it is answered 508 (workers/gateway.ts HOP_HEADER).
//
// The Workers Cache key has no hostname and this site serves different pages per
// subdomain, so the gateway also puts the host INTO the internal path
// (workers/gateway.ts cacheKeyUrl). Pure helpers live there and are unit-tested.
import { WorkerEntrypoint } from "cloudflare:workers";
import { createRequestHandler } from "react-router";
import middleware, { config as middlewareConfig } from "../middleware";
import { pathToRegexp } from "path-to-regexp";
import { matchRedirect } from "./redirects";
import {
  appRequest,
  cacheKeyUrl,
  fromCacheKeyUrl,
  makePurge,
  mustBypassCache,
  resolveHost,
  toCloudflareCacheHeaders,
  type Props,
  type PurgeFn,
  assetMiss,
  isAssetPath,
  revalidateBoth,
  withHsts,
} from "./gateway";
import {
  IMAGE_PATH,
  chooseFormat,
  fromInternalImageUrl,
  imageError,
  internalImageUrl,
  parseImageQuery,
  renderImage,
  withVaryAccept,
  type ImagesBinding,
} from "./images";
import { CHECK_PATH, checkPage, withGeo } from "./geo";

const requestHandler = createRequestHandler(
  // @ts-expect-error virtual module provided by @react-router/dev
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE,
);

type Env = { CF_HOST_OVERRIDE?: string; CF_VERCEL_ORIGIN?: string; IMAGES?: ImagesBinding };

const MIDDLEWARE_MATCHERS = middlewareConfig.matcher.map((m) => pathToRegexp(m));

async function render(request: Request, url: URL, purge?: PurgeFn): Promise<Response> {
  const res = await requestHandler(request, { workersCachePurge: purge });
  return toCloudflareCacheHeaders(res, url.pathname, { defaultCacheControl: true });
}

export class CachedApp extends WorkerEntrypoint<Env, Props> {
  async fetch(request: Request): Promise<Response> {
    const img = fromInternalImageUrl(request.url);
    if (img) {
      if (typeof img.params === "string") return imageError(400, img.params);
      return renderImage(img.params, img.fmt, this.env.IMAGES, (i, init) => fetch(i, init));
    }
    const props = this.ctx.props;
    const url = fromCacheKeyUrl(request.url, props);
    if (!url) return new Response("bad internal path", { status: 400 });
    const purge = makePurge(this.ctx.cache as Parameters<typeof makePurge>[0]);
    return render(appRequest(request, url, props), url, purge);
  }
}

export default class Gateway extends WorkerEntrypoint<Env> {
  // Every answer, whatever path made it (redirect, middleware, image, asset
  // miss, api, 508 loop guard), leaves with HSTS as on Vercel.
  async fetch(request: Request): Promise<Response> {
    return withHsts(await this.#route(request));
  }

  async #route(request: Request): Promise<Response> {
    if (new URL(request.url).pathname === CHECK_PATH) return withGeo(request, checkPage());
    return withGeo(request, await this.#answer(request));
  }

  async #answer(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const props = resolveHost(url, this.env.CF_HOST_OVERRIDE);

    // 1. vercel.json redirects, before anything else (as on Vercel).
    const redirect = matchRedirect(url.pathname, url.search);
    if (redirect) {
      const res = new Response(null, { status: redirect.status, headers: { Location: redirect.location } });
      return toCloudflareCacheHeaders(res, url.pathname);
    }

    const cachedApp = () =>
      (this.ctx.exports as Record<string, (o: { props: Props }) => Fetcher>).CachedApp({ props });
    const originOn = this.env.CF_VERCEL_ORIGIN === "1";

    // 1b. /_vercel/image: BEFORE the auth-cookie bypass (an image never varies by
    //     cookie). The internal request carries no cookie / authorization, and
    //     the output format is in its URL, so the cache never hands WebP to a
    //     client that did not accept it.
    if (url.pathname === IMAGE_PATH) {
      if (request.method !== "GET" && request.method !== "HEAD") return imageError(405, "method not allowed");
      const params = parseImageQuery(url.searchParams);
      if (typeof params === "string") return imageError(400, params);
      const res = withVaryAccept(
        await cachedApp().fetch(new Request(internalImageUrl(params, chooseFormat(request.headers.get("accept"))))),
      );
      return request.method === "HEAD" ? new Response(null, res) : res;
    }

    // 1c. /assets/* reaching the Worker = not in this version's static assets.
    if (isAssetPath(url.pathname)) return assetMiss(request, originOn, (r) => fetch(r));

    // 2. middleware.ts, unchanged, on its own matcher. next() from @vercel/edge
    //    is a null-body Response with x-middleware-next: 1 -> pass through.
    if (MIDDLEWARE_MATCHERS.some((re) => re.test(url.pathname))) {
      const mw = await middleware(appRequest(request.clone(), url, props));
      if (mw.headers.get("x-middleware-next") !== "1") {
        return toCloudflareCacheHeaders(mw, url.pathname, { defaultCacheControl: true });
      }
    }

    // 3. Never-cache requests render here, in the uncached gateway. The purge
    //    route must reach CachedApp (ctx.cache only exists there); its POST is
    //    never stored (no CDN directive -> no-store).
    if (mustBypassCache(request) && url.pathname !== "/api/revalidate") {
      return render(appRequest(request, url, props), url);
    }

    // 4. Everything else goes through the cached entrypoint, host in props AND path.
    const app = cachedApp();

    // 3b. Until Vercel is cancelled a content write must purge BOTH copies: the
    //     Workers purge, then the same POST (body + Authorization) to the origin.
    if (originOn && request.method === "POST" && url.pathname === "/api/revalidate") {
      return revalidateBoth(
        request,
        (r) => app.fetch(new Request(cacheKeyUrl(props.host, url), r)),
        (r) => fetch(r),
      );
    }
    return app.fetch(new Request(cacheKeyUrl(props.host, url), request));
  }
}
