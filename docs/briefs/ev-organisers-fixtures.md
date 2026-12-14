# ev-organisers fixtures: a test page for every Organisers box screen (ledger row ev-organisers, flag organiserMatchEventPage)

Size: 4 files, 340 lines
Design: `docs/briefs/ev-organisers-fixtures-frames.md` in this branch (8 mockup cases: taps, words, positions and styles).

Never run `gh api`. Read briefs with `git fetch origin <brief-branch> && git show FETCH_HEAD:<path>`.

## What main lacks
`git grep -n "ev-o-" origin/main -- src/modules/organiser/p3/r4/__fixtures__` prints nothing.

## Build
The page `/account/p3/fixture/event?case=<case>` (`r4/__fixtures__/eventFixture.tsx`) covers the `ev-` shell cases, the `ev-d-*` date cases and the `ev-c-*` cancel cases. Add these 8 cases the same way the `ev-c-*` cases were added (`eventCancelFixture.ts`, `eventCancelTaps.json`, its test): `ev-o-box`, `ev-o-mine`, `ev-o-added`, `ev-o-other-off`, `ev-o-two-pages`, `ev-o-ask-team`, `ev-o-saved`, `ev-o-oneoff-box`. Put their data in a new file `r4/__fixtures__/eventOrgFixture.ts`; `eventFixture.tsx` only gains the case names and the hook-up. The app screen under test is `v2/OrgSheet.tsx`, mounted by `v2/EveryBody.tsx` and `v2/OneOffBody.tsx`.

- Data in each case = the words in its frame (organiser page names, which are the person's own, which is locked). Clock and base data as the existing cases.
- A case starts from a normal page and is reached by clicking the real app controls, as the mockup taps do. `#pick [data-c="N"]` is the mockup's own case picker, not an app control: it means that case needs different data (read it from the frame's words).
- Seed every read those screens make (own organiser pages, searchable organisers, team role, ...) into the query cache. No case may reach the network.
- A frame that follows a save (`ev-o-saved`): answer the command from the fixture's local rpc stub and serve the state after the save, as `cancelRpc` does. Never a fake server.
- Write `r4/__fixtures__/eventOrgTaps.json`: `{ "<case>": ["<css selector>" | "type:<selector>=<value>", ...] }`, the clicks on the app page that bring up the frame. A `<select>` is chosen with `type:`; if the existing taps runner cannot do that, say so in the commit body.
- Change no app screen and no existing case. Where the app cannot show what a frame shows, leave it and list it under "Not covered". Do not fake it in the fixture.
- Test (`__fixtures__/__tests__/eventOrgFixture.test.tsx`): every covered case renders and, after its taps, shows the frame's main words.

## INVENTORY.md step (do this first)
Before building, write `INVENTORY.md` (scratch, not committed): for each of the 8 cases, every field, state and option its frame shows, where the current Website app draws it (file:line), and GAPs where it does not (admin app and public page: not touched, test data only). End with a coverage count. Put the case list in the last commit message body, each "covered" or "not covered: why", ending "N of 8 covered".

Done when `npm run typecheck` has 0 errors in your files and the organiser tests pass. Commit, push, `[worker-done <ticket>]` in the last commit subject.
