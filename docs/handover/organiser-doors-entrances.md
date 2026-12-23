# Handover: every organiser entrance opens the front door

Branch `claude/organiser-doors-entrances`, PR #3574. All of it is behind `flags.organiserDoor` (off in production). All parts of the brief are built.

## Left / to know

- **The door treats a failed page read as "no page"** (`DoorPage.tsx`, not ours to change). An organiser who opens `/add-events` directly while that read fails sees set-up; the server still refuses a second page. The old Welcome address and the dancer home panel do not do this.
- **Dancer app, reported not changed:** with the sign-up poster on, someone who first ticks Organiser *inside* the dancer questions finishes those questions before the door opens. Choosing Organiser before the email code goes straight to the door.
- **P3 off:** `/account/o` redirects to `/account/p3`, which then has no route. Same on main.
- A sign-up that ticks Organiser and also Teacher or DJ may see the "Already listed?" screen before the door. It asks nothing about the dancer.
- **Extra files, and why:** `StartEntrance.tsx` (a page read before the redirect, in its own chunk so P3Routes does not grow) and `AuthCallback.tsx` (it chose the dancer questions before the landing was asked).
- tsc run on the final code: 0 errors in branch files.

## PR body

## Summary
Every way in for an organiser opens the one door, `/add-events`, when the `organiserDoor` switch is on. Nobody is asked for dancer details first. Switch off, every target and label is as on main.

| Entrance | Today (switch off) | Switch on | Test |
|---|---|---|---|
| Footer | "Get listed", WhatsApp | "Add your events", door | table, walk |
| /organisers desktop, side card and bar | "List your night", "Join as an organiser", WhatsApp | "Add your events", door | table |
| /organisers phone | "Join", `/account/new` | "Add your events", door | table, walk |
| /for-organisers main button | "Message us on WhatsApp" | "Add your events", door, WhatsApp link under it | table, walk |
| Raffle band | "List your night", `/organisers` | "Add your events", door | table, walk |
| Dancer home panel, no page | opens in place | link to the door | table, walk |
| Dancer home panel, page check failed | opens in place | hidden; the "Open the organiser area" line stays | table |
| Sign-up as Organiser | dancer questions, then Welcome | door | table, callback |
| Launch link (`returnTo=/account/o`) | dancer questions, then `/account/o` | `/account/o`, then the door | callback, walk |
| Sign-in, open request or organiser sign-up, no page | Welcome (dancer questions first if unfinished) | door | table |
| `/account/p3/start`, no page or signed out | Welcome, or sign in | door, query kept | table, walk |
| `/account/p3/start`, has a page or `?o=` | the old screens | the same | table, walk |
| `/account/o`, `/account/p3`, no page | Welcome | door, through `/account/p3/start` | walk |
| `/start-organiser`, `/account/new` | sign-up page; organiser home | door (already on main) | doors/routes.test |
| Header "Sell tickets", "For organisers" links | `/for-organisers` | the same | not changed |

"table" = `organiserDoorEntrances.table.test.tsx`, "callback" = `AuthCallback.door.test.tsx`, "walk" = a one-off browser walk, not committed.

People with a page still use `/account/p3/start` (Home's banner and the editor open Review with `?o=`), so it stays theirs. While the page read runs or fails, the old screen shows its own loading or "Try again".

**New words:** "Add your events" (five buttons), "Add your events in minutes." (the /for-organisers card line, already on /organisers; the old line said to use WhatsApp), "Or message us on WhatsApp".

**Review:** one round. It found that an organiser sign-up from a plain page such as `/parties` could miss the door. Fixed, with tests that failed first.

## Verified on real data
- Shapes surveyed: production accounts, read-only counts. Organiser sign-ups with no page: 11 (7 carry only the older `user_type`, 4 also the newer role choice). Organisers with one page: 23; with two or more: 3. All of these have a dancer name and city. The 7 older-style accounts are the shape that exposed a landing on the site home; fixed and tested.
- Checks run: a table test of every entrance with the switch off and on, including page read slow, failed, signed out, one page, open request and unfinished dancer; the CI steps in the table below; a browser walk at 390x844 and 320x568 (20 of 20 passed) with prod-shaped fakes.
- NOT verified: open requests and missing dancer photos were not counted in production. No real sign-in or real email was used: the server was faked in the walk. No phone in hand.

## Phone QA
- Sizes checked: 390x844 and 320x568, nothing spills sideways.
- Walked: footer, /organisers, /for-organisers, /raffles and the dancer home, each tapped through to the door; Back returns without bouncing. `/account/p3/start` signed out, with no page and with a page; `/account/o` with no page; the door with a page.
- Not verified: a real iPhone or Android phone; the desktop buttons were tested in code, not looked at.

## CI steps run locally
| Job | Result |
|---|---|
| typecheck | pass, 0 errors |
| unit-tests: `src/modules` | 28,086 passed (run before the last `AuthCallback.tsx` fix, which its own tests cover) |
| unit-tests: the rest | 14,215 passed, 20 failed in 7 files. Alone, 19 of those tests fail, and the same 19 fail on main. The other one, in `teacherSwitchLink.test.tsx`, failed only in the full run and passed alone |
| architecture-guard: integrity, legacy tables, legacy RPCs, mojibake | pass |
| architecture-guard: `lint:architecture`, `check:images` strict | red here, and the same on main |
| knip, dancer-area isolation | pass |
| perf-budget: build | pass |
| perf-budget: bundle budget, first-load requests, chunk cycles, lazy route CSS | red here, and the same on main (no index.html in this sandbox build; one chunk cycle with the same file hashes) |
| e2e-smoke: sign-in, dancer home and onboarding specs | 21 passed |
| e2e-smoke: five organiser area (P3) specs | 55 passed, 8 failed. The same 8 fail on main |
| e2e: `walk-organiser-doors`, switch on | 34 passed, 3 skipped (they need other flags) |
| Not run | the other e2e specs, Lighthouse, document weight, SEO, types drift, workflow lint, CI's own runs |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCLGxg5myui3JfbXKv
