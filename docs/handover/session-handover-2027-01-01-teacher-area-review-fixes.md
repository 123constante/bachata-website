# Handover: teacher area review fixes (#4003)

Branch `claude/teacher-area-home`, PR #4003 (open, not merged). Brief: `docs/briefs/BRIEF-teacher-area-review-fixes.md` on `brief/teacher-area-home`, blob cdb701fb. Ticket dt_ee8ac1bf1e14.

| # | Deliverable | State |
|---|---|---|
| 1 | Patch for hook lint and knip | done |
| 2 | Taken class claim link says "Already claimed", signed in and out | done, tested |
| 3 | Used admin link, signed in, not the owner: "Already claimed". Too many tries still says so | done, tested |
| 4 | A saved "No, I do not teach" is remembered at once, so a later yes is sent | done, tested |
| 5 | Hidden DJ page names the missing DJ name or music and opens that row, on the home and on Share | done, tested |
| 6 | Body text 15px on the cream screens | done, seen in a browser |
| 7 | Joining photo: one camera ring | done, seen in a browser |
| 8 | Initials in the Edit details ring | done |
| 9 | "Your page is live" has room; My profile ring is purple (DJ: the DJ colour) | done |
| 10 | Seven joining questions in the joining look; the dancer sign-up files are untouched | done |
| 11 | Back arrows; "Check your email" spacing and button at the bottom | done; "Switched off" not seen (below) |
| 12 | Looks | part done, see "Cannot match" |

## Server rule for a DJ page (read in prod, `save_my_role_v1`)
Saving a changed DJ detail adds the DJ role, and that shows the page. Photo and city play no part. A role we switched off stays off. So with name and music both saved and the page still hidden, the home says to change one DJ detail, and offers "Message us".

## Cannot match
- DJ "Leader or follower" row: the server refuses that key for a DJ (`unknown_key`), so the row could not save.
- City search results as pills: the area uses the shared city picker. The picked city and "Change city" are pills.
- Music typed with commas: the live rule adds one at a time. The label, order and pills match.
- "How far do you travel?" and "Class skills": kept as they are, live rules and stored fields.
- The joining questions are not drawn one by one (the drawing says they "stay as they are"); they follow the frame of the drawn questions and keep the word "Continue".

## Tests changed on purpose
- Used admin link: "Link not working" became "Already claimed" (two files), as the brief asks.
- Hidden DJ home and share: the new words and rows (RoleHome, areas.statusMeter, releaseBSeams.empty).
- `pickerAccessibleName`: the city picker moved to `CityRow.tsx`; same name, new path.

## Verified
- Unit: 49,950 passed. 17 failures in 5 files (eventViewCompat, integrityCouldNotRun, latestEvents, occurrenceProgram, publicEventPageLineup) fail the same way on origin/main here. Two more, in `pickerAccessibleName`, were fixed after that run and pass.
- `tsc -p .` and `tsc -p tsconfig.app.json` (after the route types): no errors in branch files. knip, hook lint, isolation, mojibake: pass.
- Browser, made-up data, 390x844 and a 320 spill check: the two walk specs, and the eight question screens with a throwaway spec.

## Not verified
- "Switched off" in a browser: the walk reloads the page, and the shot is an empty dark page (the `.route-shell` opacity item in the join handover, also on main). The Back arrow there has no test of its own.
- A real phone, real production data (no shape survey), independent review, the full `npm run lint`.
- The repo's git hooks are not executable in this clone, so git skipped them.

## Next
1. Independent review of #4003.
2. Check on a preview whether reloading `/join/class/:token` really shows an empty page.
3. Shape survey on production, counts only.
