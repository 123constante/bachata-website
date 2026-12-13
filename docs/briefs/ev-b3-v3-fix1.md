# ev-b3 V3 fix1: review findings on website#3160

Size: 4 files, 250 lines
Design: owner-approved frozen mockups; every frame's text and CSS is in `docs/briefs/ev-b3-v3-frames.md` on branch brief/ev-b3-v3.

Branch: claude/ev-b3-v3 (head 7ba5d4d8d). Edit only the four files already changed in that PR. Without the `look` prop the DOM and words stay exactly as today (create flow and WhereSheet). No new server call. Saves and the duplicate check keep the same calls. Typed input is never lost. CSS in px from the frames. HTML entities in JSX. Never run `gh api`.

## First: INVENTORY.md
Before building, write `INVENTORY.md` (scratch file, do not commit): one row per field, state and option on these venue screens, taken from the frames, the current Website code, the admin app's venue form and the public venue page, each with file:line; GAPs listed. End with a coverage count and paste it in the PR body.

## Fixes
1. HIGH, `v2/VenueFind.tsx` about lines 131 and 137: tapping a map result in "Which one is it?" opens `VenueAddSheet` on its old search screen ("Where is it?", "Map results"), so the organiser picks the same place twice. With `look`, a tapped map result must open straight on "Is this it?" for that place (same lookup and duplicate check, run for the picked place). "None of these" must go back to "Find it by", as in the frames. No frame has the old search screen: it must not appear with `look`.
2. MEDIUM, all frames: the sheet header and shell must match: title 19px bold, "Close" 19px weight 600 rgb(185,72,26), radius 22px 22px 0 0, padding 16px (see s1-s3 in the frames). Style it from `venueAddMatch.css`, scoped so no other sheet changes.
3. MEDIUM, `shared/VenueAddSheet.tsx` about lines 223-226: photo added must match the frame: remove the preview image the frame does not have, and "Photo added" shows once.
4. MEDIUM, about lines 211-216: "We already have a venue..." is 13px grey as in the frame; the error line matches the frame style.
5. LOW: "Is this it?" address as the frame (no extra city); map 150px tall there and 110px on the form.
6. LOW: keep the postcode hints behaviour of the old form ("Type the venue name", "Type this: postcodes don't include streets") only where the frames allow it. If no frame shows them, do not add them; name this in the PR body.

## Tests
Add: picking a map result shows "Is this it?" without the old search screen; "None of these" returns to "Find it by"; `VenueFind` passes `look` only when the flag is on; failed save keeps every typed field (not only name and phone). The new tests must fail on 7ba5d4d8d.

## Done when
tsc has 0 errors in your files, knip adds no finding, organiser tests pass. Fill the PR body sections "Verified on real data" and "Phone QA" if `gh` works, else put the text in your report. Commit, push once, `[worker-done <ticket>]` in the last commit subject.
