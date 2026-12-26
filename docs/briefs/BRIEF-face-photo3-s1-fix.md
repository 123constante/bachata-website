# face-photo3 job A1 fix: red hook lint, a way out after a failed upload, two wrong messages

Brief-version: 2
Repo: 123constante/bachata-website
Branch: claude/face-photo3-s1 (already exists, PR #3748 open; check it out, push on top, never force-push)
Lane: careful
Size: 10 files, 400 lines
Design: the drawing, origin/claude/face-photo3-draw at 677065ec9, plus the Cancel link below (owner click 2026-12-26)

## What main lacks
- changes: the shared photo uploader on this branch -- grep: FaceUploader

## Files
- src/components/profile/FaceUploader.tsx
- src/components/profile/FacePhotoParts.tsx
- src/modules/areas/teacherProfileCheck/TeacherProfileCheck.tsx
- src/components/profile/__tests__/FaceUploader.test.tsx
- tests beside TeacherProfileCheck, OldPhotoSheet, PhotoStep, PersonFlow
- docs/handover/face-photo3-s1.md

## Fix 1: CI hook lint is red (7 new problems)
`node scripts/check-hook-lint.mjs` against origin/main reports:
- `src/components/profile/FacePhotoParts.tsx` line 188: react-hooks/set-state-in-effect (`FaceChecking`).
- `src/components/profile/FaceUploader.tsx` lines 534, 535, 550, 589, 626, 627: react-hooks/refs (cannot access refs during render).
Fix the code. No eslint-disable. No change in behaviour, sizes, words or colours.

## Fix 2: Cancel after a failed upload (owner click 2026-12-26)
After "Use this photo" fails, the uploader stays in the preview, so the page's Save, Skip and Back stay off and the teacher "Message us" block stays hidden.
While a failure shows, add a third quiet button "Cancel", same style as the other second buttons, last in the list. It drops the new photo, clears the failure and returns to idle. The live photo stays. The page is told it is no longer busy. Also offer it when the failure is "signed out". Not shown while saving.

## Fix 3: false "did not upload" on the teacher check
`src/modules/areas/teacherProfileCheck/TeacherProfileCheck.tsx`, `onBusy`: the page shows PHOTO_ERROR whenever the block goes idle without a url. With the new uploader that also happens after a refusal, a pick-another or Cancel, so it is false. The uploader shows its own failure and refusal words: remove the page's own photo error.

## Fix 4: wrong busy label
`FaceUploader.tsx`, the `ZoomConfirm` `busyLabel` says "Saving...". Nothing is saved at that point. Use `Checking your photo&hellip;`.

## Fix 5: restore three tests
The branch removed coverage of "a 7 MB photo" for `OldPhotoSheet`, `PhotoStep` (raffle) and `PersonFlow` (organiser). Compare with origin/main and restore those cases, adapted if needed. If main still has them unchanged, say so and do nothing.

## Failure list (a test for each)
- Upload fails, Cancel: idle, old photo shown, page told not busy.
- Signed out on upload, Cancel: idle, nothing sent.
- While saving, no Cancel.
- Teacher check: refusal then pick-another shows no page photo error; typed answers kept.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: the preview offers sign in and now also Cancel.
- No signal: "Use this photo" is off as now; after a failure, Cancel works offline.
- Reload or back: unchanged, the person picks the photo again; typed input on the page is kept.
- Second save: unchanged, the button is off while saving.
- Account type: same uploader for dancers, teachers, organisers and raffle winners.
- Off or not loaded: unchanged, a check that does not load lets the photo pass.

## Before the last push
`node scripts/check-hook-lint.mjs`, `npm run test:unit` for the touched folders, `npm run lint`, `npx tsc --noEmit -p tsconfig.app.json`. Append what you did to `docs/handover/face-photo3-s1.md`.
