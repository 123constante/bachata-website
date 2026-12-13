# face-photo s7 handover: the raffle winner photo step checks the face

Branch `claude/face-photo-s7`. Inventory: `INVENTORY.md` (this folder).

## What changed (flag `facePhoto` on only)
- `PhotoStep.tsx`: `FaceRule` then `FaceExamples` under the heading (examples hide once a new photo is accepted
  this visit). A pick runs `validateImageFile`, then `checkFacePhoto(original file)` before any cut-out or upload;
  it replaces `hasFace` and its words. `ok`/`unchecked` -> cut-out / upload as today. `none`/`many`/`small`/`cut`
  -> `FaceRefusal` (dark, no zoom, thumbnail = refused file, help link from the 2nd refusal), old photo kept,
  nothing uploaded. Checking: buttons + Continue disabled, Continue reads "Checking your photo&hellip;".
  Unmount during the check: answer ignored; every object URL created is revoked. `lockRef` = one check per pick burst.
- `ProfileStep.tsx`: opt-in `continueLabel` prop (default "Continue").
- Flag off: the old `pick` function is untouched.

## Spec differences kept (existing parts, per brief)
- Avatar: spec 150px grey round placeholder; existing `PersonAvatar` at 190px kept.
- Photo buttons and back button border: spec 1px; existing 1.5px kept.
- "Step n of N": spec w400 full colour; existing semibold at 68% kept.
- Heading line-height: spec 36.4px; existing 1.05 kept.
- Upload error (case 09): spec 14px w700 `#ff7a6b`; existing `#ff5470` semibold kept ("Upload error words and retry stay as today").
- Not in the spec, kept behind their own flags: `FaceGuide` oval (`raffleCutout`, no photo yet) and the door note (`raffleWinFixes`).
- `FaceRule`, `FaceExamples`, `FaceRefusal` are the shared parts as-is (sizes match spec cases 03/11: rule 15/21 w700, thumbs 62px, box 2px red r12 p10 gap12, thumb 74px, words 14/19.6 w700 `#ff7a6b`).

## PR body

## Summary
Raffle winner photo step checks the face before any cut-out or upload when `facePhoto` is on. Refused photos are
never uploaded and the old photo stays. Flag off is exactly as main.

## Verified on real data
- Shapes surveyed: prod `dancer_profiles.avatar_url` (read-only counts): 128 null (no photo: "Take a photo" labels, examples shown), 159 non-PNG URL and 19 PNG URL (has a photo: "Retake photo", old photo kept after a refusal). Both shapes are in the tests (`value=''` and `value='old.jpg'`).
- Checks run: vitest `src/modules/raffle-win/profile` (72 pass; 13 of 16 new tests fail on main, the 3 that pass are flag-off "as main" checks, by design); `npx tsc --noEmit -p .` (0 errors); `npm run check:mojibake`.
- NOT verified: the real MediaPipe check in a browser (mocked in tests); a real upload to R2; the full CI job list.

## Phone QA
- Sizes checked: 390x844
- Walked: not walked in a browser; layout order checked against spec cases 03, 09 and 11 in code and the DOM-order test.
- Not verified: a real phone or browser render of the step (the route needs a signed-in raffle winner); dark-mode tone on a real device.

## Review
One `/code-review` round (risky class: uploads), 0 findings. No PR opened by this worker run's push alone: open the PR with the body above. Not merged, not approved.
