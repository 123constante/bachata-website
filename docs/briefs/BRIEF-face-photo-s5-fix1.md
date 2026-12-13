# BRIEF face photo s5 fix 1: disabled crop button looks live

Branch `claude/face-photo-s5` (exists, PR website#3127). Review: branch `claude/review-3127-r1`, file `docs/review/3127-r1.md`. Read its Blocker.

Size: 3 files, 40 lines

## Bug

Poster look, flag `facePhoto` on. While the photo is checked, "Choose a different photo" is disabled but renders black text on transparent, so it looks live. Cause: in `src/modules/dancer-app/screens/photo/posterPhoto.css` the rule `[data-sticky-actions] > button:not(:first-child)` (0,5,1) beats `[data-sticky-actions] > :disabled` (0,5,0).

Spec case 07 (`docs/design/face-photo-s5-spec.md` on branch `brief/face-photo-s5`): background and border `var(--b-mute)` (rgb 107,98,87), text `var(--b-stub)` (rgb 255,250,240). Same as "Checking your photo...".

The preview's "Take another" (`photo-another`) has the same fault while the re-check runs. Fix both.

## Fix

- Give both ghost buttons a marker only while checking, e.g. `data-checking={frozen || undefined}`. Confirm `GhostButton` passes it to the `<button>`.
- One CSS rule after the `button:not(:first-child)` rule, matching that marker, with the colours above.
- Flag off and the `saving` state must look exactly as on `main`. So do not style plain `:disabled`.
- "Back to setup" stays as it is (live, unchanged).

## Test

In `screens/photo/__tests__/photoFaceCheck.test.tsx`: the marker is on both buttons while checking, gone after, never present with the flag off. Run it against the unfixed code first.

## Limits

At most 3 files, 40 lines. Update `docs/handover/face-photo-s5/HANDOVER.md`: remove the wrong sentence saying `face_landmarker.task` is missing (it is present on main), and correct the INVENTORY "Spec differences" line that blames the shared button style.

Walk at 390x844, poster look, flag on: screenshot the checking state and confirm the computed background and text colour of both buttons.
