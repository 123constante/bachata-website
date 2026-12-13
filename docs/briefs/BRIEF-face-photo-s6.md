# BRIEF face-photo s6: the organiser "Your photo" step checks the face

Size: 4 files, 300 lines. Branch: `claude/face-photo-s6` from origin/main. Open one PR. Do not merge.

## First step: inventory
Write `docs/handover/face-photo-s6/INVENTORY.md`: every way to leave, save or pick again on the photo step (`PhotoStep` in `src/modules/organiser/p3/onboarding/PersonFlow.tsx`, plus its foot, Back, Escape, and every parent that renders `PersonScreens`), and what each does while the check runs. End with a coverage count. Docs do not count in Size.

## Change (flag `flags.facePhoto` ON only; flag OFF exactly as main)
Read first: `src/lib/facePhoto.ts`, `src/components/profile/FacePhotoParts.tsx`, and how `AvatarUpload.tsx` uses both (tone, examples, help link). Do not change thresholds or the check. Do not copy the refusal words; use the shared components.

1. `FaceRule` then `FaceExamples` above the photo row. Examples hide once a new photo is accepted in this visit.
2. Picked file: `validateImageFile` as today, then `checkFacePhoto(file)`, then upload. `ok` or `unchecked`: upload as today. `none`, `many`, `small`, `cut`: upload nothing, the old photo stays, show `FaceRefusal` under the buttons (thumbnail = the refused file, `canZoom` false, tone from the theme, `showHelp` from the 2nd refusal in this visit). The box goes when the next check starts.
3. While checking and uploading: both photo buttons disabled, "Continue" disabled with the label "Checking your photo&hellip;" (escape, no raw Unicode) while checking. Upload state looks as today. The step tells the parent through a callback; a double tap saves nothing early.
4. Back / Escape during a check or upload: ignore the answer (no upload after a check, no state change). Revoke every object URL you create.
5. "Add a photo to continue." keeps its current rule: it shows only when there is no photo.

## Tests
Beside the other onboarding tests: each verdict; refused keeps the old photo and uploads nothing; Back during check uploads nothing; Continue blocked while checking; flag off never calls the check. New flag-on tests must fail on main.

## Design
Spec `docs/design/face-photo-s6-spec.md` (branch `brief/face-photo-s6`), cases 05 and 13. Build sizes, colours and order from the spec. The spec converter lost apostrophes (U+2019); the shared words are right. Existing parts that differ slightly from the spec stay as they are: list each difference in the handover doc.

## Done
Handover doc with the PR body, "Verified on real data" block and "Not verified". Run vitest for the folder and `tsc`.
