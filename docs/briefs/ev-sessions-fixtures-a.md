# ev-sessions fixtures A: test-page cases for the 15 session sheet screens (ledger row ev-sessions, flag organiserMatchEventPage)

Size: 4 files, 340 lines
Design: `docs/briefs/ev-sessions-fixtures-a-frames.md` in this branch (15 mockup cases: words, positions and styles).

Never run `gh api`. Read briefs with `git fetch origin <brief-branch> && git show FETCH_HEAD:<path>`.

## What main lacks
`git grep -n "ev-s-" origin/main -- src/modules/organiser/p3/r4/__fixtures__` prints nothing.

## Build
The page `/account/p3/fixture/event?case=<case>` (`r4/__fixtures__/eventFixture.tsx`) covers the `ev-`, `ev-d-*`, `ev-c-*` and `ev-o-*` cases. Add these 15 cases the same way the `ev-o-*` cases were added (`eventOrgFixture.ts`, `eventOrgTaps.json`, its test): `ev-s-add`, `ev-s-add-party`, `ev-s-add-performance`, `ev-s-add-masterclass`, `ev-s-added`, `ev-s-edit-class`, `ev-s-edit-class-invites`, `ev-s-edit-party`, `ev-s-edit-every`, `ev-s-edit-rooms`, `ev-s-rooms-timeline`, `ev-s-not-running`, `ev-s-not-running-sheet`, `ev-s-removed`, `ev-s-empty`. Put their data in a new file `r4/__fixtures__/eventSessionFixture.ts`; `eventFixture.tsx` only gains the case names and the hook-up. The app screen under test is `v2/SessionSheetV2.tsx` and the night timeline that opens it.

Mockup taps (the clicks that produce each frame in the mockup; use them to know which state each case is, then click the matching real app controls):
`data-open="0"` opens one date, `data-open="every"` the every-date tab, `data-x="add"` Add, `data-type` the session type chip, `data-s="N"` the Nth session row, `data-x="skip"` not running this date, `data-x="remove"` remove, `data-x="save"` save. `#pick [data-c="1"]` picks different mockup data (two rooms).
- add: open date, add. add-party/performance/masterclass: then the type chip. added: add, save.
- edit-class / edit-class-invites / edit-party: session 0 / 1 / 2 on a date. edit-every: session 0 on every. edit-rooms: two rooms, session 0. rooms-timeline: two rooms, date open.
- not-running: session 0, skip. not-running-sheet: then session 0 again. removed: every, session 2, remove. empty: every, remove session 0 three times.

- Data in each case = the words in its frame. Clock and base data as the existing cases.
- Seed every read those screens make into the query cache. No case may reach the network.
- A frame that follows a save: answer the command from the fixture's local rpc stub and serve the state after the save, as the existing cases do. Never a fake server.
- Write `r4/__fixtures__/eventSessionTaps.json`: `{ "<case>": ["<css selector>" | "type:<selector>=<value>", ...] }`, the clicks on the app page that bring up the frame.
- Change no app screen and no existing case. Where the app cannot show what a frame shows, leave it and list it under "Not covered". Do not fake it in the fixture.
- Test (`__fixtures__/__tests__/eventSessionFixture.test.tsx`): every covered case renders and, after its taps, shows the frame's main words.

## INVENTORY.md step (do this first)
Before building, write `INVENTORY.md` (scratch, not committed): for each of the 15 cases, every field, state and option its frame shows, where the current Website app draws it (file:line), and GAPs where it does not (admin app and public page: not touched, test data only). End with a coverage count. Put the case list in the last commit message body, each "covered" or "not covered: why", ending "N of 15 covered".

Done when `npm run typecheck` has 0 errors in your files and the organiser tests pass. Commit, push, `[worker-done <ticket>]` in the last commit subject.
