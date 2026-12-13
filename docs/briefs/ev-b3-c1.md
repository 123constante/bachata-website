# ev-b3 C1: cancel sheets (one date, one-off, put back, all dates)

Size: 4 files, 350 lines
Design: owner-approved frozen mockup `night-timeline.html`; every frame's text and CSS is in `docs/briefs/ev-b3-c1-frames.md`.

Read this brief and its frames file with `git fetch origin brief/ev-b3-c1 && git show FETCH_HEAD:docs/briefs/<file>`. Never run `gh api`. All paths are under `src/modules/organiser/p3`.

Rules:
- The new look shows only when `flags.organiserMatchEventPage` (from `@/lib/featureFlags`) is on. Flag off keeps today's DOM and words exactly.
- Keep new words in your own copy file or component, not `v2/copy.ts`. HTML entities in JSX, never raw Unicode punctuation.
- CSS sizes in px from the spec (phones use a 13.5px root), font stack starts with "Inter Variable".
- Typed input is never lost on an error. A failed save shows its error where the person can see it. A control that cannot work is disabled with a reason.
- No two buttons may fire the same cancel twice: disable while busy.
- Edit only the files listed. If a frame needs another file, do not edit it: name the frame and reason in the PR body.

## First: INVENTORY.md
Before building, write `INVENTORY.md` (scratch file, do not commit): one row per frame in the frames file: which component draws it, what data reaches it, which taps open it, and GAPs where today's code cannot draw it. End with a coverage count and paste it in the PR body.

## Build
Files: `v2/CancelNight.tsx`, new `v2/cancelSheets.css`, `v2/EventStatusSheets.tsx`, new `v2/__tests__/cancelLook.test.tsx`.
Owner decisions (already made, follow the mockup):
- Cancelling one weekly date has no reason choice and saves "No reason" (`noReasonLabel`). If the reason list has not loaded or has no such row, the button is disabled with a line saying why.
- "See buyers" shows only when tickets are sold. If no handler reaches these files, leave it out and name it in the PR body.
- Put back is one tap from the "Put ... back on" button, then "Back on." if the note exists; show a failure if the save fails.
- One-off cancel: "Why is it off?" list from `useCancelReasons`, then a confirm step with Back.
- "Cancel every coming date": match the frames, saves "No reason".
- Refund blocks (frames with "orders to refund") are NOT in this brief.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, and put `[worker-done <ticket>]` in the last commit subject.
