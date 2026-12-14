# ev-cancel fixtures: a test page for every cancel screen (ledger row ev-cancel, flag organiserMatchEventPage)

Size: 4 files, 340 lines
Design: `docs/briefs/ev-cancel-fixtures-frames.md` in this branch (19 mockup cases: taps and words on screen).

## What main lacks
`git grep -n "ev-c-" origin/main -- src/modules/organiser/p3/r4/__fixtures__` prints nothing.

## Build
The page `/account/p3/fixture/event?case=<case>` (`r4/__fixtures__/eventFixture.tsx`) covers the `ev-` shell cases and the `ev-d-*` date cases. Add the 19 `ev-c-*` cases the same way the `ev-d-*` cases were added (`eventDatesFixture.ts`, `eventDatesTaps.json`, its test), so each can be screenshot and compared with its mockup frame. Put their data in a new file `r4/__fixtures__/eventCancelFixture.ts`; eventFixture.tsx only gains the case names and the hook-up.

- Data in each case = the words in its frame (names, dates, reasons, counts). Clock and base data as the existing cases.
- A case starts from a normal page and is reached by clicking the real app controls, as the mockup taps do. `#pick [data-c="N"]` is the mockup's own case picker, not an app control: it means that case needs different data (read it from the frame's words).
- Seed every read those screens make (sold count, cancellation reasons, date detail, team role, ...) into the query cache. No case may reach the network.
- Frames that follow a save (cancelled, list, back on, all done): answer the command from the fixture's local rpc stub and serve the state after the save, as `datesRpc` does. Never a fake server.
- Write `r4/__fixtures__/eventCancelTaps.json`: `{ "<case>": ["<css selector>" | "type:<selector>=<value>", ...] }`, the clicks on the app page that bring up the frame.
- Change no app screen and no existing case. Where the app cannot show what a frame shows (the refund block is not built: `ev-c-refund-*`), leave it and list it under "Not covered".
- Test (`__fixtures__/__tests__/`): every covered ev-c case renders and, after its taps, shows the frame's main words.

## INVENTORY.md step (do this first)
Before building, write `INVENTORY.md` (scratch, not committed): for each of the 19 cases, every field, state and option its frame shows, where the current Website app draws it (file:line), and GAPs where it does not (admin app and public page: not touched, test data only). End with a coverage count. Put the case list in the last commit message body, each "covered" or "not covered: why", ending "N of 19 covered".

Done when `npm run typecheck` has 0 errors in your files and the organiser tests pass. Commit, push, `[worker-done <ticket>]` in the last commit subject.
