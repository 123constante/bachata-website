# ev-b3 D1: move a date (new event page)

Size: 5 files, 400 lines
Design: owner-approved frozen mockup `moves-kit.html`; every frame's text and CSS is in `docs/briefs/ev-b3-d1-frames.md`.

Read this brief and its frames file with `git fetch origin brief/ev-b3-d1 && git show FETCH_HEAD:docs/briefs/<file>`. Never run `gh api`. All paths are under `src/modules/organiser/p3`.

Rules:
- The new look shows only when `flags.organiserMatchEventPage` (from `@/lib/featureFlags`) is on. Flag off keeps today's DOM and words exactly.
- Keep new words in the new component, not `v2/copy.ts`. HTML entities in JSX, never raw Unicode punctuation.
- CSS sizes in px from the frames (phones use a 13.5px root), font stack starts with "Inter Variable".
- Typed input is never lost on an error. A control that cannot work is disabled with a reason. Choosing the same day sends no command.
- Edit only the files listed. If a frame needs another file, do not edit it: name the frame and reason in the PR body.

## First: INVENTORY.md
Before building, write `INVENTORY.md` (scratch file, do not commit): one row per frame (7): which component draws it, what data reaches it, which taps open it, and GAPs. End with a coverage count and paste it in the PR body.

## Build
Files: `v2/NightDate.tsx` (today renders nothing), new `v2/MoveDateSheet.tsx`, new `v2/moveDate.css`, `v2/WhenSheet.tsx`, new `v2/__tests__/moveDate.test.tsx`.

- Weekly night: "Move this date" button, then the sheet, then the done box with "Undo". Draw only these; header, date arrows and timeline belong to other components.
- Not offered when the date cannot move (past, cancelled, festival): use the existing reasons, disabled with the reason.
- Reuse, do not rewrite: `PLAN.move` and `takenDays` (`data/dates.ts`), `DATE_HAS_PEOPLE`, `peopleCountsOf`, `moveNoticesOf`, `moveOutcomeCopy`, `MOVE_PEOPLE_COPY` (`model/labels.ts`), `pickDayProblem`, and the write path `screens/DateSheet.tsx` uses to send a move (`sendMove`, including `forget(plan)` before an acknowledged resend).
- People on the date: the server refuses with `date_has_people`. Show "N people are on this date" with "Move it anyway" and "Choose another day". "Choose another day" returns to the sheet with the typed day kept.
- "Undo" moves the date back to the old day, at the date's new version, with the acknowledge flag (buyers were already told the new day, so they are emailed again). If Undo fails, keep the done box and show the error.
- One-off event (`v2/WhenSheet.tsx`): changing the date with people on it must show the same confirm step instead of an error.

## Test
Table-driven: no people, tickets only, mixed people, day already taken, cancelled date, past date, one-off with people. Assert the exact command sent, including `acknowledge_people`.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, and put `[worker-done <ticket>]` in the last commit subject.
