# Spike report: Cloudflare Workers test run (local only)

Branch `claude/cf-spike-local`, brief `docs/briefs/cf-spike-local.md` (brief-version 2), run 2026-12-22.
Never merge. Nothing was deployed and no account was used: no `wrangler login`, and a dry run only.

## Answer

**Not yet a no-visible-change swap. It is reachable.** The React Router app builds for Workers and renders
server-side in the local Workers runtime (workerd). That took 4 config files and one render-path change.
Five things block parity, each listed under "Work still needed":
1. Redirects (`vercel.json`) and `middleware.ts` do not run on Workers.
2. `sharp` cannot load.
3. Cache-tag purge silently does nothing.
4. Old asset files 404 unless they are carried over.
5. Vercel-only headers are ignored.

| # | Test | Verdict |
|---|------|---------|
| 1 | Render in the local Workers runtime | **FAIL** (works for SSR; real-data pages, redirects and middleware not at parity) |
| 2 | Share cards without `sharp` | **PASS** (feasibility; small visible line-spacing difference to tune) |
| 3 | Old tab loads its old assets | **PASS** locally (needs a deploy step that carries old assets over) |
| 4 | Cache purge by tag | **NOT PROVEN** (needs a real account; today's purge path silently does nothing on Workers) |
| 5 | Bundle size and CPU against Workers Paid | **PASS** on Paid (would FAIL on Free) |

## Setup: what changed and why

Docs: `developers.cloudflare.com` is blocked in this session's network, so the config follows the official
`create-cloudflare` React Router template (`templates/react-router`, from npm) and the plugin's own source.

- `package.json` / lockfile: `vite` 5.4 -> **7.3.8** (the plugin needs Vite >= 6.1), `@cloudflare/vite-plugin`
  **1.72.3**, `wrangler` 4.176.2, `@resvg/resvg-wasm` 2.6.2 (test 2). The install needed `--legacy-peer-deps`
  because `vitest` 1.6 pins Vite 5. Vitest was **not** upgraded or run.
  - Plugin **2.x** was tried first. It refuses `wrangler.jsonc` and wants a new `cloudflare.config.ts`. It
    also documents React Router **v8**, and this repo is on 7.18.7, so it stayed on 1.x.
- Everything is behind `CF_WORKERS=1`. With the flag unset, the Vercel build config is unchanged, apart from
  Vite 7.
- `react-router.config.ts`: with CF, no `vercelPreset`, `future.v8_viteEnvironmentApi: true`, and
  `prerender: false`. With prerender on, the build crashed ("Server build file not found in manifest").
  `prerender()` returns `[]` today, so nothing is lost.
- `vite.config.ts`: with CF, adds `cloudflare({ viteEnvironment: { name: "ssr" } })`. The `manualChunks` rules
  move to `environments.client`, because on the shared build they split the server bundle and broke the build.
  `sharp` is aliased to `workers/sharp-stub.ts`.
- `wrangler.jsonc` (new): `nodejs_compat`. The only vars are the **public placeholder** Supabase values already
  in `.github/workflows/e2e-smoke.yml`.
- `workers/app.ts` (new): the template entry, plus a `Server-Timing: worker;dur=` header and a spike-only
  `/__spike/og` route (test 2).
- `workers/og-spike.ts` and `workers/sharp-stub.ts` (new; extra files, as the brief allows).
- `app/entry.server.tsx`: on workerd, `react-dom/server` resolves to the Web Streams build, which has **no
  `renderToPipeableStream`**. Added `handleRequestWebStreams`, which keeps the same nonce, CSP header and meta,
  bot `allReady` wait, noindex and `finalizeDocumentCacheHeaders`. The Node path is unchanged.
  Known gap: its `</head>` splice decodes a chunk without `stream:true`, which is fine for the ASCII head but
  should be hardened.

Build: `CF_WORKERS=1 VITE_SUPABASE_URL=… VITE_SUPABASE_PUBLISHABLE_KEY=<CI placeholder> npx react-router build`
gives exit 0 in about 45 s. Run: `CF_WORKERS=1 npx vite preview --port 8788 --strictPort` (workerd through
Miniflare).

## Test 1: Render — FAIL (partial)

**Data caveat:** no real Supabase publishable key exists in the repo or CI. Only the e2e placeholder does, so
every data loader fails with `Invalid API key`. That error came **from the real Supabase API**, which proves
outbound `fetch` from workerd works. Data pages therefore render their error document, and **real-data
rendering is NOT PROVEN**. IDs used are synthetic.

`bash walk.sh` (curl with `-D` headers), final build:

| Path | Status | Server time (`Server-Timing worker;dur`) | Notes |
|---|---|---|---|
| `/` | 307 -> `/city/london-gb` | 131 ms (first request, cold) | redirect logic works |
| `/city/london-gb` | 500 | 294 ms | full HTML (10.7 KB), CSP nonce, `no-store`, `X-Robots-Tag: noindex`; loader `Invalid API key` |
| `/event/<uuid>` | 500 | 45 ms | same, `resolvePublicEventRef: Invalid API key` |
| `/dancers/<uuid>` | 500 | 72 ms | same |
| `/london` (legacy city, 308 on Vercel) | 404 | 13 ms | `isRealCitySlug` needs data, so 404 here |
| `/london-gb/dancers` (a `vercel.json` redirect) | **404** | 6 ms | **308 on Vercel; the 32 `vercel.json` redirects do not exist on Workers** |
| `/privacy` (no data) | **200** | 5 ms | full page, `Cache-Control: public, max-age=0, must-revalidate`, `Vercel-CDN-Cache-Control: public, s-maxage=3600, …` |
| `/sitemap.xml` | 500 | 68 ms | "sitemap generation failed" (data) |
| `/api/ics/calendar` | 500 | 38 ms | `[ics/calendar] rpc_error Invalid API key` (data) |
| `/assets/entry.client-<hash>.js` | 200 | – | `Cache-Control: public, max-age=0, must-revalidate`, which is not immutable |

Node and Vercel APIs that fail or do nothing on Workers:
1. **`sharp`** (native libvips): `Could not load the "sharp" module using the linuxnull-x64 runtime`. The server
   build is one bundle, so this took down **every** route with a 500 until it was stubbed.
2. **`react-dom/server` `renderToPipeableStream`**: `server_browserExports.renderToPipeableStream is not a
   function`. Fixed in `entry.server.tsx` (above).
3. **`vercel.json` redirects (32), headers (4) and `middleware.ts`** (Vercel Edge middleware for bot and OG
   routing) do not run. They would need porting into the Worker, or to Cloudflare redirect and transform rules.
4. **`Vercel-CDN-Cache-Control`** and **`Vercel-Cache-Tag`** headers are Vercel-only. Cloudflare reads
   `Cloudflare-CDN-Cache-Control` / `CDN-Cache-Control` and `Cache-Tag`.
5. **`@vercel/functions` `invalidateByTag` / `dangerouslyDeleteByTag`**: on Workers, `getContext().purge` is
   undefined, so they **resolve without doing anything** (test 4).
6. **`VERCEL_DEPLOYMENT_ID` / skew-protection env**: absent, so the skew cookie and `?dpl=` pin are off (test 3).
7. **`node:stream`, `node:crypto` `randomBytes`, `@react-router/node`, `process.env`**: these **work** under
   `nodejs_compat`. No failures seen.

## Test 2: Share cards without `sharp` — PASS (feasibility)

New: `workers/og-spike.ts` copies the layout of `buildFallbackCard` (event card, no photo) and `buildImageCard`
(dancer/photo card) into one SVG. **resvg compiled to WebAssembly** rasterises it inside workerd, using the
same Inter TTFs, embedded via `?bytes`. Old: the real `app/lib/ogCardRender.ts` functions, run in Node with
`sharp`, on the same input. The dancer photo is synthetic (800x1000 JPEG), because real data could not be read.

Side by side: `docs/review/cf-spike-local/event-card-old-vs-new.jpg` and `docs/review/cf-spike-local/dancer-card-old-vs-new.jpg`.

| Card | Old (sharp, Node) | New (resvg-wasm, workerd: runs 1/2/3) | Mean abs pixel diff (0–255) |
|---|---|---|---|
| Event | 85 ms, 20,010 B JPEG | 82 / 27 / 49 ms, 31,470 B PNG | 8.23: same text, but **line spacing is larger** (resvg line boxes vs Pango ink boxes); needs tuning |
| Dancer | 64 ms, 11,599 B JPEG | 175 / 146 / 163 ms, 199,477 B PNG | 0.37: visually identical |

Bundle cost: `index_bg.wasm` adds **2.48 MB** raw. The fonts are inlined into the worker entry.
resvg outputs **PNG only**, so dancer cards are about 17x larger than today's JPEG. A WASM JPEG encoder (for
example jSquash/mozjpeg) would be needed to keep the bytes. Times come from `performance.now()` in local
workerd. In production workerd the clock only advances on I/O, so treat them as indicative.
Not ported: the branded, tall and whole-flyer card variants (`buildBrandedImageCard`, `buildTallCard`,
`buildWholeFlyerCard`), `clampToCanvas` metadata reads, and the `/api/og/bake` upload path.

## Test 3: Old tab loads its old asset files — PASS (locally)

Today, `app/skewCookie.ts` writes a `__vdpl` cookie, and Vercel uses it to serve the old deployment's assets.
Workers has no such cookie. Static Assets serves only the current version's files.

Proof: build A, then build B with different client defines (`VITE_ENABLE_STALE_TAB_REFRESH=1 VITE_ENABLE_GOING=1`).
399 JS files differ.
```
build B only:                      /assets/entry.client-BfVnNJpy.js status=404 type=text/html
build B + build A assets copied:   /assets/entry.client-BfVnNJpy.js status=200 type=text/javascript
```
Hashed names never collide, so the deploy step must **carry the previous N builds' `/assets/*` into the new
upload**, for example by restoring them from R2 or a cache. An alternative is Cloudflare version affinity
(`Cloudflare-Workers-Version-Overrides`), which only a real account can test. Size cost: one build's
`build/client/assets` is 34 MB *including source maps*. Exclude the maps from the upload.
Also note: an unknown `/assets/*` path returns the SPA 404 **HTML** (`text/html`, `no-store`), not a JS 404.

## Test 4: Cache purge by tag — NOT PROVEN

Local proof possible: only the negative.
- `POST /api/revalidate` on workerd returns `401 {"ok":false,"reason":"unauthorized"}`. The route loads, but no
  secret was supplied, and none is added by rule.
- Code read: `node_modules/@vercel/functions/purge/index.js` makes `invalidateByTag` return
  `Promise.resolve()` when there is no Vercel context. **On Workers, `/api/revalidate` would answer success
  and purge nothing.** This is the biggest silent risk.
- The site already purges Cloudflare **by URL** (`app/cloudflarePurge.ts`, the tag-to-URL plan), which needs a
  zone API token.

Only a real account can prove:
- that `Cache-Tag` response headers are honoured for Worker-generated responses;
- the zone `purge_cache {tags:[…]}` call and its plan limits;
- how fast the purge propagates.
Miniflare has no zone purge API.

## Test 5: Bundle size and CPU — PASS on Workers Paid

`npx wrangler deploy --dry-run -c build/server/wrangler.json`: **Total Upload 14,599 KiB / gzip 3,796 KiB**.
`tar | gzip -9` agrees at 3.90 MB.
- Workers Paid size limit is 10 MB compressed: **PASS** with about 6 MB headroom. Workers Free (3 MB): **FAIL**.
- Biggest parts: `server-build` 4.66 MB, `vendor-maplibre` 1.42 MB, `vendor-supabase` 0.76 MB,
  `world-countries` 0.62 MB, `vendor-leaflet` 0.47 MB, resvg WASM 2.48 MB. Map libraries in the server bundle
  are wasted bytes.
- Startup: `npx wrangler check startup` profile is **35 ms** (11 samples) against the 1 s startup limit. The
  React Router server build is a dynamic import, so the first request pays its evaluation instead: 131–294 ms
  of wall time on the cold request.
- Per-request CPU: not measurable without an account. Local wall time per SSR request is 5–294 ms, with data
  loaders failing fast. Paid allows 30 s of CPU by default, so it passes easily. Free's 10 ms would fail.

## Work still needed (to reach "no visible change")
1. Port the 32 `vercel.json` redirects, 4 header rules and `middleware.ts` (bot/OG routing) into the Worker,
   or into Cloudflare rules.
2. Replace `sharp` in the whole OG pipeline (all card variants, plus metadata/resize), and add a JPEG encoder.
3. Rewrite purge: tag headers become `Cache-Tag`, and `/api/revalidate` calls the Cloudflare zone purge API.
   Make it fail loudly if the purge is a no-op.
4. Cache headers: `Vercel-CDN-Cache-Control` becomes `Cloudflare-CDN-Cache-Control`; `/assets/*` becomes
   immutable (via a `_headers` file).
5. Skew: a deploy step that keeps the last N builds' assets, or version affinity. `skewCookie.ts` and
   `skewAssetUrl.ts` become dead on Workers.
6. Upgrade vitest (or isolate it) for Vite 7, then run the full unit, e2e and lint chains.
7. Re-run test 1 with a real publishable key on real routes, with prod-shaped data.

## Risks
- A silent purge no-op (stale event pages after edits) if migrated without (3).
- Lost SEO redirects (308 becomes 404) if migrated without (1).
- Vite 5 to 7 is a major upgrade that touches the whole build, the chunk tuning and perf budgets. None of that
  was checked.
- Cloudflare docs could not be read in this session (network policy), so the plan limits quoted above come
  from the wrangler output and from memory, and need re-checking.
