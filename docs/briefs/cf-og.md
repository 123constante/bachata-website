# Brief: Cloudflare spike: share cards without sharp
Brief-version: 2
Branch: claude/cf-og
Lane: careful, Opus. Repo 123constante/bachata-website. One DRAFT PR, never merged.
Size: 8 files, 700 lines
Design: no screen: none (throwaway test run, nothing live)

## Start point
Branch from `origin/claude/cf-spike2` (NOT from main): `git fetch origin claude/cf-spike2 && git checkout -B claude/cf-og FETCH_HEAD`. Read `docs/review/cf-spike2-report.md` first. Never run `gh api` (it hangs on a permission prompt); read this brief with `git fetch origin brief/cf-og && git show FETCH_HEAD:docs/briefs/cf-og.md`.

## Goal
On a real Workers deploy `/api/og/card` redirects to the static image because `workers/sharp-stub.ts` throws. The live site returns a real JPEG. Make the existing renderer work on workerd, looking the same as live.

## What main lacks
- A Workers-safe replacement for sharp so /api/og/card renders a real card -- grep: sharp-shim

## Files
- vite.config.ts
- package.json
- package-lock.json
- workers/sharp-shim.ts (new)
- workers/spike-compare-cards.mjs (new)
- docs/review/cf-og-report.md (new)

Other files under workers/ and wrangler.jsonc may change if needed. Say which in the report.

## What to build (check current library and Cloudflare docs; do not rely on memory)
1. `workers/sharp-shim.ts`: implement only the sharp calls `app/lib/ogCardRender.ts` makes (read the whole file: create, text via Pango markup with `fontfile`, `letter_spacing` in 1024ths and dpi 72, composite with left/top and gravity centre, resize inside/cover, rotate (EXIF), flatten, blur, linear, svg input, metadata incl. orientation and pageHeight, png, jpeg with quality). Use wasm libraries that run in workerd (the spike already uses @resvg/resvg-wasm; pick JPEG, PNG, WebP and GIF decoders/encoder as the covers need). No Node native modules. No Cloudflare paid product.
2. In `vite.config.ts`, alias `sharp` to the shim for `CF_WORKERS` builds instead of the stub; delete `workers/sharp-stub.ts` and `workers/og-spike.ts` if nothing else uses them. The renderer and the og routes stay unchanged; the Vercel build stays on real sharp.
3. Fonts: the renderer writes the bundled TTFs to `tmpdir()` with node:fs. Prove that works on workerd (compatibility date / nodejs_compat) or handle it in the shim.
4. `workers/spike-compare-cards.mjs`: render the same inputs with real sharp and with the shim (title-only fallback, date + venue, long title, emoji/accented title, portrait cover, landscape cover, WebP cover, EXIF-rotated JPEG, whole-flyer and tall cards). Print size in bytes, dimensions, pixel difference and render time. Commit two or three side-by-side comparison PNGs under `docs/review/cf-og/`.
5. Report CPU time and compressed Worker bundle size against the Workers Paid limits.

## Do NOT touch
app/lib/ogCardRender.ts, app/routes/api.og.*, supabase/**, .github/**, vercel.json, middleware.ts, .env*, the density-exempt calendar files, src/components/ui/dialog.tsx.

## Done when
`CF_WORKERS=1` build passes; a local workerd run returns a 200 `image/jpeg` from `/api/og/card` for a real event (not a redirect), every case in the compare script renders, and `docs/review/cf-og-report.md` records command + output, the visible differences from real sharp, and the exact build and `wrangler deploy` commands (worker name `bc-spike-tmp`, workers.dev only, no routes). Anything not proven is written as NOT PROVEN with the reason. One push; DRAFT PR titled "SPIKE 3, do not merge"; CI may be red, do not spend time greening it. PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:). Last commit subject ends with the [worker-done ...] marker.
