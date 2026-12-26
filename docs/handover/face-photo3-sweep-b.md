# face-photo3 sweep b: handover (PR #3705 and PR #3711)

Code head of this branch: 63cd3ea33 (this doc is the only later commit). tsc run on 63cd3ea33: 0 errors in branch files.

## Split into two PRs
While this run was finishing, another session moved the dancer-app photo screen off this branch to
`claude/face-photo3-sweep-b-app` (PR #3711, head 4dde9d45a) so that `dancer-area-isolation` passes.
Its dancer-app and photo e2e files match the ones built here. This branch (PR #3705) keeps raffle, sign-up and
Finish profile.

## Needs attention
- A PR body may still hold TO FILL lines: the task forbade `gh api`, and `gh pr edit` is refused from a cloud
  session. The sections below describe both halves together.

## Outside the brief's file list
- PhotoCutoutPreview.tsx: deleted `FaceGuide` (no caller left; knip failed on it).
- src/components/profile/__tests__/AvatarUpload.busy.test.tsx: removed the flag-off case for the three callers
  that now always pass the busy callback.
- tests/e2e/dancer-app/photo.spec.ts: one "Upload photo" input; blocks /mediapipe/ so the drawn test picture passes.
- Old tests expecting the switched-off layout were updated. photoFaceCheck.test.tsx (old one-face path) is deleted;
  its still-valid cases moved into photoFace2.test.tsx. posterEditPhoto's photo "same DOM with poster on and off"
  check is gone: with framing on, the two looks differ by design.

## Left for a later slice
- `hasFace` in raffle-win/profile/cutout.ts has no production caller now (only tests import it).

## Verified on real data
- Shapes surveyed: none in the database; no data read or write path changes. Existing fixture shapes (8 dancer shapes on the photo screen) pass.
- Checks run: on this branch after the split, tsc, knip, isolation guard and 588 raffle, profile and setup-profile tests (pass); before the split, tsc, unit suite (only DB contract and integrityCouldNotRun failures, from this sandbox having no database; the ones sampled fail on main too); knip; e2e photo, reachability and dancer-home (32 passed); one independent diff review (no findings).
- NOT verified: a real phone; a real face through the model in a browser.

## Phone QA
- Sizes checked: 390x844 (Chromium, e2e photo, reachability and dancer-home specs)
- Walked: photo screen pick, crop, preview, save, refused file, upload failure, offline
- Not verified: raffle photo step, Finish profile and sign-up questions in a browser; 320 wide; no preview URL was collected

## CI steps run locally
Rows other than isolation, unit and knip were run on the combined branch, before the split.

| Job | Result |
|---|---|
| unit (vitest) | full run before the last two test-only edits: red only in the files above plus the 3 AvatarUpload cases fixed afterwards; a later rerun hit the 10 minute limit |
| dancer-area-isolation | pass on this branch after the split |
| knip | pass |
| integrity: legacy tables, legacy RPCs, mojibake, check:integrity | pass |
| integrity: lint:architecture, check:images | fail, same findings as main |
| typecheck: rpc-typing, wallclock-brand | fail, same as main |
| build | pass |
| perf-budget: chunk cycles | pass |
| perf-budget: bundle budget, first-load requests, lazy route css, doc weight | fail here and on main the same way; lighthouse not run |
| e2e smoke | photo, reachability, dancer-home only (pass) |
| phone-qa skip guard | pass |
| phone-qa suites, build-smoke, workflow lint | not run |
