# Brief: Sign-up step 8: the photo uploader runs inside the step (P772)
Brief-version: 2
Branch: claude/signup-photo-build
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 9 files, 400 lines
Design: https://claude.ai/artifact/S1PbF8dvTK27jHCzqrrdA1 (owner clicked "Build this" 2026-12-27). The spec is the drawn code itself: branch claude/signup-photo-draw, folder prototype/signup-photo/.

## Goal
Step 8 of sign-up opens a second screen and asks "Use this photo" twice. Run the shared FaceUploader inside step 8: one tap opens the picker, one "Use this photo" saves and moves to step 9.

## What main lacks
- step 8 runs the uploader inside the step -- grep: poster-signup-pin
- one shared send hook for both doors -- grep: useFaceSend

## Files
- src/modules/dancer-app/screens/onboarding/PosterSteps.tsx
- src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx
- src/modules/dancer-app/screens/photo/PhotoScreen.tsx
- scripts/screen-check.cases.mjs
- src/modules/dancer-app/screens/photo/useFaceSend.ts (new)
- src/modules/dancer-app/screens/onboarding/photoStep.css (new)
- src/modules/dancer-app/screens/onboarding/__tests__/posterScreenCheck.test.tsx
- tests/client/onboardingPosterPhotoBio.test.tsx
- tests/e2e/dancer-app/welcome-scroll.spec.ts (only if it breaks)

## What to build
1. Inventory first: add an INVENTORY.md section to the PR body listing each step 8 state (no photo, move/zoom, checking, refused, preview, saving, failed save, saved photo) with its coverage (test or screenshot) and a coverage count.
2. Take the two screen files AS DRAWN, byte for byte, then add only small things. Run `git fetch origin claude/signup-photo-draw`, then take `prototype/signup-photo/screens/PosterSteps.tsx` over `screens/onboarding/PosterSteps.tsx` and `screens/photoStep.css` into `screens/onboarding/photoStep.css`. A script refuses a build that rewrites them. If main changed PosterSteps.tsx since the drawing, keep main's change too. Copy nothing else from prototype/.
3. New module screens/photo/useFaceSend.ts: move send, retry, owner check, reuse of the already uploaded file, error words, photo counts and sign-out out of PhotoScreen.tsx. PhotoScreen and OnboardingV3 both use it. PhotoScreen behaviour unchanged. Never wrap send in OnboardingV3 run(): it swallows errors.
4. OnboardingV3, poster step 8: pass send, onSignIn, onStage (see prototype Step8.tsx for the shape). A successful save shows the new photo and moves to step 9. It must also set PHOTO_FLAG, else a reload on step 9 lands on "done" and skips bio.
5. Hide Back and Not now while checking or saving; a late save must not jump steps.
6. "Sign in again": sign out first, show a sign-out failure, return to the full /app/welcome query string.
7. A saved photo (claimed profile) continues with no save. "Use this photo" and "Choose another photo" show only in the idle stage. Cancelling the picker keeps the old photo.
8. Keep each count (photo_reached, v3_photo, photo_refused) counted exactly once. The non-poster flow keeps navigating to /app/me/photo, which stays working for every other door. No new switch.
9. Keep the drawing's scroll of a failed-save message above the pinned buttons. Also check the daily-limit, extra zoom confirmation and background removal (Skip) states inside step 8.
10. Update the step 8, Photo-added, Bio, Done, refused and camera-off cases in scripts/screen-check.cases.mjs to the new flow.
11. Tests must fail on today's code for: one tap opens the picker (no navigation), and one "Use this photo" reaches step 9. Typecheck new test files. At 390x844 it matches the drawing; at 320x568 the main button is visible without scrolling and nothing spills sideways (screenshots in the PR body).

Read this brief with git fetch and git show. Never run gh api (it hangs on a permission prompt).

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/** except screen-check.cases.mjs, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: existing sign-in gate; a session that ends mid-save shows "Sign in again" (item 6).
- No signal: uploader offline line; picked photo and crop kept; the save can be retried.
- Reload or Back: returns to step 8; the picked file is lost (browser limit); a saved photo stays; after a save, reload stays on step 9.
- Second save: buttons disabled while saving; continuing with a saved photo saves nothing.
- Account type: all sign-up roles get the same step 8.
- Off or not loaded: uploader off with "Try again" until the profile loads.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
