# Handover: ticket link page /t/<code> (dt_5898c9a7831b)

Branch `claude/ticket-link-page`. Brief: `docs/briefs/BRIEF-ticket-link-page.md` on `brief/ticket-link-page`.

The PR title and body are below the line, ready to paste. The cloud worker could not open the PR itself if none exists: the
ticket forbids `gh api`, and `gh pr create` is refused in that sandbox.

---

Title: feat(tickets): the page a phone camera opens from a ticket link (/t/<code>)

A phone camera that opens `/t/<64 hex>` now lands on a useful page. Staff check the ticket in with one tap; door helpers get one button per open door; everyone else sees only "This is a ticket". Opening, reloading or going Back never checks anyone in. The QR drawers and emails still print the old code: that is the next PR.

## Decisions for the owner
1. **Sign-up fallback (one line, outside this brief's file list).** `isTaskReturnTo` in `src/lib/auth-otp-routing.ts` does not know `/t/`. A new organiser sign-up that times out on slow signal, with the organiser front door switched on, lands on organiser set-up instead of the ticket. The normal sign-in and sign-up routes do return to the ticket (tested).
2. **NO SIGNAL, then Try again, can say ALREADY IN for the same guest.** This happens when the first tap reached the server but its answer was lost. The card shows the time and who scanned, so staff can tell. The live door screen reuses the same words, so I left them as drawn.
3. **A ticket with no night of its own, scanned after tonight has ended.** The event read has no end time, so the page offers Check in for up to 12 hours after the start. The server then uses the next night. Prod has 4 such tickets: 3 used, 1 void. The fix needs the night's end time from the database.
4. **"Contributor" team members see COULD NOT LOAD.** The database lets them read tickets but refuses them the event read. No organiser selling tickets has a contributor today (9 owners, 5 managers).

## What changed
- `src/modules/ticket-link/`: the drawn view, bar and CSS moved in with git, plus the page that does the reads. Wiring added: door link, Undo handler, Undo failure line, hiding the site chrome.
- `src/lib/doorNight.ts`: the one "not open yet" rule, ready for the live door screen.
- `/t/<64 hex>` is accepted as a sign-in return; `/t` is a secret path, so `signup_sources` never stores a code. Web vitals and error reports already strip 64-hex codes.
- No database change.

## Verified on real data
- Shapes surveyed: read-only counts on prod, 2026-12-27. 59 tickets: 55 with a night, 4 without; 36 used, 21 valid, 2 void; recurring and one-off events, up to 76 dates, all past nights. No door seats exist. Read rules and the door functions were read from prod.
- Checks run: 52 page tests over those shapes plus course, festival, no start time, 500+ list and 100+ dates; night, return and secret-path rules; the jobs in the table below.
- NOT verified: a real ticket on prod with a real account; a helper with a real door seat (none exist); a real iPhone or Android camera.

## Phone QA
- Sizes checked: 390x844 and 320x640. No sideways spill, no site header, footer or banner, page buttons at least 44px.
- Walked: on the dev server with made-up prod-shaped answers: check in with a double tap (one call), reload, Undo, already in, not open yet, wrong night, two-door helper, no signal, not valid, could not load, buyer, bad link, signed out with the sign-in box on and off.
- Not verified: a full sign-in round trip by emailed code; the Vercel preview (this sandbox cannot reach Vercel); real phones.

## CI steps run locally
Every red below is also red on untouched `main` (7b9f476), and none names a file in this PR except where noted.

| Job | Result |
|---|---|
| typecheck | `tsc -p .` 0 errors; app config 26 errors, same as main, 0 in branch files. rpc-typing red on main |
| knip, hook lint, eslint on changed files | pass |
| architecture guard | integrity, legacy tables, legacy RPCs, image widths, artifact policy, p3 specs, mojibake, entry point, going RPCs pass. `lint:architecture` (51 = 51), images, onboarding write doors and p3 refusal reasons are red on main |
| dancer area isolation, BOM, phone-QA skip guard | pass |
| perf budget | build and chunk cycles pass. bundle budget and first-load requests cannot measure, same on main. lazy-route-css red on main with 26; this PR adds 1 (`TicketLinkPage`, lazy like the other listed pages) |
| unit tests | 45,117 pass over the four CI shards (live-database contract tests left out); 5 fail in `tests/integrityCouldNotRun.test.ts`, which fails the same way on main |
| not run | phone-QA Playwright suite, e2e, Lighthouse, SEO, OG images, SSR monitor |

The repo's pre-commit and pre-push hooks did not run in the sandbox (git skips them because they are not marked executable), so there is no review stamp. One `/code-review` round was done; its other findings are fixed.

| Button | Destination | Prototype / OLD |
|---|---|---|
| Check in (staff, helper) | result card | prototype |
| Open door screen | `/door/<event>` | prototype |
| Undo check-in | back to the ticket | prototype |
| Try again (no signal) | same check-in again | prototype |
| Try again (could not load), Check again | reads again, never checks in | prototype |
| I am door staff | sign-in box, then this ticket | prototype |
| My tickets | `/account/my-tickets` | prototype |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEDYTogC7gqpW7AYpr

