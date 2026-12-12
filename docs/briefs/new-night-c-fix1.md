# New event session sheet: review fixes

Size: 4 files, 200 lines
Repo 123constante/bachata-website. Branch `claude/new-night-c` ALREADY EXISTS with PR #3064: check it out from origin and add commits. Do not open a new PR. Flag `organiserMatchCreate` stays off.
Full review: `origin/claude/review-3064-r1:docs/review/3064-r1.md` (read findings 1, 2, 4, 5, 6).

## Files (only these, under src/modules/organiser/p3/new/)
SheetSession.tsx, sheetsC.css, the part C test file in __tests__, and model.ts only if a helper is truly needed.

## Fix
1. A session the app refuses must never enter the draft, because it silently stops every later save. Before "Add it" commits, run the existing check (`everyAdd(parseTree(null), row).problem` in `p3/data/sessions.ts`, or the same `timesProblem` / `titleProblem` it uses). If there is a problem, show it in the sheet, keep everything typed, commit nothing. This includes a start with no end: require the end for now and show "Add the end time." (the server cannot yet accept an end-less session; keep the mockup label unchanged).
2. "Add it" must not delete existing sessions that carry content. A row is "untouched" only if start, end, people, title, type and levels are all empty or default.
3. Party gets the DJ picker the mockup shows (reuse the existing people picker the other session types use).
4. Level allows one pick, as the mockup does.

Not in this brief (later): listing and editing added sessions, the place buttons.

## Tests
For each of: start with no end; 23:00 to 23:02; 07:00 to 05:30; a name containing "<". Assert the reason is shown, the draft is unchanged and the typed values are still there. A titled untimed session survives "Add it". Run the new tests against the old code first.

## Done
tsc: 0 errors in touched files. Update the PR body so both check scripts exit 0. Handover `docs/briefs/HANDOVER-new-night-c-fix1.md`.
