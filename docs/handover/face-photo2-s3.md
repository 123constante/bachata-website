# Handover: face-photo2 s3 (raffle winner + organiser photo screens)

Ticket: dt_02157d00b65c. Branch: `claude/face-photo2-s3` (from origin/main at e9da1c1).
Brief: `brief/face-photo2-s3:docs/briefs/BRIEF-face-photo2-s3.md` (blob a0cf71a).

## PR status

**No PR is open yet.** The run's instructions forbid `gh api`, and the GitHub MCP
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

## PR body

feat(face-photo2): raffle winner and organiser photo steps frame the photo (flags.facePhoto2)

Brief face-photo2-s3. Raffle PhotoStep and organiser PersonFlow PhotoStep run
frameFacePhoto (faces 1) before the cut-out and the upload. Refused never uploads. Zoom
uploads the square only after "Use this photo". With raffleCutout on, the cut-out of the
square is the one confirm (if there is no cut-out, ZoomConfirm shows). Continue waits
until the zoom is used or dropped. With flags off, nothing changes.

## Verified on real data
- Shapes surveyed: prod `dancer_profiles` (read-only counts) had 338 rows: 146 with no photo and 192 with a photo (82 jpg, 20 png). The tests mount both shapes: an existing photo URL (old photo stays on refusal) and an empty one (raffle).
- Checks run: tsc (0 errors in touched files); vitest on raffle-win, organiser onboarding and profile (1760 passed); new tests fail on unfixed code (14/20); eslint on touched files (pre-existing errors only); `npm run lint` (6 red links, all also red on main); check:integrity ok; one code-review round (2 findings fixed with tests).
- NOT verified: the real frameFacePhoto and cut-out models in a browser (stubbed); the raffle cut-out-after-zoom preview in a browser (covered by unit tests only); e2e smoke and pre-ship; PR checks (no PR opened from this run).

## Phone QA
- Sizes checked: 390x844
- Walked: raffle (dark) before picking, checking, zoom, failed upload on zoom, zoom used, refused; organiser "Your photo" (light) the same states. Stubs were used, with no upload to production storage.
- Not verified: a real phone, real photos through the detector, the raffle cut-out preview, and the organiser dark theme.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDvscA7Psuc3rvrgMQ
