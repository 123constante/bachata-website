# Brief: Raffle photo cut-out: failed CDN load must not reload the page (P309)
Brief-version: 2
Branch: claude/raffle-cutout-no-bounce
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 2 files, about 60 lines

## Goal
Stop the raffle winner photo step bouncing to the start when the cut-out library cannot load (owner flag VITE_ENABLE_RAFFLE_PHOTO_CUTOUT stays OFF; do not change it).

## What main lacks
- extends: cutout.ts load() must wrap the vision_bundle import in withOptionalAssetLoad -- grep: withOptionalAssetLoad
- a test that a failed cut-out load never calls attemptChunkReloadOnce -- grep: cutoutNoReload

## Files
- src/modules/raffle-win/profile/cutout.ts
- src/modules/raffle-win/profile/__tests__/cutoutNoReload.test.ts (new)

## What to build
1. Root cause: `load()` in cutout.ts does `await import(/* @vite-ignore */ `${MP_BASE}/vision_bundle.mjs`)` from a CDN. Prod CSP blocks the CDN, Vite fires `vite:preloadError`, `attemptChunkReloadOnce` (src/lib/staleChunk.ts) reloads the page, and the winner loses their place.
2. Wrap that dynamic import in `withOptionalAssetLoad(() => import(...))` exactly like the face detector loader (see how hasFace/loadFace does it in the same file). `loading` must still reset to null on failure and `cutOutPerson` must still resolve null.
3. New test cutoutNoReload.test.ts: mock the import to reject, call `cutOutPerson(file)`, assert it resolves null AND that a `vite:preloadError` event fired during the load is treated as optional (`isOptionalAssetPreloadError` true while in flight) and `attemptChunkReloadOnce` / location.reload is NOT called. The test must fail if the wrapper is removed.
4. Self-hosting the segmenter model: try `curl -fL https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite -o public/mediapipe/models/selfie_segmenter.tflite` and point `modelAssetPath` at `/mediapipe/models/selfie_segmenter.tflite` like the face model. If curl fails or the file is over 1 MB, skip this step, keep the CDN URL and say so in the PR body (NOT verified). Do not self-host vision_bundle.mjs differently from the existing public/mediapipe/0.10.14 copy: use `/mediapipe/0.10.14` for MP_BASE only if that folder already holds vision_bundle.mjs and wasm (it does on origin/main); say which you chose.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
