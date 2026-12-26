# Brief: Delete the two person-photo face switches and the old code behind them
Brief-version: 2
Branch: claude/face-photo3-sweep-c2
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 15 files, 500 lines (mostly deletions)
Design: none. No screen changes: every screen looks and behaves exactly as it does today with both switches on.

## Goal
Both switches are on for everyone in production (`facePhoto` since 2026-12-13, `facePhoto2` since 2026-12-16). Delete them and every code path that only ran with them off. Behaviour = what production does today with `flags.facePhoto === true` and `flags.facePhoto2 === true`. Where the code says "facePhoto2 wins over facePhoto", keep the facePhoto2 path and delete the facePhoto-only path.

## What main lacks
- extends: facePhoto and facePhoto2 are still switches in featureFlags -- grep: facePhoto2

## Files
Earlier slices (#3704, #3705, #3711, #3737) already deleted the switch branches in the callers, the dancer photo screen and the shared uploader. This slice is the rest.
- src/lib: featureFlags.ts, facePhoto.ts, faceFrame.ts (comments only)
- src/components: AppChrome.tsx; profile/ OldPhotoSheet.tsx, FacePhotoParts.tsx, ZoomConfirm.tsx, oldPhotoSheetModel.ts, useFaceRefusal.ts (comments only in the last three)
- src/modules/raffle-win/profile: cutout.ts and __tests__/hasFace.test.ts
- tests: OldPhotoSheet.facePhoto2.test.tsx, AvatarUpload.facePhoto.test.tsx, photoCounts.test.tsx, photoFace.flag.test.tsx, photoFrame.flag.test.tsx, and any test that mocks either flag
- scripts/flag-expiry.json, scripts/dancer-area-isolation-allowlist.json (entries for test files you rename or delete)
Max 15 non-test source files. `git grep -nE "facePhoto2?\b|VITE_ENABLE_FACE_PHOTO"` must find nothing outside docs/, prototype/ and test file names when done.

## What to build
1. Remove `facePhoto` and `facePhoto2` from `flags` and from `scripts/flag-expiry.json`.
2. AppChrome and OldPhotoSheet: keep the flag-on path.
3. Delete `hasFace` from cutout.ts and its test if it has no importer (check first).
4. FacePhotoParts.tsx: the `v2` prop on FaceRule and FaceExamples and the words-less FaceRefusal box can go, with their callers' `v2` props, only where no screen changes.
5. Port the "spec styles" live-styling case into AvatarUpload.facePhoto.test.tsx (48px Remove, aria-live, the button while checking).
6. photoFrame tests keep asserting: the frame check is called once when an upload is retried.
7. Tests: keep every flag-on behaviour test (drop the flag mock); delete only flag-off tests. No new behaviour, no restyle.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/** (except the two json files listed), .env*, prototype/**, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because no behaviour changes; the existing flag-on tests stay green.
- No signal: n/a because no behaviour changes.
- Reload or Back: n/a because no behaviour changes.
- Second save: busy state still blocks Save and Continue on every caller (point 3); existing tests cover it.
- Account type: couple-act tick stays only where it is today.
- Off or not loaded: the face model failing to load still lets the photo through, as today.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
