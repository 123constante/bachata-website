# face-photo3 job A1: shared photo uploader, turn check, move box

Brief-version: 2
Repo: 123constante/bachata-website
Branch: claude/face-photo3-s1 (from origin/main)
Lane: careful
Size: 14 files, 1500 lines
Design: the drawing, origin/claude/face-photo3-draw at 677065ec9, prototype/face-photo3/

## What main lacks
- changes: one shared photo uploader -- grep: FaceUploader
- changes: background cut-out seam -- grep: cutOutPhoto
- changes: move box opens on the face -- grep: findFace

## Files
- src/components/profile/AvatarUpload.tsx
- src/components/profile/FacePhotoParts.tsx
- src/lib/faceFrame.ts
- src/components/profile/FaceUploader.tsx (new)
- src/lib/photoCutout.ts (new)
- scripts/dancer-area-isolation-allowlist.json
- callers of AvatarUpload that need a change, and tests

Owner approved the drawing ("build this", 2026-12-26). Branch from `origin/main`: `claude/face-photo3-s1`. Open one PR.

## The drawing IS the code
Branch `origin/claude/face-photo3-draw`, commit `677065ec9`, folder `prototype/face-photo3/`.
- `FaceUploader.tsx` moves to `src/components/profile/FaceUploader.tsx`. `FacePhotoParts.tsx` replaces the live one.
- `screens/<Name>.tsx` are copies of live screens with small additions (folder map in `vite.config.ts`, `COPIES`). The copies were taken at `b7f5c9ed3`, and main has since deleted the `facePhoto` and `facePhoto2` switches. Apply only the drawing's change to today's file: `git diff b7f5c9ed3:src/<folder>/<Name>.tsx 677065ec9:prototype/face-photo3/screens/<Name>.tsx`. Never bring back a flag branch.
- Do not rewrite these files. Small additions are allowed (imports, real types, data wiring). `fake.ts` shows each real function the drawing expects and its shape.
- Sizes, words and colours come from those files. A screen that cannot match: stop and report it.
- `prototype/` is not committed to your branch.

## Scope of this PR
The uploader, its parts, the face rules, AvatarUpload and every caller of AvatarUpload (grep; 7 are expected: AboutStep, FinishYourPage, TeacherProfileCheck, AboutYouScreen, Dancer4Flow, PosterQuestions, FinishProfile). Every caller passes the busy/stage signal so its Continue/Save waits. PosterQuestions gets the drawing's small change.

NOT in this PR (later jobs): OldPhotoSheet, organiser PersonFlow, raffle PhotoStep (keep them compiling and behaving as today), and every file under `src/modules/dancer-app/`. `check:dancer-area-isolation` fails a PR that mixes dancer-app and shared files. `FaceUploader.tsx` imports cropModel, decodeImage and photoScreenDeps from dancer-app: add it to `seams` in `scripts/dancer-area-isolation-allowlist.json`.

## Rules to build (owner decisions)
1. Turned away: on a one-face photo, refuse if yaw > 35 degrees or no face points are found. yaw = |atan2(m[8], m[10])| in degrees, from the FaceLandmarker facial transformation matrix, measured on a crop 2x the face box (not the whole picture). The couple tick is exempt. Words as drawn ("Look at the camera").
2. Far away: the rule is unchanged (zoom and confirm; refuse only if the zoomed face would be blurry). A face under 100 of the photo's own pixels is refused however it is zoomed. Hand-zooming in the move box must never get a blurry face through (today the "ok" answer of judgeFrame has no blur check).
3. Move box: new `findFace` using the small face detector only (not the 3.8 MB face points model). Search the whole picked photo, centre on the biggest face, else near the top at zoom 1.15. The model starts loading when the screen opens; the box waits at most 1.5 s and never jumps after.
4. A check that fails to load, throws or takes over 8 seconds never blocks: the photo passes.
5. Nothing saves until "Use this photo". One upload of the chosen picture. A refusal keeps the old photo.
6. `accept=` includes HEIC everywhere (AvatarUpload).
7. Rename the `photo-*` ids in posterPhoto.css to `face-*` if they collide with the uploader.
8. Reasons reported as `face_photo2:<reason>` gain `turned` and `drawn`.

## Later jobs (leave the seams as drawn, build nothing)
- Background cut-out: create `src/lib/photoCutout.ts` with the `cutOutPhoto` shape the drawing expects, answering "no cut-out" at once, so the original is used and no choice step or spinner shows. No model files.
- AI/cartoon check: the `drawn` and `tomorrow` states stay in the uploader but nothing produces them yet. No server call.

## Failure list (a test for each)
a. Page's Continue/Save tapped before "Use this photo": the photo is not silently lost. b. Double tap on "Use this photo": one upload. c. Uploaded but profile save failed: says so, Try again saves the same file. d. Signed out between pick and save: nothing saved, never to another account. h. Shared phone: remembered answers never cross accounts. i. HEIC from an iPhone. j. Model fails to load, times out or runs out of memory: never blocks. m. Upload fails: choice kept, Try again sends the same picture. Typed input on the page is never lost on any error.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: a picker is only met signed in; signed out part-way, the screen says the photo was not saved and offers sign in.
- No signal: the screen says so, the person can still pick and crop, "Use this photo" is off.
- Reload or back: the person picks the photo again; typed input on the page is kept.
- Second save: the button is off while saving, so one upload happens.
- Account type: dancers, teachers, organisers and raffle winners use the same uploader; a couple act on the teacher pages is exempt from the turn check.
- Off or not loaded: no switch; a face model or check that does not load lets the photo pass.

## Screens and tests
390x844: every state whole with its buttons; nothing spills sideways at 320. Use px sizes. Table tests for the uploader states and `judgeFrame`/turn rule. Before the last push run typecheck, build, unit tests, `npm run lint`, knip, `check:dancer-area-isolation`, `check:mojibake`. PR body from the template with honest "Verified on real data" and "Phone QA" sections. No new flag. Do not add `automerge-ok`.
