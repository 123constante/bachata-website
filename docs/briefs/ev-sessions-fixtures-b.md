# ev-sessions fixtures B: test-page cases for the 17 people, invite and message screens (ledger row ev-sessions, flag organiserMatchEventPage)

Size: 4 files, 350 lines
Design: `docs/briefs/ev-sessions-fixtures-b-frames.md` in this branch (17 mockup cases: words, positions and styles).

Never run `gh api`. Read briefs with `git fetch origin <brief-branch> && git show FETCH_HEAD:<path>`.

## What main lacks
`git grep -n "ev-s-picker\|ev-s-invite" origin/main -- src/modules/organiser/p3/r4/__fixtures__` prints nothing.

## Build
The page `/account/p3/fixture/event?case=<case>` (`r4/__fixtures__/eventFixture.tsx`) already has 14 `ev-s-*` session sheet cases (`eventSessionFixture.ts`, `eventSessionTaps.json`, its test). Add these 17 cases the same way:
`ev-s-claim-message`, `ev-s-invite`, `ev-s-invite-blank`, `ev-s-invite-copied`, `ev-s-invite-fail`, `ev-s-invite-full`, `ev-s-invite-message`, `ev-s-invite-oneoff`, `ev-s-invited-row`, `ev-s-person-removed`, `ev-s-picker`, `ev-s-picker-dj`, `ev-s-picker-noresult`, `ev-s-picker-picked`, `ev-s-picker-results`, `ev-s-resend-fail`, `ev-s-resend-message`.
Put their data in a new file `r4/__fixtures__/eventSessionInviteFixture.ts`; `eventFixture.tsx` only gains the case names and the hook-up. The app screen under test is `v2/SessionSheetV2.tsx` and the people picker, invite and message views it opens.

Mockup taps (which state each case is; click the matching real app controls). `data-open="0"` opens one date, `data-s="N"` the Nth session row, `data-x="addwho"` add a person, `#find` the search box, `data-x="invite"` invite the typed name, `data-inv` the invite name box, `data-invite="0|1"` send the invite (0 one channel, 1 the other: read the frame), `data-send="<name>"` send a message to that person, `data-pick` choose a result, `data-rm="0"` remove the first person, `data-x="copymsg"` copy, `data-x="sentdone"` done. `#pick [data-c="N"]` picks different mockup data.
- picker: open date, session 0, addwho. picker-results: type "so". picker-noresult: type "Zed". picker-picked: pick Sofia. picker-dj: data 2, session 1, addwho.
- invite: picker, type "Zed", invite. invite-blank: then empty the name box. invite-message: then invite 1. invite-copied: then copy. invited-row: invite-message then done.
- invite-oneoff: data 3 (a one-off event) then as invite. invite-full: data 19, as invite, then invite 0. invite-fail: data 20, as invite, then invite 0.
- claim-message: session 1, send to Sofia. resend-message: session 1, send to James. resend-fail: data 20, then as resend-message.
- person-removed: session 0, remove first person.

- Data in each case = the words in its frame. Clock and base data as the existing cases.
- Seed every read those screens make into the query cache or the fixture's local rpc stub. No case may reach the network.
- A frame that follows a command: answer it from the fixture's local rpc stub and serve the state after it. A failure frame: the stub returns the error the app already handles. Never a fake server.
- Add to `eventSessionTaps.json`: `"<case>": ["<css selector>" | "type:<selector>=<value>", ...]`, the clicks on the app page that bring up the frame.
- Change no app screen and no existing case. Where the app cannot show what a frame shows, leave it and list it under "Not covered". Do not fake it in the fixture.
- Test (new `__fixtures__/__tests__/eventSessionInviteFixture.test.tsx`): every covered case renders and, after its taps, shows the frame's main words.

## INVENTORY.md step (do this first)
Before building, write `INVENTORY.md` (scratch, not committed): for each of the 17 cases, every field, state and option its frame shows, where the current Website app draws it (file:line), and GAPs where it does not (admin app and public page: not touched, test data only). End with a coverage count. Put the case list in the last commit message body, each "covered" or "not covered: why", ending "N of 17 covered".

Done when `npm run typecheck` has 0 errors in your files and the organiser tests pass. Commit, push, `[worker-done <ticket>]` in the last commit subject.
