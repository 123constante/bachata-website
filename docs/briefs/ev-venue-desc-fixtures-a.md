# ev-venue-desc fixtures A: test-page cases for the 16 description and video screens (ledger row ev-venue-desc, flag organiserMatchEventPage)

Size: 4 files, 350 lines
Design: `docs/briefs/ev-venue-desc-fixtures-a-frames.md` in this branch (16 mockup cases: words, positions and styles).

Never run `gh api`. Read briefs with `git fetch origin <brief-branch> && git show FETCH_HEAD:<path>`.

## What main lacks
`git grep -n "ev-v-" origin/main -- src/modules/organiser/p3/r4/__fixtures__` prints nothing.

## Build
The page `/account/p3/fixture/event?case=<case>` (`r4/__fixtures__/eventFixture.tsx`) covers the `ev-`, `ev-d-*`, `ev-c-*`, `ev-o-*` and `ev-s-*` cases. Add these 16 the same way the `ev-o-*` cases were added (`eventOrgFixture.ts`, `eventOrgTaps.json`, its test):
`ev-v-desc`, `ev-v-desc-every`, `ev-v-desc-empty`, `ev-v-desc-writing`, `ev-v-desc-written`, `ev-v-desc-tidying`, `ev-v-desc-tidied`, `ev-v-desc-undone`, `ev-v-desc-links`, `ev-v-desc-saved`, `ev-v-video`, `ev-v-video-instagram`, `ev-v-video-badlink`, `ev-v-video-added`, `ev-v-video-has`, `ev-v-video-removed`.
Put their data in a new file `r4/__fixtures__/eventAboutFixture.ts`; `eventFixture.tsx` only gains the case names and the hook-up. The app screens under test are `v2/AboutSheet.tsx`, `v2/VideoSheet.tsx` and `v2/NightVideo.tsx`, mounted by `v2/NightBody.tsx` and `v2/EveryBody.tsx`.

Mockup taps (which state each case is; click the matching real app controls). `data-open="0"` opens one date, `data-open="every"` every week, `data-f="words"` the description row, `data-f="video"` the video row, `data-x="aiwrite"` / `"aitidy"` / `"aiundo"` the AI buttons, `data-x="save"` save.
- desc: date, words. desc-every: every week, words. desc-empty: desc, then empty the box. desc-links: desc, then type "Book at https://example.com or instagram.com/example". desc-saved: type "Two classes, then social.", save.
- desc-writing / tidying: press write / tidy, the reply has not arrived. desc-written / tidied: the reply has arrived. desc-undone: written, then undo.
- video: date, video. video-instagram: type "https://instagram.com/reel/abc", add the link. video-badlink: type "hello", add. video-added: upload a video. video-has: video-added, then open the video row again. video-removed: video-has, then remove.

- Data in each case = the words in its frame. Clock and base data as the existing cases.
- Seed every read those screens make into the query cache. Answer every command, edge function call (the AI write and tidy) and upload from the fixture's local stubs. No case may reach the network. A "writing" case is a stub that never resolves.
- A file upload cannot be tapped: check how the existing taps runner and `flyer`/`video` tests choose a file. If a case cannot be reached by clicks, say so under "Not covered".
- Write `r4/__fixtures__/eventAboutTaps.json`: `{ "<case>": ["<css selector>" | "type:<selector>=<value>", ...] }`, the clicks on the app page that bring up the frame.
- Change no app screen and no existing case. Where the app cannot show what a frame shows, leave it and list it under "Not covered". Do not fake it in the fixture.
- Test (`__fixtures__/__tests__/eventAboutFixture.test.tsx`): every covered case renders and, after its taps, shows the frame's main words.

## INVENTORY.md step (do this first)
Before building, write `INVENTORY.md` (scratch, not committed): for each of the 16 cases, every field, state and option its frame shows, where the current Website app draws it (file:line), and GAPs where it does not (admin app and public page: not touched, test data only). End with a coverage count. Put the case list in the last commit message body, each "covered" or "not covered: why", ending "N of 16 covered".

Done when `npm run typecheck` has 0 errors in your files and the organiser tests pass. Commit, push, `[worker-done <ticket>]` in the last commit subject.
