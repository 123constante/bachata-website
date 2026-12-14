# ev-venue-desc fixtures C2: test-page cases for 9 venue screens (ledger row ev-venue-desc, flag organiserMatchEventPage)

Size: 5 files, 350 lines
Design: `docs/briefs/ev-venue-desc-fixtures-c2-frames.md` in this branch (9 mockup cases: words, positions and styles).

Never run `gh api`. Read briefs with `git fetch origin <brief-branch> && git show FETCH_HEAD:<path>`.

## What main lacks
`git grep -n "ev-v-venue-none-of-these" origin/main -- src/modules/organiser/p3/r4/__fixtures__` prints nothing.
Needs fixtures C1 on main: `git grep -n "eventVenueFixture" origin/main` must print lines. If it prints nothing, stop and report.

## Build
The page `/account/p3/fixture/event?case=<case>` (`r4/__fixtures__/eventFixture.tsx`). Add these 9 the same way the `ev-v-desc*` and `ev-v-flyer*` cases were added:
`ev-v-venue-none-of-these`, `ev-v-venue-form`, `ev-v-venue-form-noname`, `ev-v-venue-web`, `ev-v-venue-photo`, `ev-v-venue-photo-added`, `ev-v-venue-dancers`, `ev-v-venue-saved`, `ev-v-venue-existing-saved`.
Extend `r4/__fixtures__/eventVenueFixture.ts` and `eventVenueTaps.json` from C1; `eventFixture.tsx` only gains the case names and the hook-up. Screen under test: `v2/VenueFind.tsx`, with `v2/WhereSheet.tsx` and the app's add-a-venue screens, as mounted from the Venue chip.

Mockup taps (which state each case is; click the matching real app controls):
- none-of-these: Venue chip, "Venue name", type, "Find it", "None of these".
- form: results, "Sample Dance Rooms", "Change or add details". form-noname: form, clear the name, "Save venue".
- web / photo / dancers: form, then that tile. photo-added: photo, add one photo.
- saved: isthis, "Yes, save venue". existing-saved: results, "The Vaults Bar" (already on Bachata Calendar).

- Data in each case = the words in its frame. Clock and base data as the existing cases.
- Seed every read the screen makes. Answer every command, map search, edge function call and upload from the fixture's local stubs. No case may reach the network (no real map, no geocoder).
- A file picker cannot be tapped: see how the flyer and batch A cases choose a file. A case that cannot be reached by clicks goes under "Not covered".
- Extend `r4/__fixtures__/eventVenueTaps.json`: `{ "<case>": ["<css selector>" | "type:<selector>=<value>", ...] }`, the clicks on the app page that bring up the frame.
- Test (`__fixtures__/__tests__/eventVenueFixture.test.tsx`): every covered case renders and, after its taps, shows the frame's main words.
- Change no app screen and no existing case. Where the app cannot show what a frame shows, list it under "Not covered". Do not fake it.

## Two checks that failed batch A in CI
- knip: export nothing that no other file imports.
- `shared/__tests__/publicCache.test.tsx`: a fixture file naming `series_command_p5` or `occurrence_command_p5` needs an `EXEMPT` line there (that is the 5th file).

## INVENTORY.md step (do this first)
Before building, write `INVENTORY.md` (scratch, not committed): for each of the 9 cases, every field, state and option its frame shows, where the current Website app draws it (file:line), and GAPs where it does not (admin app and public page: not touched, test data only). End with a coverage count. Put the case list in the last commit message body, each "covered" or "not covered: why", ending "N of 9 covered".

Done when `npm run typecheck` has 0 errors in your files and the organiser tests pass. Commit, push, `[worker-done <ticket>]` in the last commit subject.
