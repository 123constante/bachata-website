# ev-b3 V1: "Find it by" venue search for one date

Size: 4 files, 350 lines
Design: owner-approved frozen mockup `night-timeline.html`; every frame's text and CSS is in `docs/briefs/ev-b3-v1-frames.md`.

Read this brief and its frames file with `git fetch origin brief/ev-b3-v1 && git show FETCH_HEAD:docs/briefs/<file>`. Never run `gh api`. All paths are under `src/modules/organiser/p3`.

Rules:
- The new look shows only when `flags.organiserMatchEventPage` (from `@/lib/featureFlags`) is on. Flag off keeps today's DOM and words exactly.
- Keep new words in your own copy file or component, not `v2/copy.ts`. HTML entities in JSX, never raw Unicode punctuation.
- CSS sizes in px from the spec (phones use a 13.5px root), font stack starts with "Inter Variable".
- Typed input is never lost on an error, including going Back between steps. A failed save or search shows its error. Saving the venue already set sends no command.
- Edit only the files listed. Do NOT edit `v2/WhereSheet.tsx` or `new/sheets.tsx` (owned by another job). `new/SheetPlace.tsx` already does this search for create: reuse its lookup calls, do not copy them.
- If a frame needs another file, do not edit it: name the frame and reason in the PR body.

## First: INVENTORY.md
Before building, write `INVENTORY.md` (scratch file, do not commit): one row per frame in the frames file: which component draws it, what data reaches it, which taps open it, and GAPs where today's code cannot draw it. End with a coverage count and paste it in the PR body.

## Build
Files: `v2/NightPlace.tsx`, new `v2/VenueFind.tsx`, new `v2/venueFind.css`, new `v2/__tests__/venueFind.test.tsx`.
With the flag on, the Venue chip opens `VenueFind` in place of `WhereSheet`: "Find it by" (name, postcode, Google Maps link), the input step with "Type it first.", "Which one is it?" results, saving an existing venue through the same `onSave`. The "Back to usual" action that `WhereSheet` offers on a changed date must stay reachable.
"None of these" and a search with no result open the existing add-venue flow (`../shared/VenueAddSheet.tsx`, unchanged). Its new look is a later brief.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, and put `[worker-done <ticket>]` in the last commit subject.
