# face-photo3 a3 handover (dancer photo screen and sign-up photo step)

PR: #3761 (opened by the bot). Branch: claude/face-photo3-a3.

Done: everything in both briefs (a3 and a3fix).

Drawn-line count of `PhotoScreen.tsx` against `prototype/face-photo3/screens/PhotoScreen.tsx` at 677065ec9: 101 drawn lines, removed 1, added 4 (allowed 3 and 15; before this fix 7 and 32). The rule's own script is not in this repo, so the count was made with a copy written from the brief's description; it gives the brief's 101 / 7 / 32 on the old head.

Where the extras went:
- `photoFlow.ts`: `rememberPhoto()` keeps, per photo, who picked it, the uploaded address and a save that landed late. `replacePhoto()` reads it, so the drawn call stays. A photo nobody is named for is never saved.
- `uploadFailure.ts`: `plainUploadCause()` turns a raw server message into plain words before the error leaves photoFlow, so the drawn `throw faceSendError(cause)` stays.
- `usePhotoPage.ts` (new): the picked and wrong-file counts, the scroll to the failure reason, and `claim(photo)`.
- `photoScreenDeps.ts` needed no change.

Left: the PR description. `gh pr edit` is refused in cloud sessions and the task forbids gh api, so the text under the line below has to be pasted into #3761 (both description checks exit 0 on it). The preview URL is not in it, and CI results were not seen from here.

tsc run on 3762070: 0 errors in branch files (0 in the repo). The commit after it is docs only.

---

## Summary
- The dancer app photo screen now uses the shared uploader (`src/components/profile/FaceUploader.tsx`), as in the approved drawing (`claude/face-photo3-draw` at 677065ec9). The sign-up photo step has one "Upload photo" button ("Choose another photo" once there is a photo).
- "Saving" always ends. There was no time limit before, so one was added in `photoFlow.ts`: upload 60 s, save 20 s, the signed-in question and deleting the old photo 5 s each. After the limit the screen shows the drawn failed words and "Try again". An answer that lands late does not redirect, and "Try again" does not send it a second time. If the first save is still unanswered at "Try again", the same address is sent again.
- A photo is saved only to the person who picked it. Just before the save the screen asks who is signed in now; anybody else, or nobody, gets "You were signed out, so your new photo was not saved" and Sign in.
- Kept from the old screen: `?return=` and `?back=`, sign out before sign in again, the count names, and plain words instead of raw server messages.

### Added to the drawing
- `PhotoScreen.tsx` is the drawn file: 1 of its 101 drawn lines changed, 4 lines added. Everything else sits beside it in `photoFlow.ts`, `uploadFailure.ts` and `usePhotoPage.ts`.
- Phones up to 600px high, sign-up look: slightly shorter buttons and a smaller gap above the title. Without this the reason a save failed sat behind the four buttons at 320x568.
- When a save fails the page scrolls to the reason, and an unfinished profile gets 80px of room at the bottom, for the same problem in the other looks.

### For the reviewer
- Gone with the old screen, as drawn: the "Your camera is blocked" line, the separate "Take photo" button, the round crop box.
- `photoFace2.test.tsx` and much of `PhotoScreen.test.tsx` tested the removed crop, zoom and refusal screens. `FaceUploader.test.tsx` covers those inside the uploader; the rewritten `PhotoScreen.test.tsx` and `photoWayBack.test.tsx` cover the brief's failure list a to g.
- `journeyChecks.ts` now allows the uploader's own 96px live photo. The rule says every dancer photo is a `PersonAvatar`; the drawing has its own disc here.
- `screenTitles.test.tsx`: the title is now the page's h1 above the card, as drawn (it was an h3 inside it).
- `scripts/screen-check.cases.mjs` still drives the old photo screen (old button ids, camera-blocked case). It is outside the files a dancer-app PR may touch, so it needs its own small PR.
- 22 files, over the first brief's 12. Most of the lines are deleted old screen, CSS and tests.

## Verified on real data
- Shapes surveyed: read-only counts on `dancer_profiles.avatar_url`: 407 rows, 150 with no photo, 257 https photos (151 of them the person's own upload), 0 blank, 0 other. Tested: no photo, own upload, and a photo that is not the person's own upload (replaced, never deleted), across 8 profile shapes.
- Checks run: typecheck, production build, knip, dancer-area isolation and mojibake pass. `photo.spec.ts` passes with the poster flags off (10, 1 skipped) and on (10, plus the sign-up step 8 test, which also needs `VITE_ENABLE_DANCER_ONBOARDING_V3`). Unit tests, whole suite on 3762070: 44635 passed, 17 failed in 5 files this PR does not touch (4 contract files that need the live database, and `tests/integrityCouldNotRun.test.ts`), the same 17 as before this fix. `check:images` in strict mode is red on pictures without a loading attribute, none in this PR's files. `check:bundle-budget` (cannot read the alias block in `vite.config.ts`) and `check:lazy-route-css` are red, and a build of main fails both the same way.
- NOT verified: real sign-in, real upload and real save (all faked here); the face model on a real face; `tests/e2e-build` (its photo step was updated, not run); the bundle budget (its check cannot run on main either); the preview was not opened. No separate /code-review was run; the author read the diff through.

## Phone QA
- Sizes checked: 390x844, 320x640 and 320x568 on the sign-up photo screen; 390x844 on the Edit route; 320x568 on sign-up step 8 at /app/welcome.
- Walked: start, move the photo, preview, failed upload, failed save, offline and wrong file, in a browser with a fake server, with the poster look on and off. The main button of every sign-up step is on screen without scrolling and nothing spills sideways.
- Not verified: a real phone, HEIC from an iPhone, and the refused, signed-out and "try again tomorrow" states in a browser (unit tests only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEM8rbNMTxkkHgEmpX
