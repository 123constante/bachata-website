# Fix job: course screens review defects (prototype only)

Branch: claude/course-everyone-draw
Size: one job, prototype/course-everyone/ only (PR #3964)

`drawing.html` in this folder is the approved sketch. Match it where it and the screens differ. `FEATURE.md` is the checklist.
Line numbers are at 41e59f427. Every defect below was checked in the code.

## Files

- prototype/course-everyone/screens.tsx
- prototype/course-everyone/main.tsx
- prototype/course-everyone/data.ts
- prototype/course-everyone/mock.ts
- prototype/course-everyone/course.css
- prototype/course-everyone/cases.json
- prototype/course-everyone/walk.mjs
- prototype/course-everyone/spec/

## Defects to fix

1. Edit after live, then Name, then Save lands on the check page with "Publish" for a course that is already live. It must return to Edit.
2. `golive` keeps the answers: home still says "Carry on with your course" and a second course opens the old one. After going live, home has no carry-on and a new course starts blank. The live, share and edit screens of the published course must still show its answers.
3. `classes()` ignores the chosen days: Tue + Thu lists weekly dates from the start date, all at the first time. The list must follow the chosen days (and the second time where `own` is on), for every repeat choice.
4. `gaps` only checks non-empty. Amount "abc" or 0, a bad booking link and a half-filled second time count as done. Use the sketch's `WHY` checks.
5. Remove "We need your dancer profile first ..." from the page-name screen. `FEATURE.md`: profile after, never blocks. Change no server code.
6. One-class change: the time boxes are not connected (always saves 20:30 to 21:30). Connect them; add the day field, "Put it back" and undo as the sketch has them.
7. `note` writes to `q`, which the venue and teacher search boxes share. Give the note its own field.
8. A failed read says "Your photo is kept" but the photo is never set. Keep the photo (or link) on a failed read. "Found nothing" offers only Cancel: offer "Type it in" and "Try another".
9. Check page: found lines cannot be unticked and there is no "Try another photo / link" (sketch has both). With only the end time missing it says "Add days and times" and hides the found days and start time: show what was found and ask for the end.
10. "Not finished yet" is reachable only from "Finish later": make it reachable the way the sketch and `FEATURE.md` allow. A signed-in organiser who already has a page is asked for a page name when signing in at Publish: skip it (one page goes straight on, two or more pick).

## Done

- Each of the 10 has a case in `cases.json` or an assertion in `walk.mjs` that fails on the old code.
- `walk.mjs` passes with 0 failures at 390 and 320 wide; specs regenerated.
- No file outside `prototype/course-everyone/` changes. No exit or skip link on a required question. Flyer and link screens never say "price".
- Run the repo checks CI fails most before the last push. Do not merge. Last commit message carries the `[worker-done <ticket>]` marker.
