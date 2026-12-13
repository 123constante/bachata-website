# BRIEF face-photo s5: the dancer photo screen checks the crop

Size: 4 files, 300 lines. Branch: `claude/face-photo-s5` from origin/main. Open one PR. Do not merge.

## First step: inventory
Write `docs/handover/face-photo-s5/INVENTORY.md`: every way to leave, save or pick again on `src/modules/dancer-app/screens/photo/PhotoScreen.tsx` (include its parents and the shell: tabs, back links, file inputs), and what each does while the check is running. End with a coverage count. The doc does not count in Size.

## Change (flag `flags.facePhoto` ON only; flag OFF exactly as main)
Read first: `src/lib/facePhoto.ts` (`checkFacePhoto`), `src/components/profile/FacePhotoParts.tsx`, and how `AvatarUpload.tsx` uses both. Do not change thresholds or the check itself. Do not copy the refusal words; use the shared components.

1. Pick phase: the rule and the three examples at the top of the card, above the existing text.
2. "Next": render the crop as today, then judge THAT blob (never the original file). While judging: main button says "Checking your photo..." (ellipsis as an escape, no raw Unicode) and is disabled; "Choose a different photo" disabled; drag, pinch, zoom and keys do nothing, so the judged crop is the shown crop. The "Back" / "Back to setup" link stays live.
3. Refused (`none`, `many`, `small`, `cut`): stay in the crop phase, do not go to preview, upload nothing, old photo untouched. Show `FaceRefusal` inside the card under the zoom slider, thumbnail = the refused crop, `canZoom` true, `tone="light"`. "Next" stays enabled. From the 2nd refusal in this visit, `showHelp`. The box goes when the next check starts or a new photo is picked.
4. `ok`: preview as today. `unchecked` (could not check): preview as today, and run the check once more on "Use this photo" (button says "Checking your photo..." and nothing is uploaded until it answers). Refused then: back to the crop phase with the box. `unchecked` again: save as today. A blob that already answered `ok` is not checked again, including a retry after an upload or save error.
5. Stale answers: if the person left the screen, picked another photo, or pressed Back while the check ran, ignore the answer. No upload, no state change, no toast, no navigation. Revoke every object URL you create.
6. A double tap on "Next" or "Use this photo" starts one check and at most one save.
7. Offline behaves as main for the save; a check that cannot load answers `unchecked`.

Put the check behind `photoScreenDeps` so tests can fake it. `PhotoScreen.tsx` is already 387 lines: move new logic to a small hook beside it if that keeps it readable.

## Tests
In `src/modules/dancer-app/screens/photo/__tests__/`: each verdict; `unchecked` then refused at save; `unchecked` twice saves once; upload error then retry does not re-check an `ok` blob; leave during check uploads nothing; double tap; flag off calls the check never. New flag-on tests must fail on main.

## Design
Spec `docs/design/face-photo-s5-spec.md` (branch `brief/face-photo-s5`), cases 01, 02, 06, 07, 08, 10, 18. Build sizes, colours and order from the spec, not from this text. The rule line is 14px/19.6px in this card (the shared `FaceRule` is 15px elsewhere: add an opt-in prop, do not change the other screens). The spec converter lost the apostrophes (U+2019) in "can't"; the shared words are already right. Existing screen parts that differ slightly from the spec stay as they are: list each difference in the handover doc.

## Done
Handover doc with the PR body, "Verified on real data" block and "Not verified". Run vitest for the folder and `tsc`.
