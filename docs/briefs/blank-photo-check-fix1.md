# Brief: Blank photo check, review fixes (PR 2694)
Brief-version: 2
Branch: claude/blank-photo-check
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR (existing PR #2694; push to the same branch, do not open a new PR).
Size: 4 files, ~60 lines

## Goal
PR #2694 (refuse blank profile photos in uploadToR2 for bucket avatars) failed independent review. Fix exactly these, no more. First `git fetch origin claude/blank-photo-check` and build on its head.

## What main lacks
- dancer photo screen shows the blank message -- grep: BLANK_PHOTO_MESSAGE

## Files
- src/modules/dancer-app/screens/photo/uploadFailure.ts
- src/modules/dancer-app/screens/photo/__tests__/photoExits.test.tsx
- src/lib/blankness.ts (new vs main; exists on the PR branch)
- src/lib/__tests__/blankness.test.ts (new vs main; exists on the PR branch)

## What to build
1. uploadFailure.ts: add BLANK_PHOTO_MESSAGE (import from '@/lib/blankness') to the `CURATED` set so the dancer photo screen shows "That photo looks blank. Choose a photo that shows you." instead of "try again". Add a test in photoExits.test.tsx (or a small new case there) proving a blank-photo error shows that message.
2. blankness.ts, logos: organiser logos also upload to `avatars`, and a white logo on a transparent PNG must NOT be refused. Change the rule: composite alpha onto white AND onto black; the image is blank only if the luminance spread is < 3 on BOTH composites. A fully transparent image, an opaque flat image: both flat = blank. White-on-transparent logo: flat on white, varied on black = accepted. Keep the existing `luminanceSpread`/`isBlankImage` signatures working (sampler may now return both spreads or the pixel data; your call, keep BlankSampler injectable for tests). Update tests: white-logo-on-transparent accepted, all-transparent refused, opaque flat refused, dark real photo accepted.
3. blankness.ts, speed: use `createImageBitmap(image, { resizeWidth: 32, resizeHeight: 32, resizeQuality: 'low' })`, falling back to the plain call if that throws. Race the sampler against a 3 s timer that resolves null (accept, fails open). Clear the timer.
4. blankness.test.ts: add one test calling `uploadToR2(pngFile, 'avatars')` with NO injected sampler (jsdom has no createImageBitmap) and expecting the upload to go ahead (fails open).
Skip animated GIF handling. Use HTML entities for punctuation in any JSX (none expected). Run vitest on the touched tests and src/modules/dancer-app/screens/photo, plus tsc for touched files.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, src/lib/uploadToR2.ts, any file not listed under Files.

## Done when
One push; update the PR #2694 body so it has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:) (plain git cannot edit the PR: put the text in the handover and last commit body); tests green; last commit subject ends with the [worker-done ...] marker.
