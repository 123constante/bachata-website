import type { Config } from "@react-router/dev/config";
import { vercelPreset } from "@vercel/react-router/vite";

// SPIKE (branch spike/rr7-framework-mode) — RR7 framework mode go/no-go probe.
// appDirectory 'app' keeps spike files out of scripts/lint-runtime-architecture.mjs's
// src/** scan and leaves src/main.tsx / src/entry-client.tsx untouched (dead on this
// branch). ssr:true renders every route on the server (the catchall client-gates the
// legacy declarative tree — see app/routes/catchall.tsx).
export default {
  appDirectory: "app",
  ssr: true,
  // SPIKE claude/cf-spike-local: CF_WORKERS=1 builds for Cloudflare Workers
  // (@cloudflare/vite-plugin) instead of the Vercel preset. Unset = unchanged.
  presets: process.env.CF_WORKERS === "1" ? [] : [vercelPreset()],
  ...(process.env.CF_WORKERS === "1" ? { future: { v8_viteEnvironmentApi: true } } : {}),
  // Vercel Hobby is over its CDN request cap and the default lazy discovery sends
  // /__manifest?paths=... on client navigation -- every distinct path list is a
  // distinct URL, so it cannot be cached. "initial" ships the whole route manifest
  // as one immutable /assets file instead. See docs/ops/vercel-html-caching-2026-10-08.md.
  routeDiscovery: { mode: "initial" },
  // Prerender only the routes that carry NO server-fetched content (none today), so a
  // static shell + meta() is the whole SEO payload and nothing server-rendered
  // can go stale. /city/:slug (the homepage) and /festivals DO dehydrate live
  // content in their loaders, so they moved to on-demand SSR + tagged ISR
  // (taggedData + headers()=cacheHeaders) — edge-cached and purgeable on content
  // change via /api/revalidate. Build-time prerender froze them at deploy time
  // with no revalidation path (stale covers/cancellations until the next deploy);
  // ISR fixes that. Detail routes + the catchall are on-demand SSR too.
  async prerender() {
    // Everything left here carries NO server-fetched content: hand-written
    // copy and internal links only. (The FAQ page left in S3b: 301 to the Learn page. /parties + /classes left this
    // list in site structure S2c: they now SSR a "this week" event list.) (The three all-prose
    // party landing pages were retired in site structure S2a: 301 to /parties
    // in vercel.json.) A static
    // shell plus per-page meta()/JSON-LD is their whole SEO payload and nothing
    // server-rendered can go stale.
    //
    // OFF this list and on on-demand SSR + tagged ISR instead: /city/:slug,
    // /festivals, /parties, /classes, and the 9 event-bearing landing pages
    // (/london-bachata-guide, /learn-bachata-london, the 7
    // /bachata-london-{weekday} pages). They all dehydrate a live events list,
    // which build-time prerender either froze at deploy time or -- for the
    // landing pages, whose sections were client-only -- shipped EMPTY as the
    // indexed HTML. ISR + the `seo-landing` cache tag fixes both.
    return [];
  },
  // SPIKE: prerender() returns [] today; on Workers its build step cannot find the
  // server bundle (it is a dynamic chunk of the worker entry), so skip it there.
  ...(process.env.CF_WORKERS === "1" ? { prerender: false } : {}),
} satisfies Config;
