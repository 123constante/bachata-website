# face-photo3 s1 handover

PR: #3748 (opened by the bot). Branch: claude/face-photo3-s1.

Done: the shared uploader, its parts, the strict face rules, findFace, the cut-out seam, AvatarUpload, PosterQuestions, the isolation seam, tests. The other six callers already passed the busy signal and needed no change.

Left for later jobs: OldPhotoSheet, PersonFlow, raffle PhotoStep and the dancer app photo screen. When each moves to FaceUploader, drop the `shared` and `v2` props in FacePhotoParts and the `strict` option in faceFrame (they only keep those screens as they are today). Fill cutOutPhoto; make something answer `drawn` and `tomorrow`.

Over the brief's size: 18 files (3 of them deleted tests) against 14, and about 1,800 added lines against 1,500, mostly tests.

NOT done: the PR description. The task forbids gh api, and gh pr edit is refused in cloud sessions, so the bot's TO FILL lines are still there. Paste the text below into #3748 (both PR body checks exit 0 on it).

tsc run on the final code: 0 errors in branch files.

## Fix round (brief face-photo3-s1-fix)

- Hook lint: the uploader's buttons are now a small `FaceButton` component and `FaceChecking` sets its picture on the element. No eslint-disable; same looks and words.
- Cancel: last button, shown only while a failure (signed out too) shows. Drops the new photo, back to the start, page told it is not busy.
- Teacher check: the page's own "did not upload" note is gone. "Cannot add a photo? Message us" stays, shown once the uploader ends with no photo.
- `ZoomConfirm` busy label now says "Checking your photo...".
- 7 MB photo: main had the cases inside the deleted `AvatarUpload.facePhoto2` test, so they are restored in `bigPhoto.test.tsx` (all four photo steps).
- Merged `origin/main` in, so the hook lint compares against current code.

tsc run on 0fa831a (all code; later commits are docs only): 0 errors, both `-p .` and `tsconfig.app.json`.

---

## Summary
- One shared photo uploader (`FaceUploader`): pick, move and zoom, check, see it, then "Use this photo". `AvatarUpload` now draws it, so all seven pages that use it get it.
- New checks in that uploader only (`strict`): head turned more than 35 degrees or no face points is refused ("Look at the camera"); a face under 100 of the photo's own pixels, or a square under 200, is refused even after zooming by hand. A couple act is exempt from the turn check.
- The move box opens on the biggest face (`findFace`, small detector only, waits 1.5 s at most). A check that fails or is slow lets the photo through.
- A photo is never handed over if the person signed out or another account signed in part-way.
- `photoCutout.ts` is a seam that answers "no cut-out". The `drawn` and `tomorrow` states exist but nothing produces them.

Not changed: dancer app photo screen, OldPhotoSheet, organiser PersonFlow, raffle PhotoStep. The new rule, examples, refusal look and strict checks are opt-in, so those screens keep today's words and behaviour. `posterPhoto.css` needed no rename: the uploader uses `face-*` ids.

**For the owner to decide**
- Cancel shows only after a failed upload or a sign-out (owner click 2026-12-26). Before that, someone who picked a photo and changes their mind still has to reload.
- "No face points found" shows "Look at the camera" (brief rule 1). The drawing's "back of the head" state showed "We can't see a real face".

**Fix round**
- Cancel after a failed upload or a sign-out: the new photo is dropped, the live one stays, the page's Save, Skip and Back come back.
- Teacher check: its own "The photo did not upload" note is removed; it also showed after a refusal, when nothing had been uploaded.
- "Saving..." on the zoom step now says "Checking your photo...". Hook lint has no new problems.

**Tests changed, and why**
- `TeacherProfileCheck.test.tsx`: three cases expected the page's own photo error, which the brief removes. They now check that it never shows, and that typed answers and "Message us" stay.
- The 7 MB photo cases for OldPhotoSheet, raffle PhotoStep and organiser PersonFlow are back, in `bigPhoto.test.tsx`.
- `AvatarUpload.facePhoto`, `.facePhoto2` and `.circle` tests described the replaced block (upload on pick, tap-the-circle, toast on error). Replaced by `FaceUploader.test.tsx` and `AvatarUpload.test.tsx`, which keep the rules that still hold: refusals, couple tick, help link, retry, busy signal, unmount.
- `AvatarUpload.busy`, `avatarSurfaces` and `PosterQuestions` tests: steps, ids and "Continue steps aside" updated to the drawing. In `avatarSurfaces` this photo field now shows a plain disc for a broken photo, not an initial.

## Verified on real data
- Shapes surveyed: production `dancer_profiles.avatar_url`, read-only counts: 150 null, 144 jpg, 89 webp, 21 png, 2 without an extension, 0 empty strings.
- Checks run: state tables for the uploader, `judgeFrame`, the turn rule and `findFace`; the real MediaPipe models in Chromium on public test photos (portrait, sideways, cat, tiny face); tsc 0 errors; build; knip; dancer-area isolation; mojibake.
  Fix round: every unit test file was run, in two parts. tsc, hook lint, knip, dancer-area isolation and mojibake pass.
- NOT verified: a real side-profile photo; a real HEIC file; a real upload or profile save; signed-in pages on a deployed preview; `check:bundle-budget`, `check:lazy-route-css` and `check:first-load-requests` were not re-run in the fix round. Red here and equally red on main: eight links of `npm run lint`, `check:images`, one `allEventsList.city` test, four contract test files with no usable database key here, and `integrityCouldNotRun`. `teamR2Screens` failed once in the full run and passed when run again.

## Phone QA
- Sizes checked: 390x844 and 320x568
- Walked: AvatarUpload on light and dark, PosterQuestions photo step and AboutYouScreen in a local harness with a fake upload: start, move, checking, preview, upload failed, signed out, refused twice, zoom, offline, done. Nothing spilled sideways, main buttons were on screen, a double tap made one upload.
  Fix round, in a local harness with a fake upload and check: the teacher check page and AvatarUpload on dark. Refused, saving, upload failed, Cancel with no signal, signed out, Cancel. Nothing spilled sideways, Cancel was not shown while saving, and the typed name was kept.
- Not verified: a real phone; FinishYourPage, AboutStep, Dancer4Flow and FinishProfile in a browser (they render the same block).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCw7iPUh5dkJnaJ68U
