# Handover: night facts screens (dt_c40db2618515)

Brief: `docs/briefs/night-facts-screens.md` on `brief/night-facts-screens` (blob 89db17142). Branch `claude/night-facts-screens`.

## Needs the orchestrator

1. **Dancer-area isolation is red on this branch (green on main).** The brief asks for one PR that changes
   both `src/modules/dancer-app/**` and `src/modules/raffle-win/**`; rule (a) refuses that unless the seven
   raffle-win files are listed in `scripts/dancer-area-isolation-allowlist.json`. The brief bars `scripts/**`
   and the check says a new seam is an orchestrator decision, so it was not edited. Either list the files
   below, or split the PR in two:
   `src/modules/raffle-win/` + `__tests__/winPolish.test.tsx`, `model.ts`, `pick/EventCard.tsx`,
   `pick/PickEventCard.tsx`, `pick/PickScreen.tsx`, `pick/__tests__/pick.test.tsx`, `pick/pickModel.ts`.
2. **The PR body below must be pasted in.** `gh pr` is refused in this sandbox and the task bars `gh api`,
   so the bot-opened PR still has its TO FILL lines. No preview URL could be read for the same reason.

## Done

- Win card: one ticket per current win, soonest first, each with that date's facts and its own "I can't come".
- Pick list: `PickEventCard.tsx`; search matches any date's venue and title.

## Choices to know about

- WinCard shows when `homeGoldenLook` is on. Off = the old card, unchanged (first win only). The production
  value of that switch could not be read from here.
- An event with a specially titled first date is named by `series_title` in the pick list; the line above the
  Lock button names the picked date's own title.
- Scanned wins and a win whose night is unknown keep today's card. A locked win still hides a scanned one.
- Small additions to the drawing: broken-flyer fallback, optional facts and event link, the "just won" words,
  the `night` id in the "I can't come" link (that page needs it), room for a long title under FREE ENTRY.

## State

tsc run on 98f07a3b0: 0 errors in branch files (the commit after it is docs only). Nothing left to build.

## PR body

## Summary
The winner's home card and the raffle pick list now show the venue, address, map, event page, flyer and title of the date the person holds, not the usual weekly event's. Two or more wins each get their own ticket, soonest first. Search in the pick list matches any date's venue or title. No times on the win card (brief).

**Known red: dancer-area isolation.** The brief puts dancer-app and raffle-win files in one PR; the allow-list is an orchestrator decision and was not edited. See `docs/handover/night-facts-screens.md`.

Test files changed, none loosened: `winPolish.test.tsx` imports the renamed card; `journeyGuards.test.tsx` lists `WinTicket.tsx` beside `homeRaffleWin.tsx`, because its images are event flyers moved from that file, not avatars.

## Six situations
- Signed out: no card and no read (existing test).
- No signal: same error and retry; a flyer that fails shows the title or initials (tested).
- Reload or Back: same reads, last good ticket kept (existing tests).
- Second save: n/a, nothing new is saved.
- Account type: no role branch added.
- Off or not loaded: a reply without the new keys shows no empty rows, "null" or dead buttons (tested).

## CI steps run locally
| Job | Result |
|---|---|
| typecheck: tsc | 0 errors |
| unit-tests: test:unit | 45,549 passed; 17 failed in 5 contract/integrity files, the same 17 on main in this sandbox |
| unit-tests: dancer-area isolation | RED, 7 raffle-win files not on the allow-list |
| knip | pass |
| perf-budget: build and budgets | build and chunk-cycles pass; bundle-budget, first-load-requests and lazy-route-css cannot pass in this sandbox, same exit codes on a main build |
| architecture: mojibake, legacy tables | pass |
| architecture: lint:architecture | red on main too (51 before and after) |
| architecture: check:images strict | red on main too; none from the new files |
| typecheck: rpc-typing, wallclock-brand | red on main too; no file of this PR listed |
| e2e smoke, SEO, Lighthouse | not run |

## Verified on real data
- Shapes surveyed: read-only counts on prod. 21 locked wins and 2 scanned, every one with venue, address, postcode, http(s) map link, site event path and flyer; 1 with its own title; nobody holds two. Next 60 days: 469 dates in 69 series; 65 with no venue, postcode, map or flyer; 106 with no address; 1 series with more than one venue, 2 with more than one flyer, 1 with more than one title; 0 odd map links or paths; longest title 50, longest address 87 characters.
- Checks run: matrix tests for own title, no address, no map, no flyer, broken flyer, two wins, unknown night, just won, old reply, unsafe map link and path, search by a later date; browser walk with made-up data in the same shapes.
- NOT verified: a real winner's signed-in screen; the two-wins card on real data (nobody has two); the production value of the golden-look switch.

## Phone QA
- Sizes checked: 390x844 and 320x844, no sideways scroll, no button under 44px on the card or list.
- Walked: Home with one win, two wins, no address with a broken flyer, and an old reply; door view and back; pick list search, open, choose a date.
- Not verified: a real phone; the Vercel preview (its URL could not be read from the sandbox); opening Map and See the event.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDEN3NaC5tk8ndVyCX
