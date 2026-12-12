# ev-shell W4: test page for the 18 event-status frames

Size: 5 files, 400 lines
Design: owner-approved frozen mockup `night-timeline.html`; the visible text of every case is in `docs/briefs/ev-shell-w4-frames.md`, CSS values are in `docs/briefs/ev-shell-w2b.md` and the earlier ev-shell briefs on `brief/ev-shell-w2b`.

Read this brief and the frames file with `git fetch origin brief/ev-shell-w4 && git show FETCH_HEAD:docs/briefs/<file>`. Never run `gh api`. All paths are under `src/modules/organiser/p3`. Flag off must keep today's DOM and words.

## First: INVENTORY.md
Before building, write `INVENTORY.md` (scratch file, do not commit): one row per case in the frames file (18): which real route and component draws it, what data or router state reaches it, which taps open it, and GAPs where today's code cannot draw the frame. End with a coverage count and paste it in the PR body.

## Build
1. New `r4/__fixtures__/eventFixture.tsx`, the same pattern as `r4/__fixtures__/eventsFixture.tsx` (own MemoryRouter, seeded React Query cache that never fetches, real `R4Shell` and real screens). Route `/account/p3/fixture/event?case=<case>`, one case per frame name in the frames file, data copied from that case (names, times, dates, counts, line-up). Fixture today is the date the frames imply (Fri 11 Dec 2026; use what `ev-end-tonight` needs).
   - A frame that is a sheet (`ev-end`, `ev-pause-ask`, `ev-cancelall`, `ev-remove-*`, `ev-lastnight`, `ev-one-end`, `ev-end-tonight`) is reached by tapping on the page, so seed the page data; do not add props to force a sheet open.
   - A frame that only appears after a save (paused, live again, restarted, ended, removed, one-off paused or ended) gets its own seeded data and router state.
   - No case may send a real command. Where a frame needs a server answer (`ev-remove-sold`: blocked because tickets are sold), stub the answer inside the fixture only, without editing the save code used by the live app.
2. `shell/P3Routes.tsx`: add the route next to the two existing fixture routes, behind `flags.organiserMatchFixtures`, lazy.
3. `r4/R4Shell.tsx`: behind `flags.organiserMatchEventPage`, the single event page draws no grey exit bar and no bottom tabs (the frames have neither; the page has its own "My events" back link and bottom buttons). My events frames keep the tabs.
4. `r4/MatchStates.tsx` (about line 46): "Start it again" is not greyed while a retry is saving. `Top` is used as a component defined inside the render, so it remounts; call it as a function.
5. One test file `r4/__fixtures__/__tests__/eventFixture.test.tsx`: every case renders without the unknown-case message; the event page has no exit bar with the flag on and keeps it with the flag off.

If a frame cannot be drawn without editing more files, do not edit them: list the frame and the exact reason in the PR body.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, and put `[worker-done <ticket>]` in the last commit subject.
