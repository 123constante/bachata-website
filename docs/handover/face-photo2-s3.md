# Handover: face-photo2 s3 (raffle winner + organiser photo screens)

Ticket: dt_02157d00b65c. Branch: `claude/face-photo2-s3` (from origin/main at e9da1c1).
Brief: `brief/face-photo2-s3:docs/briefs/BRIEF-face-photo2-s3.md` (blob a0cf71a).

## PR status

PR #3366 is open (s3). Earlier note: **No PR was open after s3.** The run's instructions forbid `gh api`, and the GitHub MCP
server failed to connect, so there was no permitted way to open one. Open it from
https://github.com/123constante/bachata-website/pull/new/claude/face-photo2-s3 and use
the body below.

## What changed (flags.facePhoto2 only; it wins over flags.facePhoto)

- `src/modules/raffle-win/profile/PhotoStep.tsx`: a new `pickFrame` handler runs
  `frameFacePhoto(file, { faces: 1 })` before the cut-out and the upload.
  - ok/unchecked: the facePhoto path (cut-out preview when raffleCutout is on, otherwise
    the original is uploaded).
  - refused: no cut-out, no upload, the old photo stays, and `FaceRefusal` shows
    `frameWords`.
  - zoom: `ZoomConfirm` (dark). Only the zoomed square uploads, and only after the tap.
  - With raffleCutout on and a zoom result, the zoomed square is cut out and
    `CutoutPreview` is the only confirm. If the cut-out returns nothing, `ZoomConfirm`
    shows instead.
  - Continue waits while the zoom (or the face2 cut-out preview) is pending. A new pick
    drops an earlier preview. A failed upload stays on the zoom step.
- `src/modules/organiser/p3/onboarding/PersonFlow.tsx` (PhotoStep): the same flow with
  faces 1 and the screen's `theme` as the tone (light on "setting up"). There is no
  couple option, and the `upload` prop path is kept. `PhotoBusy` gains `'zoom'`, so the
  parent's Continue waits from the pick until the zoom is used or dropped. Back or
  Escape mid-check or mid-zoom releases the parent and ignores the answer.
- AvatarUpload, ZoomConfirm, FacePhotoParts and faceFrame are unchanged; they are
  reused as they are.
- Tests: `raffle-win/profile/__tests__/framePhotoStep.test.tsx` (14) and
  `organiser/p3/onboarding/__tests__/photoFrame.flag.test.tsx` (9). Run against the
  unfixed code, 14 of the first 20 failed; the 6 that passed are the flags-off checks
  plus leave-mid-check, as intended.
- Code review (one round, uploads class) found 2 issues; both are fixed with tests: a
  stale cut-out preview after a refused re-pick, and a stale error after "Choose another
  photo".

## Walk at 390x844 against specs 9 (dark) / 17 (light)

Local Vite harness; `frameFacePhoto`, `uploadToR2` and the flags were stubbed. Nothing
went to production storage.

Matches: h3 "We zoomed in on your face" 18/21 w700; "Use this photo" is 48px tall with
radius 8 and w700 (dark: #f5f5f5 fill with #111 text; light: #17141a fill with white
text); "Choose another photo" has a 1px #777 border and is see-through; the 90px
original sits beside the 150px round zoom.

Differences:
1. The specs draw a 342px card (div.ph: border, 22px radius, 20/16 padding). The screens
   render the block straight on the page at full content width (raffle 350px, organiser
   358px), the same as AvatarUpload. The card is the mockup's frame.
2. Raffle text outside ZoomConfirm (rule, examples) inherits the raffle cream
   `rgb(247,236,217)`, not the spec's `rgb(245,245,245)`. The organiser inherits
   `rgb(29,10,3)`, not `rgb(23,20,26)`. Example captions inherit the host font size
   (13.6px raffle, 17px organiser) instead of 12px.
3. Button line-height: 22.5px on the raffle screen, against "normal" in the spec. The
   height is the same 48px.
4. Organiser footer: while the zoom is pending it still says "Add a photo to continue."
   (the existing reason text).
5. The "Your photo" thumbnail was blank in the walk because the stub file was a broken
   1x1 JPEG. That is a harness artifact.
6. The raffle cut-out preview path could not be walked, because the real cut-out model
   does not load offline and so the ZoomConfirm fallback showed. The unit tests cover it.

## CI steps run locally

- `npx tsc --noEmit -p tsconfig.app.json`: 0 errors in the touched files. 25 errors
  exist on main, none in these files.
- Vitest on raffle-win, organiser/p3/onboarding and components/profile: 59 files, 1760
  tests passed.
- eslint on the touched files: 2 errors, both pre-existing (`react-hooks/refs` on lines
  that are identical on main).
- `npm run lint`: 34/40 green. The 6 red links (onboarding-write-doors, no-social-word,
  lint:architecture, rpc-typing, wallclock-brand, journey-grid) are also red on
  origin/main, checked in a worktree.
- `npm run check:integrity`: ok.
- NOT run: e2e smoke, pre-ship, build or bundle budgets.

## s3b (ticket dt_a42427a31a29, brief blob c302426): specs 7-10 and 15-18

PR #3366 is open; this run pushed to it and did not open another.

What changed (flags.facePhoto2 only; flags off render the same markup):
- Organiser `PersonFlow.tsx` PhotoStep: a centred 120px disc (rgba(136,136,136,.267) when
  empty), then "Take a photo" and "Choose a photo" side by side (48px, 1px #777 border,
  radius 8, 15px regular, see-through). Text ink rgb(23,20,26) on light, #f5f5f5 on dark.
- Raffle `PhotoStep.tsx`: 150px avatar, no oval guide, photo block text rgb(245,245,245),
  48px see-through buttons with line-height normal.
- Zoom (specs 9, 17): the step heading is screen-reader only, the organiser helper is hidden
  and Continue is not rendered, so the screen shows only the zoom card. `ProfileStep.tsx`
  gains an opt-in `bare` prop for this; other steps never pass it.
- Organiser footer: no "Add a photo to continue." while a photo is checked or zoomed
  (flags.facePhoto2 only; with facePhoto alone the old reason still shows, and a test pins it).
- Review notes N1, N2, N3 and handover differences 2 and 4 are addressed.
- Tests: 8 new or changed tests fail on the s3 code (31 in the two files, 8 failed / 23 passed),
  all pass now. Button text ("Take a photo", "Choose a photo") and the hidden footer are pinned.

Walk at 390x844 (local Vite harness under an excluded `.walk/`; frameFacePhoto, uploadToR2,
supabase and flags stubbed; the upload stub returns a data URL, so nothing reached storage;
upload count 0 on zoom, refused and checking):

Matches: organiser disc 120x120 centred (x 135), buttons 174x48 side by side with a 10px gap,
15px/normal w400 ink rgb(23,20,26); raffle avatar 150x150, buttons 170x48 15px/normal; captions
12px/17px in both tones; rule 15/21 w700; zoom h3 18/21 w700 with no step heading and no Continue;
footer reason gone while checking and on zoom.

Remaining differences per spec:
- 7-10, 15-18: no 342px card (border, radius 22, 20/16 padding); content is 350 (raffle) or
  358 (organiser) wide, so buttons are 170-174 wide, not 149. Unchanged on purpose (review: none).
- 7, 8, 10, 15, 16, 18: the spec's card heading (h3 18px, "Add a photo of you" / "Your photo")
  is the screen heading instead: raffle h2 26px w800 white, organiser h1 24px w800 orange.
- 15, 18: the organiser helper paragraph ("Add a photo to continue. Dancers like to see...")
  shows above the rule; the spec has none.
- 7, 10 (raffle): the empty avatar is PersonAvatar's grey disc with the initial "A", not the
  spec's plain translucent disc.
- 7-10 (raffle) and 15-18 (organiser): Continue keeps each app's own button (raffle 56px pink
  radius 18; organiser 52px) and sits at the page foot, not 48px #f5f5f5 / #17141a under the
  buttons.
- 18 and 10: after a refusal the organiser footer shows "Add a photo to continue." again (the
  brief scopes the hide to checking and zoom only); the spec shows no line.
- 9 (raffle): the zoom buttons inherit line-height 22.5px against "normal"; height is 48 either
  way. ZoomConfirm is shared, so it was left alone.
- With raffleCutout on, the cut-out preview (not spec 9) is still the zoom confirm; not walked.

Checks: tsc 0 errors in touched files; vitest raffle-win + organiser onboarding + components/profile
(59 files, 1768 passed); eslint on touched files: 2 errors, both the pre-existing `react-hooks/refs` lines in
raffle PhotoStep, unchanged by this run; check:integrity ok.

## PR body

feat(face-photo2): raffle winner and organiser photo steps frame the photo (flags.facePhoto2)

Brief face-photo2-s3 and s3b. Raffle PhotoStep and organiser PersonFlow PhotoStep run
frameFacePhoto (faces 1) before the cut-out and the upload. Refused never uploads. Zoom
uploads the square only after "Use this photo". With raffleCutout on, the cut-out of the
square is the one confirm. s3b: the screens match specs 7-10 and 15-18 (organiser 120px disc
with "Take a photo" / "Choose a photo" side by side; raffle 150px avatar, rgb(245,245,245)
text, 12px captions); the zoom screens show only the zoom card (no step heading, no Continue);
no "Add a photo to continue." footer while a photo is checked or zoomed. With flags off,
nothing changes.

## Verified on real data
- Shapes surveyed: prod `dancer_profiles` (read-only counts, s3 run) had 338 rows: 146 with no photo and 192 with a photo. Tests and the walk mount both shapes: an existing photo URL (old photo stays on refusal) and an empty one.
- Checks run: tsc (0 errors in touched files); vitest on raffle-win, organiser onboarding and components/profile (59 files, 1768 tests passed); new s3b tests fail on the s3 code (8 of 31 in the two files); eslint on touched files (2 pre-existing errors only); check:integrity ok; s3 had one code-review round (2 findings fixed).
- NOT verified: real frameFacePhoto and cut-out models in a browser (stubbed); the raffle cut-out preview path; e2e smoke, pre-ship and bundle budgets; PR checks for this push; no code-review round for s3b (layout only, no upload logic changed).

## Phone QA
- Sizes checked: 390x844
- Walked: raffle (dark) before picking, saved, zoom, refused; organiser "Your photo" (light) before picking, saved, zoom, refused, checking. Stubbed upload, nothing sent to storage; remaining differences per spec are listed in docs/handover/face-photo2-s3.md.
- Not verified: a real phone, real photos through the detector, the raffle cut-out preview, the organiser dark theme.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiC1MBYsD4mKz9Nw3op
