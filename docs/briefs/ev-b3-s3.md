# ev-b3 S3: not running, rooms, "This week" tag, venue find on every week

Size: 5 files, 350 lines
Design: owner-approved frozen mockups; every frame's text and CSS is in `docs/briefs/ev-b3-s3-frames.md`.

Read this brief and its frames file with `git fetch origin brief/ev-b3-s3 && git show FETCH_HEAD:docs/briefs/<file>`. Never run `gh api`. All paths are under `src/modules/organiser/p3` unless they start with `../` (that is `src/modules/organiser/`).

Rules:
- The new look shows only when `flags.organiserMatchEventPage` (from `@/lib/featureFlags`) is on. Flag off keeps today's DOM and words exactly.
- Keep new words in your own component or copy file, not `v2/copy.ts`. HTML entities in JSX, never raw Unicode punctuation.
- CSS sizes in px from the frames (phones use a 13.5px root), font stack starts with "Inter Variable".
- Typed input is never lost on an error. A control that cannot work is disabled with a reason. Saving an untouched sheet sends no command.
- Edit only the files listed. If a frame needs another file, do not edit it: name the frame and reason in the PR body.

## First: INVENTORY.md
Before building, write `INVENTORY.md` (scratch file, do not commit): one row per frame: which component draws it, what data reaches it, which taps open it, and GAPs where today's code cannot draw it. End with a coverage count and paste it in the PR body.

## Build
Files: `v2/NightBody.tsx`, `v2/EveryBody.tsx`, `data/sessions.ts`, `new/SheetSession.tsx`, new `v2/__tests__/sessionWiring.test.tsx`.

- `SessionSheetV2` already has the optional props `notRunning` and `rooms`; nothing passes them. Pass both. Do not edit that file.
- Not running on one date: "Not running on <date>" / "Running again on <date>", the timeline row says "Not on this week", saved as that date's own programme only. Running again restores it.
- Rooms: pass the venue's rooms when the event has them; show the room in the timeline line. `formOf` in `NightBody.tsx` hard-codes `roomId: null`: read the stored room, and prove that saving an untouched session keeps its room.
- "This week" tag on a session that differs from the usual week.
- `NightTimeline` in `new/SheetSession.tsx` is also used by the create flow: the create flow must not change.
- Every-week tab: with the flag on, mount `v2/VenueFind` (`mode="usual"`) instead of `WhereSheet`, saving through the existing `saveVenue`. Do not edit `VenueFind.tsx` (another worker owns it). The video sheet is already mounted there: check it against the frame only.
- "Live now for <date>." toast and "Undo your changes" belong to a later brief: do not build them.

## Test
Cover: skip and restore one session (exact programme payload), untouched save sends nothing, room survives an edit, tag only on changed sessions, flag off unchanged. New tests must fail on the old code.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files, `npx knip` adds no finding, and the organiser tests pass. Commit, push, and put `[worker-done <ticket>]` in the last commit subject.
