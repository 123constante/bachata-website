# face-photo3 s1 handover

PR: #3748 (opened by the bot). Branch: claude/face-photo3-s1.

Done: the shared uploader, its parts, the strict face rules, findFace, the cut-out seam, AvatarUpload, PosterQuestions, the isolation seam, tests. The other six callers already passed the busy signal and needed no change.

Left for later jobs: OldPhotoSheet, PersonFlow, raffle PhotoStep and the dancer app photo screen. When each moves to FaceUploader, drop the `shared` and `v2` props in FacePhotoParts and the `strict` option in faceFrame (they only keep those screens as they are today). Fill cutOutPhoto; make something answer `drawn` and `tomorrow`.

Over the brief's size: 18 files (3 of them deleted tests) against 14, and about 1,800 added lines against 1,500, mostly tests.

NOT done: the PR description. The task forbids gh api, and gh pr edit is refused in cloud sessions, so the bot's TO FILL lines are still there. Paste the text below into #3748 (both PR body checks exit 0 on it).

tsc run on the final code: 0 errors in branch files.

---

## Summary
- One shared photo uploader (`FaceUploader`): pick, move and zoom, check, see it, then "Use this photo". `AvatarUpload` now draws it, so all seven pages that use it get it.
- New checks in that uploader only (`strict`): head turned more than 35 degrees or no face points is refused ("Look at the camera"); a face under 100 of the photo's own pixels, or a square under 200, is refused even after zooming by hand. A couple act is exempt from the turn check.
- The move box opens on the biggest face (`findFace`, small detector only, waits 1.5 s at most). A check that fails or is slow lets the photo through.
- A photo is never handed over if the person signed out or another account signed in part-way.
- `photoCutout.ts` is a seam that answers "no cut-out". The `drawn` and `tomorrow` states exist but nothing produces them.

Not changed: dancer app photo screen, OldPhotoSheet, organiser PersonFlow, raffle PhotoStep. The new rule, examples, refusal look and strict checks are opt-in, so those screens keep today's words and behaviour. `posterPhoto.css` needed no rename: the uploader uses `face-*` ids.

**For the owner to decide**
- Once a photo is picked there is no Cancel, as in the drawing. The page's Back, Skip and Save wait until the photo is used or refused, so someone who changes their mind, or whose upload keeps failing, must reload. A Cancel button would fix it; it is not in the drawing, so it was not added.
- "No face points found" shows "Look at the camera" (brief rule 1). The drawing's "back of the head" state showed "We can't see a real face".

**Tests changed, and why**
- `AvatarUpload.facePhoto`, `.facePhoto2` and `.circle` tests described the replaced block (upload on pick, tap-the-circle, toast on error). Replaced by `FaceUploader.test.tsx` and `AvatarUpload.test.tsx`, which keep the rules that still hold: refusals, couple tick, help link, retry, busy signal, unmount.
- `AvatarUpload.busy`, `avatarSurfaces` and `PosterQuestions` tests: steps, ids and "Continue steps aside" updated to the drawing. In `avatarSurfaces` this photo field now shows a plain disc for a broken photo, not an initial.

## Verified on real data
- Shapes surveyed: production `dancer_profiles.avatar_url`, read-only counts: 150 null, 144 jpg, 89 webp, 21 png, 2 without an extension, 0 empty strings.
- Checks run: state tables for the uploader, `judgeFrame`, the turn rule and `findFace`; the real MediaPipe models in Chromium on public test photos (portrait, sideways, cat, tiny face); tsc 0 errors; build; knip; dancer-area isolation; mojibake.
- NOT verified: a real side-profile photo (the turn angle is tested with made-up matrices; only a sideways portrait was refused by the real model); a real HEIC file; a real upload or profile save; signed-in pages on a deployed preview. Red here and also red on main when run the same way: `check:images` (none of its files are in this PR) and eight links of `npm run lint`. `check:bundle-budget` is red on main too; `check:lazy-route-css` is red over CSS files this PR does not touch (main not built to compare); `check:first-load-requests` could not measure. Unit tests: four contract test files got no usable database key and `integrityCouldNotRun` fails in this sandbox; everything else passes.

## Phone QA
- Sizes checked: 390x844 and 320x568
- Walked: AvatarUpload on light and dark, PosterQuestions photo step and AboutYouScreen in a local harness with a fake upload: start, move, checking, preview, upload failed, signed out, refused twice, zoom, offline, done. Nothing spilled sideways, main buttons were on screen, a double tap made one upload.
- Not verified: a real phone; TeacherProfileCheck, FinishYourPage, AboutStep, Dancer4Flow and FinishProfile in a browser (they render the same block).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAksW9dmEgcU46wkg5
