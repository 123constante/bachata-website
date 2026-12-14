# ev-venue-desc fixtures B: test-page cases for the 10 flyer screens (ledger row ev-venue-desc, flag organiserMatchEventPage)

Size: 5 files, 350 lines
Design: `docs/briefs/ev-venue-desc-fixtures-b-frames.md` in this branch (10 mockup cases: words, positions and styles).

Never run `gh api`. Read briefs with `git fetch origin <brief-branch> && git show FETCH_HEAD:<path>`.

## What main lacks
`git grep -n "ev-v-flyer" origin/main -- src/modules/organiser/p3/r4/__fixtures__` prints nothing.
Needs website#3210 (venue fixtures A) on main: `git grep -n "eventAboutFixture" origin/main` must print lines. If it prints nothing, stop and report.

## Build
The page `/account/p3/fixture/event?case=<case>` (`r4/__fixtures__/eventFixture.tsx`). Add these 10 the same way the `ev-v-desc*` cases were added (`eventAboutFixture.ts`, `eventAboutTaps.json`, its test):
`ev-v-flyer`, `ev-v-flyer-every`, `ev-v-flyer-main`, `ev-v-flyer-add`, `ev-v-flyer-added`, `ev-v-flyer-photo`, `ev-v-flyer-empty`, `ev-v-flyer-video-first-error`, `ev-v-flyer-video-tile`, `ev-v-flyer-full`.
Put their data in a new file `r4/__fixtures__/eventFlyerFixture.ts`; `eventFixture.tsx` only gains the case names and the hook-up. Screen under test: `v2/FlyerSheet.tsx`, mounted by `v2/NightBody.tsx` and `v2/EveryBody.tsx`.

Mockup taps (which state each case is; click the matching real app controls). `data-open="0"` opens one date, `data-open="every"` every week, `data-f="flyer"` the flyer row, `data-pic="N"` picture N, `data-x="addpic"` Add, `"addphoto"` "Photos from your phone" (one picture arrives each time), `"addvideo"` "Add the video", `"premove"` Remove, `"pback"` "Back to all pictures".
- flyer: date, flyer. flyer-every: every week, flyer. main: flyer, picture 0. add: flyer, Add. added: flyer, Add, one photo. photo: added, then picture 1.
- empty: flyer, picture 0, Remove. video-first-error: empty, then Add, add the video. video-tile: flyer, Add, add the video, then picture 1.
- full: flyer, then Add + one photo eleven times (limit 10), picture 1, back.

- Data in each case = the words in its frame. Clock and base data as the existing cases.
- Seed every read the screen makes. Answer every command, edge function call and upload from the fixture's local stubs. No case may reach the network.
- A file picker cannot be tapped: see how batch A and the existing flyer tests choose a file. A case that cannot be reached by clicks goes under "Not covered".
- Write `r4/__fixtures__/eventFlyerTaps.json`: `{ "<case>": ["<css selector>" | "type:<selector>=<value>", ...] }`, the clicks on the app page that bring up the frame.
- Test (`__fixtures__/__tests__/eventFlyerFixture.test.tsx`): every covered case renders and, after its taps, shows the frame's main words.
- Change no app screen and no existing case. Where the app cannot show what a frame shows, list it under "Not covered". Do not fake it.

## Two checks that failed batch A in CI
- knip: export nothing that no other file imports.
- `shared/__tests__/publicCache.test.tsx`: a fixture file naming `series_command_p5` or `occurrence_command_p5` needs an `EXEMPT` line there (that is the 5th file).

## INVENTORY.md step (do this first)
Before building, write `INVENTORY.md` (scratch, not committed): for each of the 10 cases, every field, state and option its frame shows, where the current Website app draws it (file:line), and GAPs where it does not (admin app and public page: not touched, test data only). End with a coverage count. Put the case list in the last commit message body, each "covered" or "not covered: why", ending "N of 10 covered".

Done when `npm run typecheck` has 0 errors in your files and the organiser tests pass. Commit, push, `[worker-done <ticket>]` in the last commit subject.
