// Cloudflare Workers only. `/_vercel/image?url=&w=&q=` on the Worker, so the
// image URLs the client builds (src/lib/imageCdn.ts) keep working unchanged.
//
// The allowed sizes, qualities, hosts, formats and cache TTL are READ FROM
// vercel.json `images` (one source, as workers/redirects.ts reads redirects).
// Anything outside them is a 400, as on Vercel.
//
// Flow: the gateway validates the query, picks the output format from Accept
// (webp or the source format) and calls CachedApp with a cookie-free internal
// URL that carries the format (`/__img/<fmt>?...`). Workers Cache stores per
// internal URL, so a client that does not accept WebP never gets the WebP copy,
// and a signed-in visitor gets the same cached image as everyone else.
//
// AN IMAGE MUST NEVER BREAK: when the transform cannot run (no binding, quota,
// binding error, unsupported input) the answer is a 302 to the original allowed
// URL, `no-store`, so the browser loads the untouched original.
import vercel from "../vercel.json";

type RemotePattern = { protocol?: string; hostname: string; port?: string; pathname?: string };
export type ImageConfig = {
  sizes: number[];
  qualities: number[];
  remotePatterns: RemotePattern[];
  formats: string[];
  minimumCacheTTL: number;
};

export const IMAGE_CONFIG = (vercel as { images: ImageConfig }).images;

/** The part of the Cloudflare Images binding (env.IMAGES) this file uses. */
type ImageInfo = { format: string; fileSize?: number; width?: number; height?: number };
type Transformer = {
  transform(t: { width?: number; fit?: "scale-down" }): Transformer;
  output(o: { format: string; quality?: number; anim?: boolean }): Promise<{ response(): Response; contentType(): string }>;
};
export type ImagesBinding = {
  info(stream: ReadableStream<Uint8Array>): Promise<ImageInfo>;
  input(stream: ReadableStream<Uint8Array>): Transformer;
};

export type ImageParams = { src: URL; w: number; q: number };
export type OutFormat = "webp" | "orig";

export const IMAGE_PATH = "/_vercel/image";
const INTERNAL_PREFIX = "/__img/";
const INTERNAL_ORIGIN = "https://cached-app.internal";
const MAX_REDIRECTS = 3;
// A bigger source is not read into memory: the browser gets the original.
export const MAX_SOURCE_BYTES = 20_000_000;
// Formats the binding can encode; any other source format is passed through.
const ENCODABLE = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

function hostAllowed(u: URL, cfg: ImageConfig = IMAGE_CONFIG): boolean {
  return cfg.remotePatterns.some(
    (p) =>
      (!p.protocol || `${p.protocol}:` === u.protocol) &&
      p.hostname.toLowerCase() === u.hostname.toLowerCase() &&
      (p.port === undefined || p.port === u.port) &&
      !u.username &&
      !u.password,
  );
}

const isSvgPath = (u: URL) => /\.svgz?$/i.test(u.pathname);

/** Validates `?url=&w=&q=` against vercel.json `images`. A string = 400 reason. */
export function parseImageQuery(search: URLSearchParams, cfg: ImageConfig = IMAGE_CONFIG): ImageParams | string {
  const raw = search.get("url");
  const ws = search.get("w");
  const qs = search.get("q");
  if (!raw) return '"url" parameter is required';
  if (!ws) return '"w" parameter (width) is required';
  if (!qs) return '"q" parameter (quality) is required';
  let src: URL;
  try {
    src = new URL(raw);
  } catch {
    return '"url" parameter is invalid';
  }
  if (!hostAllowed(src, cfg)) return '"url" parameter is not allowed';
  if (isSvgPath(src)) return '"url" parameter is not allowed (SVG)';
  if (!/^\d+$/.test(ws) || !cfg.sizes.includes(Number(ws))) return '"w" parameter (width) is not allowed';
  if (!/^\d+$/.test(qs) || !cfg.qualities.includes(Number(qs))) return '"q" parameter (quality) is not allowed';
  // Stored picture addresses carry no query string; one here would only mint
  // another variant of the same picture.
  src.search = "";
  src.hash = "";
  return { src, w: Number(ws), q: Number(qs) };
}

/** WebP only when the client says it accepts it (and vercel.json lists it). */
export function chooseFormat(accept: string | null, cfg: ImageConfig = IMAGE_CONFIG): OutFormat {
  return cfg.formats.includes("image/webp") && /(?:^|[\s,])image\/webp(?:[\s;,]|$)/i.test(accept ?? "") ? "webp" : "orig";
}

/** The cookie-free internal URL CachedApp is called with (the cache key). */
export function internalImageUrl({ src, w, q }: ImageParams, fmt: OutFormat): string {
  const s = new URLSearchParams({ url: src.href, w: String(w), q: String(q) });
  return `${INTERNAL_ORIGIN}${INTERNAL_PREFIX}${fmt}?${s}`;
}

/** Inverse of internalImageUrl; null when the path is not an image path. */
export function fromInternalImageUrl(internal: string): { params: ImageParams | string; fmt: OutFormat } | null {
  const u = new URL(internal);
  if (!u.pathname.startsWith(INTERNAL_PREFIX)) return null;
  const fmt = u.pathname.slice(INTERNAL_PREFIX.length);
  if (fmt !== "webp" && fmt !== "orig") return null;
  return { params: parseImageQuery(u.searchParams), fmt };
}

const NO_STORE = { "cache-control": "no-store", "cloudflare-cdn-cache-control": "no-store" };
// As live Vercel (curl 2026-12-22): a 400 (host, width, quality) and a missing
// source carry this. Workers Cache keeps them no longer than the same 14400 s.
const ERROR_TTL = 14400;
const CACHED_ERRORS = new Set([400, 403, 404, 410]);

/** Plain-text error. 400 / 403 / 404 / 410 cache as live (14400 s); anything
 *  else (405, 5xx, 508) is no-store. */
export function imageError(status: number, message: string): Response {
  const cache = CACHED_ERRORS.has(status)
    ? { "cache-control": `public, max-age=${ERROR_TTL}, must-revalidate`, "cloudflare-cdn-cache-control": `max-age=${ERROR_TTL}` }
    : NO_STORE;
  return new Response(message, { status, headers: { "content-type": "text/plain; charset=utf-8", ...cache } });
}

/** The last path segment of the source URL, safe inside a quoted header value:
 *  only [A-Za-z0-9._-] survive (anything else becomes "_"); never throws. */
function safeFileName(src: URL): string {
  const seg = src.pathname.split("/").pop() ?? "";
  let name = seg;
  try {
    name = decodeURIComponent(seg);
  } catch {
    name = seg;
  }
  name = name.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 200);
  return /[A-Za-z0-9]/.test(name) ? name : "image";
}

/** The "never break" answer: send the browser to the untouched original. */
function fallbackToSource(src: URL): Response {
  return new Response(null, { status: 302, headers: { location: src.href, ...NO_STORE } });
}

function okHeaders(contentType: string, cfg: ImageConfig, src: URL): Headers {
  return new Headers({
    "content-type": contentType,
    // As Vercel / Next's optimizer: public, TTL, must-revalidate. Vary: Accept is
    // added by the gateway on the way out (the cache key already has the format).
    "cache-control": `public, max-age=${cfg.minimumCacheTTL}, must-revalidate`,
    "cloudflare-cdn-cache-control": `max-age=${cfg.minimumCacheTTL}`,
    "content-security-policy": "script-src 'none'; sandbox;",
    "x-content-type-options": "nosniff",
    "content-disposition": `inline; filename="${safeFileName(src)}"`,
  });
}

type FetchFn = (input: Request | string, init?: RequestInit) => Promise<Response>;

/** Fetches the source, following at most MAX_REDIRECTS redirects and only to
 *  allowed hosts. Returns the Response, or an error Response to send as is. */
async function fetchSource(src: URL, doFetch: FetchFn): Promise<{ res: Response } | { answer: Response }> {
  let at = src;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let res: Response;
    try {
      res = await doFetch(at.href, { redirect: "manual", headers: { accept: "image/*" } });
    } catch {
      return { answer: fallbackToSource(src) };
    }
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      let next: URL | null = null;
      try {
        next = loc ? new URL(loc, at) : null;
      } catch {
        next = null;
      }
      if (!next || !hostAllowed(next) || isSvgPath(next)) {
        return { answer: imageError(400, '"url" parameter redirects to a host that is not allowed') };
      }
      at = next;
      continue;
    }
    if (res.status === 404 || res.status === 410 || res.status === 403) {
      // The upstream status, as Next's optimizer passes it on.
      return { answer: imageError(res.status, '"url" parameter is valid but upstream response is invalid') };
    }
    if (!res.ok) return { answer: fallbackToSource(src) };
    return { res };
  }
  return { answer: imageError(508, "too many redirects") };
}

const streamOf = (bytes: ArrayBuffer) => new Response(bytes).body as ReadableStream<Uint8Array>;

/** The body, or null when it is over MAX_SOURCE_BYTES (declared or actual). */
async function readCapped(res: Response): Promise<ArrayBuffer | null> {
  if (Number(res.headers.get("content-length") ?? 0) > MAX_SOURCE_BYTES) {
    await res.body?.cancel();
    return null;
  }
  if (!res.body) return new ArrayBuffer(0);
  const reader = res.body.getReader();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  for (let total = 0; ; ) {
    const { done, value } = await reader.read();
    if (done) return new Blob(parts).arrayBuffer();
    total += value.byteLength;
    if (total > MAX_SOURCE_BYTES) {
      await reader.cancel();
      return null;
    }
    parts.push(value as Uint8Array<ArrayBuffer>);
  }
}

/** Renders one image variant inside CachedApp. Never throws. */
export async function renderImage(
  { src, w, q }: ImageParams,
  fmt: OutFormat,
  images: ImagesBinding | undefined,
  doFetch: FetchFn,
  cfg: ImageConfig = IMAGE_CONFIG,
): Promise<Response> {
  const got = await fetchSource(src, doFetch);
  if ("answer" in got) return got.answer;
  const upstreamType = (got.res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (upstreamType === "image/svg+xml") return imageError(400, "SVG is not allowed");
  if (!images) return fallbackToSource(src);
  try {
    const bytes = await readCapped(got.res);
    if (!bytes) return fallbackToSource(src);
    const info = await images.info(streamOf(bytes));
    if (info.format === "image/svg+xml") return imageError(400, "SVG is not allowed");
    // GIF (possibly animated) and anything the binding cannot encode: untouched.
    if (info.format === "image/gif" || !ENCODABLE.has(info.format)) {
      return new Response(bytes, { status: 200, headers: okHeaders(info.format || upstreamType || "application/octet-stream", cfg, src) });
    }
    // Never upscale: cap at the source width, and scale-down never enlarges.
    const width = info.width ? Math.min(w, info.width) : w;
    const outFormat = fmt === "webp" ? "image/webp" : info.format;
    const result = await images.input(streamOf(bytes)).transform({ width, fit: "scale-down" }).output({ format: outFormat, quality: q });
    const res = result.response();
    if (!res.ok || !res.body) return fallbackToSource(src);
    return new Response(res.body, { status: 200, headers: okHeaders(result.contentType() || outFormat, cfg, src) });
  } catch {
    // Quota, binding error, unsupported / corrupt input: never a broken image.
    return fallbackToSource(src);
  }
}

/** Gateway side, on the way out: browsers and proxies must vary on Accept. */
export function withVaryAccept(res: Response): Response {
  if (res.status !== 200) return res;
  const out = new Response(res.body, res);
  out.headers.set("vary", "Accept");
  out.headers.delete("cloudflare-cdn-cache-control");
  return out;
}
