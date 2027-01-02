import { PassThrough, Transform } from "node:stream";
import { randomBytes } from "node:crypto";
import { createElement } from "react";
import { createReadableStreamFromReadable } from "@react-router/node";
import { isbot } from "isbot";
// Namespace import: Node's react-dom/server has no renderToReadableStream and
// workerd's has no renderToPipeableStream; a named import of the missing one
// fails at load time (it broke the Vercel build's prerender step).
import * as ReactDOMServer from "react-dom/server";
import type { RenderToPipeableStreamOptions } from "react-dom/server";
import { ServerRouter, type EntryContext } from "react-router";
import { NonceProvider } from "./nonce";
import { SkewCookieProvider, skewCookieScript } from "./skewCookie";
import { bootWatchdogScript } from "./bootWatchdog";
import { contentSecurityPolicy } from "./csp";
import { finalizeDocumentCacheHeaders } from "./documentCacheHeaders";
import { isSsrLoaderTimeoutError } from "./lib/ssrLoaderTimeout";
import { resolveCatchallOutcome, type CatchallOutcome } from "./catchallGate";
import { staticShellCacheHeaders } from "./detailLoader";
import { isRealCitySlug } from "@/lib/cityValidity";
import { pinManifest } from "./lib/skewAssetUrl";
import { closingTagsLast } from "./closingTagsLast";

// Custom streaming server entry. Faithful to @vercel/react-router/entry.server
// (isbot onAllReady, skew-protection cookie, streamTimeout abort) with the CSP
// nonce grafted on: generate a per-request nonce, thread it to <ServerRouter>
// (RR's inline context script), renderToPipeableStream (React bootstrap), the
// NonceProvider (so <Scripts nonce> in root.tsx matches), and set the document's
// Content-Security-Policy header. The Vercel preset's build output is unaffected
// by replacing this render entry.
export const streamTimeout = 5_000;

// Streams `source` through, injecting a CSP <meta> immediately before the first
// </head>. The head is flushed whole in the shell chunk, so the marker is intact
// in a single chunk; once injected we pass everything else through untouched. The
// CSP contains only single quotes, safe inside the double-quoted content attr.
function injectCspMeta(source: PassThrough, csp: string): Transform {
  let done = false;
  const tags = closingTagsLast();
  const transform = new Transform({
    transform(chunk, _enc, cb) {
      if (done) return cb(null, tags.push(chunk));
      const s = chunk.toString("utf8");
      const idx = s.indexOf("</head>");
      if (idx === -1) return cb(null, tags.push(chunk));
      done = true;
      const meta = `<meta http-equiv="Content-Security-Policy" content="${csp}">`;
      cb(null, tags.push(Buffer.from(s.slice(0, idx) + meta + s.slice(idx))));
    },
    flush(cb) {
      cb(null, tags.end());
    },
  });
  source.pipe(transform);
  return transform;
}

const vercelDeploymentId = process.env.VERCEL_DEPLOYMENT_ID;
const vercelSkewProtectionEnabled = process.env.VERCEL_SKEW_PROTECTION_ENABLED === "1";
const headSkewCookieScript = skewCookieScript({
  enabled: vercelSkewProtectionEnabled,
  deploymentId: vercelDeploymentId,
  killSwitch: process.env.HEAD_SKEW_COOKIE,
});
// Boot watchdog rides in the same first head script (see app/bootWatchdog.ts).
const headBootScript = headSkewCookieScript + bootWatchdogScript({ killSwitch: process.env.BOOT_WATCHDOG });
const RELEASE_ID =
  process.env.VITE_VERCEL_GIT_COMMIT_SHA?.trim() ||
  process.env.VERCEL_GIT_COMMIT_SHA?.trim() ||
  process.env.VITE_RELEASE?.trim() ||
  "dev";

// RR7 server error hook: fires for every loader/action/render throw during SSR
// (e.g. the intentional fetchQuery gate in routes/home.tsx). Emitting a single
// structured line routes them into Vercel function logs, keyed to the route +
// release, so a bad SSR path is diagnosable. Request-aborted errors (client
// navigated away / streamTimeout) are not bugs.
export function handleError(
  error: unknown,
  { request }: { request: Request },
): void {
  if (request.signal.aborted) return;
  const err = error instanceof Error ? error : new Error(String(error));
  // Structured line → Vercel function logs.
  console.error(
    JSON.stringify({
      tag: "ssr-error",
      // Explicit field, not just `name === "SsrLoaderTimeoutError"` left for a
      // log query to infer -- survives a minified/renamed class where the
      // constructor-assigned `name` string does not (see isSsrLoaderTimeoutError).
      kind: isSsrLoaderTimeoutError(err) ? "ssr_loader_timeout" : "ssr_error",
      release: RELEASE_ID,
      url: request.url,
      method: request.method,
      name: err.name,
      message: err.message,
      stack: err.stack,
    }),
  );
}

/**
 * The HTTP status of a document the client-rendered catchall serves (see
 * ./catchallGate for the table). Returns the status to render with, or a
 * finished redirect Response for a legacy /<city> URL whose city is real (308,
 * the status the retired vercel.json redirect answered with).
 */
export async function gateCatchallOutcome(
  request: Request,
): Promise<Exclude<CatchallOutcome, { status: 308 }> | Response> {
  const outcome = await resolveCatchallOutcome(new URL(request.url), isRealCitySlug);
  if (outcome.status !== 308) return outcome;
  return new Response(null, {
    status: 308,
    headers: { Location: outcome.location, ...staticShellCacheHeaders() },
  });
}

// Web Streams render path for Cloudflare Workers (CF_WORKERS=1; see handleRequest).
async function handleRequestWebStreams(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
  edge404: boolean,
): Promise<Response> {
  const nonce = randomBytes(16).toString("base64");
  const userAgent = request.headers.get("user-agent");
  let status = responseStatusCode;
  let shellRendered = false;
  const stream = await ReactDOMServer.renderToReadableStream(
    createElement(
      NonceProvider,
      { value: nonce },
      createElement(
        SkewCookieProvider,
        { value: headBootScript },
        createElement(ServerRouter, { context: routerContext, url: request.url, nonce }),
      ),
    ),
    {
      nonce,
      signal: AbortSignal.timeout(streamTimeout + 1000),
      onError(error: unknown) {
        status = 500;
        if (shellRendered) console.error(error);
      },
    },
  );
  shellRendered = true;
  if ((userAgent && isbot(userAgent)) || (routerContext as { isSpaMode?: boolean }).isSpaMode) {
    await stream.allReady;
  }
  const meta = `<meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy(nonce, { forMeta: true })}">`;
  let done = false;
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  const tags = closingTagsLast();
  const body = stream.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        if (done) return controller.enqueue(tags.push(chunk));
        const s = decoder.decode(chunk);
        const idx = s.indexOf("</head>");
        if (idx === -1) return controller.enqueue(tags.push(chunk));
        done = true;
        controller.enqueue(tags.push(encoder.encode(s.slice(0, idx) + meta + s.slice(idx))));
      },
      flush(controller) {
        controller.enqueue(tags.end());
      },
    }),
  );
  responseHeaders.set("Content-Type", "text/html");
  responseHeaders.set("Content-Security-Policy", contentSecurityPolicy(nonce));
  if (status >= 400) responseHeaders.set("X-Robots-Tag", "noindex");
  finalizeDocumentCacheHeaders(responseHeaders, status, {
    enabled: vercelSkewProtectionEnabled,
    deploymentId: vercelDeploymentId,
  }, { edge404 });
  return new Response(body, { headers: responseHeaders, status });
}

/** Status-only view of gateCatchallOutcome (the soft-404 matrix reads this). */
export async function gateCatchallDocument(request: Request): Promise<number | Response> {
  const gated = await gateCatchallOutcome(request);
  return gated instanceof Response ? gated : gated.status;
}

export default async function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
  _loadContext: unknown,
  options?: RenderToPipeableStreamOptions,
): Promise<Response> {
  // Soft-404 gate: routes/catchall.tsx renders null on the server, so without
  // this every URL it receives -- the client NotFound included -- answers 200.
  const { matches } = routerContext.staticHandlerContext;
  const leaf = matches[matches.length - 1];
  let edge404 = false;
  // routes/event-night (":night") also serves the catchall shell for single-segment
  // paths off an event host (its loader returns null there): same gate.
  const isCatchallShell =
    leaf?.route.id === "routes/catchall" ||
    (leaf?.route.id === "routes/event-night" && !routerContext.staticHandlerContext.loaderData["routes/event-night"]);
  if (responseStatusCode === 200 && isCatchallShell) {
    const gated = await gateCatchallOutcome(request);
    if (gated instanceof Response) return gated;
    responseStatusCode = gated.status;
    if (gated.status === 404) edge404 = gated.edge404;
    if (gated.status === 503) responseHeaders.set("Retry-After", "30");
  }
  // First-visit skew pin: ?dpl= on every built asset URL (see ./lib/skewAssetUrl).
  routerContext.manifest = pinManifest(routerContext.manifest as never, {
    enabled: vercelSkewProtectionEnabled,
    deploymentId: vercelDeploymentId,
  }) as unknown as typeof routerContext.manifest;
  // Cloudflare Workers: workerd resolves react-dom/server to the
  // web-streams build, which has no renderToPipeableStream. Same headers, CSP
  // meta and ready rule, on Web Streams.
  if (typeof ReactDOMServer.renderToPipeableStream !== "function") {
    return handleRequestWebStreams(request, responseStatusCode, responseHeaders, routerContext, edge404);
  }
  return new Promise((resolve, reject) => {
    let shellRendered = false;
    const nonce = randomBytes(16).toString("base64");
    const userAgent = request.headers.get("user-agent");

    // Bots + SPA-mode renders wait for all content before responding.
    const readyOption: keyof RenderToPipeableStreamOptions =
      (userAgent && isbot(userAgent)) || (routerContext as { isSpaMode?: boolean }).isSpaMode
        ? "onAllReady"
        : "onShellReady";

    const { pipe, abort } = ReactDOMServer.renderToPipeableStream(
      createElement(
        NonceProvider,
        { value: nonce },
        createElement(
          SkewCookieProvider,
          { value: headBootScript },
          createElement(ServerRouter, { context: routerContext, url: request.url, nonce }),
        ),
      ),
      {
        ...options,
        nonce,
        [readyOption]() {
          shellRendered = true;
          const csp = contentSecurityPolicy(nonce);
          const body = new PassThrough();
          // The response reads from the CSP-injecting transform (fed by `body`),
          // NOT from `body` directly — see injectCspMeta. The meta form omits
          // frame-ancestors (ignored + console-warned in meta; covered by
          // X-Frame-Options), while the header above keeps it.
          const cspStream = injectCspMeta(body, contentSecurityPolicy(nonce, { forMeta: true }));
          const stream = createReadableStreamFromReadable(cspStream);

          responseHeaders.set("Content-Type", "text/html");
          // Per-request CSP header for LIVE SSR responses.
          responseHeaders.set("Content-Security-Policy", csp);
          // Keep error responses out of the index. A loader throwing a 404 (e.g.
          // throwDetailNotFound for an unresolvable slug) renders the ErrorBoundary
          // here, but RR drops the thrown Response's own headers, so set noindex
          // centrally on any >= 400. Prerendered routes are always 200, so this
          // only ever tags genuine live-SSR error responses.
          if (responseStatusCode >= 400) {
            responseHeaders.set("X-Robots-Tag", "noindex");
          }
          // Error documents go no-store, and the skew cookie is withheld from a
          // document the edge would otherwise store (Set-Cookie makes Vercel's
          // CDN skip it). See ./documentCacheHeaders.
          finalizeDocumentCacheHeaders(responseHeaders, responseStatusCode, {
            enabled: vercelSkewProtectionEnabled,
            deploymentId: vercelDeploymentId,
          }, { edge404 });

          resolve(new Response(stream, { headers: responseHeaders, status: responseStatusCode }));
          // Also bake the SAME policy into the HTML as a <meta http-equiv> so it
          // survives PRERENDER-to-static: a prerendered route is served straight
          // from the CDN, so the response header above never runs, but the meta
          // travels inside the document and carries the same build-time nonce the
          // scripts were stamped with. Injected into the raw stream (before
          // </head>, after all React-rendered head nodes) — NOT the React tree —
          // so client hydration never reconciles it (useNonce() is undefined
          // client-side, which would mismatch a nonce-bearing meta in the tree).
          pipe(body);
        },
        onShellError(error: unknown) {
          reject(error);
        },
        onError(error: unknown) {
          responseStatusCode = 500;
          if (shellRendered) console.error(error);
        },
      },
    );

    setTimeout(abort, streamTimeout + 1000);
  });
}
