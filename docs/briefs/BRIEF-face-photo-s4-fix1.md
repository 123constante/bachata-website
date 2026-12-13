# BRIEF face photo slice 3 fix 1: teacher area links wait for the photo check

Size: 5 files, 120 lines.

Branch: work on the existing `claude/face-photo-s4` (website#3126). `git fetch origin claude/face-photo-s4 claude/review-3126-r1`, check out the branch, read `git show origin/claude/review-3126-r1:docs/review/3126-r1.md`.

## Step 0: inventory first
Render tree of `src/modules/areas/shared/RoleAreaPage.tsx` for role teacher while `FinishYourPage` is on its photo step. List every control that leaves the page or unmounts the step, in `docs/handover/face-photo-s4/INVENTORY.md` (add the rows, correct the coverage line).

## Fix
With flag `facePhoto` ON, while the photo is being checked or uploaded, these must be inert:
- "Edit details" (`edit-details`), both the button and the quiet link form.
- "Edit details" inside `TeacherShareCard`.
- Line-up event links (`lineup-row` in `LineupList`), and any other leaving control found in step 0.
`FinishYourPage` reports busy upward with an optional callback (same pattern as `onPhotoBusyChange` in `Dancer4Flow`), releasing on unmount. Site header and area tabs stay live (accepted, out of scope).
Flag OFF, and the DJ area: behaviour and markup exactly as `main`.
Do not use the React `inert` prop unless the installed React version supports it.

## Tests
In `AvatarUpload.busy.test.tsx` or a sibling: render `RoleAreaPage` (teacher, flag on), start a photo check, prove each control above does not navigate, then works again after the check ends; one flag-off case. Run them against the unfixed code first and report that they fail there.

Also add one test for the `Dancer4Flow` unmount release (review nit 2).

## Design
No visual change. Spec: `docs/design/face-photo-s2-spec.md` on branch brief/face-photo-s2 (busy state). No new copy or styles.

## Handover
Update `docs/handover/face-photo-s4/HANDOVER.md`, including the full PR body.
