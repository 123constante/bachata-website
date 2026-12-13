# ev-dates fixtures: a test page for every date screen (ledger row ev-dates, flag organiserMatchEventPage)

Size: 4 files, 340 lines
Design: `docs/briefs/ev-dates-fixtures-frames.md` in this branch (18 mockup cases: taps and words on screen).

## What main lacks
`git grep -n "ev-d-" origin/main -- src/modules/organiser/p3/r4/__fixtures__` prints nothing.

## Build
The page `/account/p3/fixture/event?case=<case>` (`r4/__fixtures__/eventFixture.tsx`) covers the 18 `ev-` shell cases only. Add the 18 `ev-d-*` cases, so each can be screenshot and compared with its mockup frame. Put their data in a new file `r4/__fixtures__/eventDatesFixture.ts`; eventFixture.tsx only gains the case names and the hook-up.

- Data in each case = the words in its frame (names, dates, levels, counts). Clock and base data as the existing cases.
- A case starts from a normal page and is reached by clicking the real app controls, as the mockup taps do. Seed every read those screens make (past night count, raffle nights, date detail, ...) into the query cache. No case may reach the network.
- Frames that follow a save (changed, changed-list, undo-ask, undone, date-saved, repeats-saved): seed the state after the save (data, router state), never a fake server.
- Write `r4/__fixtures__/eventDatesTaps.json`: `{ "<case>": ["<css selector>" | "type:<selector>=<value>", ...] }`, the clicks on the app page that bring up the frame.
- Change no app screen and no existing case. Where the app cannot show what a frame shows, leave it and list it under "Not covered".
- Test (`__fixtures__/__tests__/`): every ev-d case renders and, after its taps, shows the frame's main words.

## INVENTORY.md step
In the last commit message body, list all 18 cases, each "covered" or "not covered: why", and end with "N of 18 covered".

Done when `npm run typecheck` has 0 errors in your files and the organiser tests pass. Commit, push, `[worker-done <ticket>]` in the last commit subject.
