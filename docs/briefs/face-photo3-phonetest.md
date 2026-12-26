# Brief: phone test page for the photo cut-out in a background worker (throwaway, never merged)
Brief-version: 2
Branch: claude/face-photo3-phonetest
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 2 files, about 150 lines
Design: none: a throwaway developer test page under public/, never merged; plain HTML, no styling work (no screen: none (db/docs/ci))

## Goal
Find out on a real iPhone and a mid-range Android whether the person cut-out can run inside a web worker, and how long it takes. An earlier cut-out on the main thread crashed a phone. The PR stays a draft and is never merged.

## What main lacks
- A static test page that times the selfie_multiclass cut-out in a web worker on a real phone -- grep: phonetest-cutout

## Files
- public/phonetest-cutout/index.html (new)
- public/phonetest-cutout/worker.js (new)

## What to build
1. public/phonetest-cutout/index.html: plain page, viewport meta, one file input (accept="image/*"), two radio choices "Classic worker" (default) and "Module worker", a log box with large text, and a canvas preview of the cut-out on a solid colour (#1f1147).
2. On pick: createImageBitmap, shrink so the longest side is at most 1024px, transfer the ImageBitmap to a new worker.
3. public/phonetest-cutout/worker.js: ONE file that runs both as classic and as module worker (no static import or export). Load with `await import('/mediapipe/0.10.14/vision_bundle.mjs')`, then FilesetResolver.forVisionTasks('/mediapipe/0.10.14/wasm'), then ImageSegmenter with model '/mediapipe/models/selfie_multiclass_256x256.tflite', runningMode IMAGE, outputCategoryMask true, outputConfidenceMasks false. Keep every pixel whose category is not 0 (background). Read src/modules/raffle-win/profile/cutout.ts and src/lib/facePhoto.ts first for how the bundle is loaded; do not change them. Do NOT add the model file: the reviewer adds it to the preview branch.
4. The worker posts each stage as it happens (bundle loaded, model loaded, segmented, done) with milliseconds. Every failure posts the error name and message. Try delegate GPU first, on failure fall back to CPU, and post which ran.
5. The page logs: navigator.userAgent, picked size, shrunk size, each stage time, total time, and "NO REPLY after 60s" if the worker goes silent. A counter ticks every 100ms on the page; log the longest gap seen during the run (shows whether the page froze). Keep the last stage in localStorage and on load show "last run stopped at: <stage>" when the last run did not reach done, so a crash or reload is visible. A "Copy results" button copies the log.
6. No network calls other than same-origin assets. The page says in words that the photo never leaves the phone.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: the page needs no sign-in and works the same for anyone with the link.
- No signal: a failed model or bundle load logs the error and the stage; picking again retries.
- Reload or Back: on load the page shows the stage the last run reached, so a crash is visible.
- Second save: n/a because nothing is saved or uploaded; a second pick starts a fresh worker and clears the log.
- Account type: n/a because there are no accounts on this page.
- Off or not loaded: if Worker or createImageBitmap is missing, or the model file is absent (404), the log says so in words.

## Done when
One push; the PR is a draft; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
