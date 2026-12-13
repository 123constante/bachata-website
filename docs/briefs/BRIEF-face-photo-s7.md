# BRIEF face-photo s7: the raffle winner photo step checks the face

Size: 4 files, 300 lines. Branch: `claude/face-photo-s7` from origin/main. Open one PR. Do not merge.

## First step: inventory
Write `docs/handover/face-photo-s7/INVENTORY.md`: every way to leave, save or pick again on `src/modules/raffle-win/profile/PhotoStep.tsx` (include `ProfileStep`, its parents, the cut-out preview buttons and both file inputs), and what each does while the check runs. End with a coverage count. Docs do not count in Size.

## Change (flag `flags.facePhoto` ON only; flag OFF exactly as main, including the `raffleWinnerRules` `hasFace` path)
Read first: `src/lib/facePhoto.ts`, `src/components/profile/FacePhotoParts.tsx`, and how `AvatarUpload.tsx` uses both. Do not change thresholds or the check. Do not copy the refusal words; use the shared components.

1. `FaceRule` then `FaceExamples` above the buttons. Examples hide once a new photo is accepted in this visit.
2. Picked file: `validateImageFile`, then `checkFacePhoto(file)` on the ORIGINAL, before the cut-out and before any upload. It replaces the `hasFace` check and its message when `facePhoto` is on. `ok` or `unchecked`: cut-out / upload as today. `none`, `many`, `small`, `cut`: no cut-out, upload nothing, the old photo stays, show `FaceRefusal` (tone `dark`, `canZoom` false, thumbnail = refused file, `showHelp` from the 2nd refusal). The box goes when the next check starts.
3. While checking: both buttons disabled, "Continue" disabled and labelled "Checking your photo&hellip;" (escape, no raw Unicode; add an opt-in prop to `ProfileStep`). Upload error words and retry stay as today.
4. Leaving the step during a check: ignore the answer (no upload, no state change). Revoke every object URL you create. A double pick starts one check and at most one upload.

## Tests
In `src/modules/raffle-win/profile/__tests__/`: each verdict; refused keeps the old photo, runs no cut-out, uploads nothing; `unchecked` uploads; leave during check uploads nothing; flag off never calls the check and keeps `hasFace`. New flag-on tests must fail on main.

## Design
Spec `docs/design/face-photo-s7-spec.md` (branch `brief/face-photo-s7`), cases 03, 09 and 11. Build sizes, colours and order from the spec. The spec converter lost apostrophes (U+2019). Existing parts that differ slightly from the spec stay as they are: list each difference in the handover doc.

## Done
Handover doc with the PR body, "Verified on real data" block and "Not verified". Run vitest for the folder and `tsc`.
