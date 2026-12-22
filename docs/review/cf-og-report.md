# Spike 3 report: share cards on Cloudflare Workers without sharp (throwaway)

Branch `claude/cf-og` (from `claude/cf-spike2`), brief `docs/briefs/cf-og.md` (brief-version 2, sha bc0f70db),
run 2026-12-22, ticket dt_b40735563f4c. **Never merge. Nothing deployed** (no `wrangler login`; dry run only).
Docs: `developers.cloudflare.com`, `workers.cloudflare.com` and the live site are still blocked by this
session's network policy (HTTP 403 from the agent proxy), so limits below are quoted from the brief / known
Workers Paid figures and must be re-checked against current docs before a real deploy.

## Answer

| Done-when item | Verdict |
|---|---|
| `CF_WORKERS=1` build passes | **PASS** (exit 0, ~50 s) |
| Local workerd returns 200 `image/jpeg` from `/api/og/card` for a real event, not a redirect | **PASS for the text card** on 4 live events (real `event_view_p5` data, real Inter fonts, rendered by the shim inside workerd). **NOT PROVEN for a cover card inside workerd**: every live cover is on `media.bachatacalendar.co.uk`, which this sandbox cannot reach, so the route correctly answers `X-OG-Fallback: cover-unfetchable` with the text card (200 JPEG). The cover path IS proven through the same shim code in Node on two real prod covers (below). |
| Every case in the compare script renders | **PASS**: 22/22, same dimensions as real sharp, all JPEG |
| Visible differences recorded | see "Differences from real sharp" |
| Exact build + deploy commands | below |

## What changed

| File | Change |
|---|---|
| `workers/sharp-shim.ts` (new) | Implements only the sharp calls `app/lib/ogCardRender.ts` makes: `create`, `text` (Pango `<span foreground letter_spacing>` markup, `fontfile`, dpi 72; drawn by resvg with that TTF, cropped to ink as libvips does), buffer input JPEG/PNG/WebP/GIF/SVG, `.rotate()` (EXIF orientation 1-8, own APP1 parser), `.resize` inside/cover/withoutEnlargement (squoosh lanczos3, premultiplied), `.flatten`, `.blur(sigma)` (3-pass box approximation of a Gaussian, O(pixels)), `.linear`, `.composite` (left/top and gravity centre, Porter-Duff over), `.metadata()` (width, height, orientation, format), `.png()` (stored-deflate PNG; buffers it made map back to their pixels through a WeakMap, so the renderer's many PNG round trips never decode), `.jpeg({quality})` (mozjpeg). Wasm: `@jsquash/jpeg` (enc+dec), `@jsquash/png` (dec), `@jsquash/webp` (dec), `@jsquash/resize`, `@resvg/resvg-wasm`; `omggif` (pure JS) for GIF frame 1. All imported as compiled `?module` wasm (workerd cannot compile wasm bytes at runtime). No Node native modules, no paid Cloudflare product. |
| `vite.config.ts` | `sharp` alias for `CF_WORKERS` builds now points at the shim instead of the stub. Vercel build unchanged (real sharp). |
| `workers/app.ts` | `/__spike/og` route and its import removed (it was the only user of `og-spike.ts`). |
| `workers/sharp-stub.ts`, `workers/og-spike.ts` | Deleted (nothing else used them). |
| `package.json`, `package-lock.json` | + `@jsquash/jpeg`, `@jsquash/png`, `@jsquash/webp`, `@jsquash/resize`, `omggif`. |
| `workers/spike-compare-cards.mjs` (new) | Bundles the UNCHANGED renderer twice with esbuild (real sharp / shim) and renders every case with both. |
| `docs/review/cf-og/*.png` (new) | Side-by-sides, left real sharp, right shim: `fallback-emoji-accents`, `branded-portrait`, `wholeflyer-exif6`. Synthetic covers only (no real flyer committed). |

`app/lib/ogCardRender.ts`, `app/routes/api.og.*`, `wrangler.jsonc` untouched.

## Fonts on workerd (brief item 3): works, with one trap the shim handles

`node:fs` `writeFile` + `rename` into `tmpdir()` works on workerd (compat date 2026-12-01, `nodejs_compat`):
the first card rendered. **But `/tmp` is per request.** Measured: request 1 wrote
`/tmp/og-font-Inter-SemiBold-….ttf`; a later request that needed `Inter-Regular` for the first time got the
renderer's module-level cached path and then
`ENOENT ... path: '/tmp/og-font-Inter-Regular-d3641a4ba1f6.ttf'` -> `render-error` 302. Fix, in the shim only:
font bytes are cached per path in the isolate, and if the file is gone the shim uses the bundled TTF matching the
`og-font-<name>-<digest>.ttf` name (the same `?bytes` modules the renderer imports, so no second copy). After it:
10/10 live-event requests 200.

## Compare script

Command: `node workers/spike-compare-cards.mjs --write-png --real <prod cover 1 (JPEG)> --real <prod cover 2 (WebP)>`
(the two `--real` files are public Supabase-storage covers of live events, downloaded to the scratchpad, not committed).
Exit 0. Output (times are Node on this container, second warm run):
```
case                     sharp bytes  shim bytes  sharp WxH   shim WxH    meanΔ   >16Δ %   sharp ms / shim ms
fallback-title-only      12586        13362       1200x630    1200x630    0.42    0.56     54 / 92 
fallback-date-venue      19156        20023       1200x630    1200x630    0.93    1.24     51 / 83 
fallback-long-title      19901        21000       1200x630    1200x630    1.05    1.50     56 / 83 
fallback-emoji-accents   25668        25874       1200x630    1200x630    5.53    4.04     56 / 85 
branded-portrait         41352        49380       1200x630    1200x630    3.04    2.26     101 / 219 
branded-landscape        45527        56321       1200x630    1200x630    5.11    3.38     194 / 337 
branded-webp-emoji       44112        53902       1200x630    1200x630    5.92    3.86     154 / 266 
image-card-landscape     66147        86553       1200x630    1200x630    3.08    0.38     130 / 271 
wholeflyer-portrait      132731       151050      960x1200    960x1200    2.54    0.16     307 / 673 
wholeflyer-landscape     41727        53160       960x540     960x540     2.88    0.52     186 / 467 
wholeflyer-webp          88369        120105      960x960     960x960     3.61    0.36     268 / 563 
wholeflyer-exif6         132484       152617      960x1200    960x1200    2.65    0.16     325 / 705 
wholeflyer-gif           144882       211876      960x1200    960x1200    7.21    4.04     325 / 670 
wholeflyer-fallback      16432        17768       960x1200    960x1200    0.80    0.63     132 / 281 
tall-portrait            132731       151050      960x1200    960x1200    2.54    0.16     308 / 691 
tall-exif6               132484       152617      960x1200    960x1200    2.65    0.16     349 / 694 
real1-branded            93438        106230      1200x630    1200x630    8.15    10.99    130 / 258 
real1-wholeflyer         126962       144738      960x541     960x541     5.29    4.86     191 / 417 
real1-image              162017       183848      1200x630    1200x630    3.76    0.97     157 / 304 
real2-branded            94233        114796      1200x630    1200x630    8.51    12.03    149 / 297 
real2-wholeflyer         205215       254132      960x1200    960x1200    5.10    5.58     355 / 810 
real2-image              77008        93921       1200x630    1200x630    2.61    3.56     122 / 248 

all cases rendered (JPEG, same dimensions as real sharp)
```
meanΔ = mean of the per-pixel max channel difference (0-255); >16Δ % = share of pixels differing by more than 16.

## Differences from real sharp (visible)

1. **Emoji**: real sharp draws colour emoji (Pango falls back to a system emoji font on this container); the shim
   draws Inter's `.notdef` boxes (`fallback-emoji-accents.png`). Whether production Vercel sharp has an emoji
   font is NOT PROVEN. Accents (ñ é è û) are identical.
2. **Photo detail**: covers are resampled by squoosh lanczos3 instead of libvips (shrink-on-load + lanczos3), so
   fine texture differs (real covers: 8-12 % of pixels > 16 on the branded card, concentrated in sparkle/noise
   detail; side-by-side of a real flyer looked identical by eye). Layout, crop, text placement and sizes match.
3. **Blur**: 3-box approximation vs a true Gaussian on the whole-flyer backdrop: invisible at sigma 22.
4. **JPEG bytes**: shim JPEGs are 6-47 % larger at the same quality (mozjpeg defaults differ from sharp's
   `mozjpeg: true` preset). All whole-flyer cases stay under the 300 KB ladder budget (largest 254 KB), but a
   heavier flyer would step down the quality ladder sooner.
5. Animated WebP and EXIF orientation inside WebP/PNG are not handled (JPEG EXIF only; GIF frame 1 only).

## Local workerd run (real events, `event_view_p5` from prod, read-only)

```
live party webp     default 200 image/jpeg 17188B jpeg 1200x630 fallback=cover-unfetchable app;dur=686, worker;dur=687
live party webp     tall    200 image/jpeg 17188B jpeg 1200x630 fallback=cover-unfetchable app;dur=496, worker;dur=498
live festival webp  default 200 image/jpeg 16979B jpeg 1200x630 fallback=cover-unfetchable app;dur=556, worker;dur=557
live festival webp  tall    200 image/jpeg 16979B jpeg 1200x630 fallback=cover-unfetchable app;dur=498, worker;dur=498
live course webp    default 200 image/jpeg 20094B jpeg 1200x630 fallback=cover-unfetchable app;dur=299, worker;dur=301
live course webp    tall    200 image/jpeg 20094B jpeg 1200x630 fallback=cover-unfetchable app;dur=253, worker;dur=254
live party jpg      default 200 image/jpeg 13444B jpeg 1200x630 fallback=cover-unfetchable app;dur=257, worker;dur=258
live party jpg      tall    200 image/jpeg 13444B jpeg 1200x630 fallback=cover-unfetchable app;dur=241, worker;dur=241
ended class webp    default 200 image/jpeg 13362B jpeg 1200x630 fallback=card-data-unavailable app;dur=395, worker;dur=396
ended class webp    tall    200 image/jpeg 13362B jpeg 1200x630 fallback=card-data-unavailable app;dur=222, worker;dur=222
```
(`ended class` has no public snapshot -> `card-data-unavailable` text card, as on Vercel.) Every response:
200 `image/jpeg` 1200x630, no redirect. `cover-unfetchable` = the sandbox cannot reach `media.bachatacalendar.co.uk`.
`kind=image&src=<supabase storage url>` still answered `image-source-unfetchable` in ~1 ms (rejected before any
fetch; not investigated, NOT PROVEN).

## CPU time and bundle size vs Workers Paid

- `npx wrangler deploy --dry-run -c build/server/wrangler.json`: **Total Upload 15636.75 KiB / gzip 4134.06 KiB**
  (spike 2: 14646.53 / 3809.66, so +324 KiB gzip). Workers Paid limit 10 MB compressed: fits, ~40 %.
  Wasm in the bundle: resvg 2420 KiB, mozjpeg_enc 246, png 177, mozjpeg_dec 163, webp_dec 135, resize 34.
- CPU: in Node the shim takes 83-92 ms for a text card, 220-340 ms for a branded card, 560-810 ms for a
  whole-flyer card (about 2x real sharp). workerd wall time for the text card was 220-690 ms including the
  Supabase round trip. Workers Paid default CPU limit is 30 s per request (raisable), so this fits with a wide
  margin. **Real CPU time on Cloudflare's edge: NOT PROVEN** (no deploy).

## Build and deploy commands

```
npm ci --ignore-scripts          # .npmrc legacy-peer-deps=true, from spike 2
CF_WORKERS=1 VITE_SUPABASE_URL=https://stsdtacfauprzrdebmzg.supabase.co \
  VITE_SUPABASE_PUBLISHABLE_KEY=<publishable/anon key> npx react-router build
# local: put SUPABASE_URL, SUPABASE_ANON_KEY, REVALIDATE_SECRET in build/server/.dev.vars, then
CF_WORKERS=1 npx vite preview --host 127.0.0.1 --port 8788 --strictPort
npx wrangler deploy -c build/server/wrangler.json --name bc-spike-tmp \
  --var SUPABASE_URL:https://stsdtacfauprzrdebmzg.supabase.co --var SUPABASE_ANON_KEY:<publishable key>
printf %s "<a throwaway secret>" | npx wrangler secret put REVALIDATE_SECRET -c build/server/wrangler.json --name bc-spike-tmp
```
workers.dev only (`workers_dev: true`, no `routes`, no custom domain).

## NOT PROVEN

- A cover card (branded / whole-flyer) rendered INSIDE workerd from a live cover (sandbox cannot reach the media host).
- Pixel comparison against the live site (live site blocked); compared against real sharp running the same renderer instead.
- Edge CPU time, and anything on a real deploy.
- Emoji on production Vercel sharp.
