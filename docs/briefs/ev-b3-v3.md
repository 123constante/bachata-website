# ev-b3 V3: venue results, "Is this it?", add-venue form

Size: 4 files, 350 lines
Design: owner-approved frozen mockups; every frame's text and CSS is in `docs/briefs/ev-b3-v3-frames.md`.

Read this brief and its frames file with `git fetch origin brief/ev-b3-v3 && git show FETCH_HEAD:docs/briefs/<file>`. Never run `gh api`. All paths are under `src/modules/organiser/p3` unless they start with `../` (that is `src/modules/organiser/`).

Rules:
- The new look shows only when `flags.organiserMatchEventPage` (from `@/lib/featureFlags`) is on. Flag off keeps today's DOM and words exactly.
- Keep new words in your own component or copy file, not `v2/copy.ts`. HTML entities in JSX, never raw Unicode punctuation.
- CSS sizes in px from the frames (phones use a 13.5px root), font stack starts with "Inter Variable".
- Typed input is never lost on an error. A control that cannot work is disabled with a reason. Saving an untouched sheet sends no command.
- Edit only the files listed. If a frame needs another file, do not edit it: name the frame and reason in the PR body.
- Another worker is editing `v2/EveryBody.tsx` to mount `VenueFind`: keep `VenueFind`'s existing props working.

## First: INVENTORY.md
Before building, write `INVENTORY.md` (scratch file, do not commit): one row per frame: which component draws it, what data reaches it, which taps open it, and GAPs where today's code cannot draw it. End with a coverage count and paste it in the PR body.

## Build
Files: `../shared/VenueAddSheet.tsx`, new `../shared/venueAddMatch.css`, `v2/VenueFind.tsx`, new `v2/__tests__/venueAddMatch.test.tsx`.

- Match the frames: "Which one is it?", "Is this it?", the add-venue form (with and without a name, photo, website, "For dancers", nearby facts, "None of these") and the saved states.
- `VenueAddSheet` is also used by the create flow (`new/SheetPlace.tsx`) and by `WhereSheet`. Put the new look behind an optional prop that only `VenueFind` passes. Without the prop the DOM and words stay exactly as today.
- Restyle and reorder only. Lookup, duplicate check and save calls stay as they are; add no server call.

## Test
Cover: without the prop nothing changes; with it each state renders; a failed save keeps every typed field. New tests must fail on the old code.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files, `npx knip` adds no finding, and the organiser tests pass. Commit, push, and put `[worker-done <ticket>]` in the last commit subject.
