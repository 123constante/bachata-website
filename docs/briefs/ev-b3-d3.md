# ev-b3 D3: one-off date, repeats, first date passed

Size: 5 files, 380 lines
Design: owner-approved frozen mockups; every frame's text and CSS is in `docs/briefs/ev-b3-d3-frames.md`.

Read this brief and its frames file with `git fetch origin brief/ev-b3-d3 && git show FETCH_HEAD:docs/briefs/<file>`. Never run `gh api`. All paths are under `src/modules/organiser/p3` unless they start with `../` (that is `src/modules/organiser/`).

Rules:
- The new look shows only when `flags.organiserMatchEventPage` (from `@/lib/featureFlags`) is on. Flag off keeps today's DOM and words exactly.
- Keep new words in your own component or copy file, not `v2/copy.ts`. HTML entities in JSX, never raw Unicode punctuation.
- CSS sizes in px from the frames (phones use a 13.5px root), font stack starts with "Inter Variable".
- Typed input is never lost on an error. A control that cannot work is disabled with a reason. Saving an untouched sheet sends no command.
- Edit only the files listed. If a frame needs another file, do not edit it: name the frame and reason in the PR body.

## First: INVENTORY.md
Before building, write `INVENTORY.md` (scratch file, do not commit): one row per frame: which component draws it, what data reaches it, which taps open it, and GAPs where today's code cannot draw it. End with a coverage count and paste it in the PR body.

## Build
Files: `v2/WhenSheet.tsx`, `v2/RepeatSheetV2.tsx`, new `v2/FirstDateSheet.tsx` (its CSS may sit in a small `v2/firstDate.css`), `v2/GoLiveBar.tsx`, new `v2/__tests__/firstDate.test.tsx`.

- One-off date sheet: "Date", "Save the date", the empty state "Add a date.", the saved state. Keep the booked-people confirm that is already there.
- Repeats sheet and the "Change repeat?" warning that lists the dates whose own changes would be removed, matched to the frames.
- Draft whose first date has passed (`../shared/goLiveKeys.ts` already has the key): the bar says so, opens the "First date" sheet, and "Put it live" goes through the existing go-live path. No new server call. Frames `ev-d-firstpast*` come from the approved `moves-kit.html`.
- If a file is too big for the line cap, split CSS out before cutting behaviour.

## Test
Cover: one-off date unchanged sends nothing, one-off date changed, empty date, repeats warn then keep, first date passed with gaps and with none. Assert the exact command sent. New tests must fail on the old code.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files, `npx knip` adds no finding, and the organiser tests pass. Commit, push, and put `[worker-done <ticket>]` in the last commit subject.
