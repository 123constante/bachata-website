# ev-b3 S3 fix1: review findings on website#3159

Size: 5 files, 250 lines
Design: owner-approved frozen mockups; exact text and CSS in `docs/briefs/ev-b3-s3-frames.md` on branch brief/ev-b3-s3.

Branch: claude/ev-b3-s3 (head b26972e97). Edit only the files already changed in that PR. Flag off must stay unchanged. No new server call or command type. Never run `gh api`.

## Fixes
1. MEDIUM, `v2/NightBody.tsx` about lines 107 and 287: the "at least one session" guard counts skipped sessions. Count only sessions that are not removed. Disable both "Remove this one" and "Not running on ..." on the last running session, with the existing "An event needs at least one class or party." reason shown.
2. MEDIUM, `v2/NightBody.tsx` about line 288: the room chip does nothing. Frame ev-s-edit-rooms shows 2 chips ("Main room", "Studio"). Show all of the venue's rooms. If the save cannot change a room, the other chips are disabled with a visible reason. A control that does nothing with no reason is not allowed.
3. `v2/NightBody.tsx` about line 136: a skipped session block must show the "This week" tag (drop the `!r.removed` exclusion).
4. Typed input is never lost silently. (a) Editing name or times then tapping "Not running on ..." must keep the edits in the same save, or warn before discarding. (b) On a skipped session, fields and "Publish change" are disabled with the reason "Not running on this date: bring it back to edit".
5. Dates in "Not running on ..." and "Running again on ..." use the short form in the frames ("Fri 11 Dec"). Reuse an existing short date formatter.
6. `data/sessions.ts`: `storedRoomId` duplicates the expression near line 65; use one.

## Tests
Add: last running session cannot be removed or marked not running while a skipped one exists; skipped block shows the tag; typed edits survive or warn; an EDITED session keeps its room id in the built command. They must fail on b26972e97, except the room id one if the behaviour already holds.

## Done when
tsc has 0 errors in your files, knip adds no finding, organiser tests pass. Fill the whole PR body from the repo PR template (the `gate` check is red because it is still TO FILL), including "Verified on real data" and "Phone QA"; if `gh` cannot edit it, put the full text in your report. Commit, push once, `[worker-done <ticket>]` in the last commit subject.
