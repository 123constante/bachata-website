# ev-b3 S1: add and edit session sheet

Size: 4 files, 400 lines
Design: owner-approved frozen mockup `night-timeline.html`; every frame's text and CSS is in `docs/briefs/ev-b3-s1-frames.md`.

Read this brief and its frames file with `git fetch origin brief/ev-b3 && git show FETCH_HEAD:docs/briefs/<file>`. Never run `gh api`. All paths are under `src/modules/organiser/p3`.

Rules:
- The new look shows only when `flags.organiserMatchEventPage` (from `@/lib/featureFlags`) is on. Flag off keeps today's DOM and words exactly.
- Keep new words in your own copy file, not `v2/copy.ts`. HTML entities in JSX, never raw Unicode punctuation.
- CSS sizes in px from the spec (phones use a 13.5px root), font stack starts with "Inter Variable".
- Typed input is never lost on an error. A control that cannot work is disabled with a reason. Saving an untouched sheet sends no command.
- Edit only the files listed. If a frame needs another file, do not edit it: name the frame and reason in the PR body.

## First: INVENTORY.md
Before building, write `INVENTORY.md` (scratch file, do not commit): one row per frame in `docs/briefs/ev-b3-s1-frames.md` (9): which component draws it, what data reaches it, which taps open it, and GAPs where today's code cannot draw it. End with a coverage count and paste it in the PR body.

## Build
Files: `v2/SessionSheetV2.tsx`, new `v2/sessionSheet.css`, new `v2/copySession.ts`, new `v2/__tests__/sessionSheet.test.tsx`.
"Add it", "Publish change", "This changes X only", "Not running on X", "Running again" and Room chips as drawn. Not-running and room controls are OPTIONAL props (a later brief wires them; with no prop, do not draw them). End time stays required. DJ invite is not in this batch.
The sheet is also used by `v2/EveryBody.tsx` and `v2/WhenSheet.tsx`: do not change their props. The invites and people picker blocks inside the sheet belong to another brief (S2): leave `ClassInvites`, `UnclaimedTeachers` and `PeoplePickerScreen` alone.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, and put `[worker-done <ticket>]` in the last commit subject.
