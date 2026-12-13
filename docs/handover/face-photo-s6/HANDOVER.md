# face-photo s6 handover

PR branch `claude/face-photo-s6`. Files: `PersonFlow.tsx` (PhotoStep + Continue wait),
`__tests__/photoFace.flag.test.tsx` (new). Flag OFF: PhotoStep runs the old `onFile` code path
unchanged; `photoBusy` is never set, so Continue is as main.

## Differences between existing parts and the spec (cases 05, 13), left as they are

- Photo buttons: existing `.p3-ob-ava-btn` keeps its leading icon, `--r-ctl` radius and `--card`
  background; spec has text-only pill buttons (radius 999px, bg rgb(20,20,20), margin 4px 0).
- Avatar disc: existing `.p3-ob-ava` (gap 14px row, `--card2`); spec row gap 18px, bg rgb(33,33,33).
- Title: existing `.p3-ob-t` (800 weight, gold colour); spec h2 22px/700 white.
- Main column gap 12px (existing `.p3-ob-main`) vs spec 14px.
- Continue / "Add a photo to continue." use the existing foot classes, not the spec's exact colours.
- FaceRule / FaceExamples / FaceRefusal are the shared parts, used unchanged (their sizes match the spec).

## PR body

## Summary
Flag `facePhoto` ON: the organiser onboarding "Your photo" step shows the face rule and examples,
checks a picked photo with `checkFacePhoto` before uploading, refuses with the shared `FaceRefusal`
box (old photo kept, nothing uploaded), disables both photo buttons and Continue ("Checking your
photo&hellip;") while checking, and ignores the answer when Back / Escape leaves mid-check or mid-upload.
Flag OFF: as main.

## Verified on real data
- Shapes surveyed: prod `dancer_profiles.avatar_url` read-only counts: 178 http URL, 128 null, 0 empty/blob. Both shapes (old photo / no photo) are in the tests.
- Checks run: vitest `src/modules/organiser/p3/onboarding` (28 files, 1399 tests pass); new flag-on tests fail on main (11 of 13; the 2 that pass are the unchanged "Add a photo" rule and flag off); `tsc --noEmit -p .` 0 errors; `check:mojibake` clean.
- NOT verified: a real MediaPipe check in a browser (verdicts are mocked); the full `npm run pre-ship` / every CI job locally; a phone walk.

## Phone QA
- Sizes checked: 390x844 (layout read against the spec only; no browser walk in this run)
- Walked: none in a browser; jsdom walk of photo step pick &rarr; check &rarr; refuse / upload, Back, Escape, Continue
- Not verified: real-device layout of rule + examples + refusal box at 390x844 and the short-height media queries
