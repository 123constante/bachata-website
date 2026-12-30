## Summary
- A winner can send their free night to a friend; the friend opens `/raffle/gift/:token`, signs in, adds a WhatsApp number if needed and picks a night.
- Screens are the approved ones from `prototype/raffle-friend`. KeepMeIn and Email are unchanged.
- **Safe before the server job lands.** Without `can_give` and the `raffle_give_*` functions, winners see today's screens. The signed-out gate cannot read a win, so it asks `raffle_give_offer_v1` once: no answer (or slower than 2.5 seconds) means today's gate.
- The friend link's token is hidden in error reports, like the other private links.

### For the owner to decide
1. **"Keep my night" on the send page only goes back**, as the brief says. If a link is already out, the friend can still accept it. "Cancel and keep my night" is the button that takes it back.
2. The drawn gate drops today's "Why sign in? Do not forward this link" note.
3. The drawn gate shows "Pick by Friday 8 January". That date is not known before sign-in, so the live card keeps "Sealed. Sign in to open it."
4. A friend who accepted and reopens the link signed out sees "Someone else got it first". Signed in, they go to their own free night.
5. A signed-out person opening a *gifted* win's link also sees "Give it to a friend" on the gate. After sign-in it is gone.

### Small additions to the drawing
- "That did not work. Try again.", "That number does not look right. Check it and try again.", and "Copy this link: ..." when the phone refuses to copy.
- A win given back once already shows no "Pick another event for me", because the server refuses it.
- When no night was picked, "Alex has your free night" has no second line, because there was no ticket.

### For the server job to match
- The brief does not name the key for the given night's date. The page reads `night.start_local`, then `given_night` (a date or ready text).

## Verified on real data
- Shapes surveyed: read-only counts on production, 2026-12-30. 202 wins with no night picked yet (133 with no account linked, 69 linked), 23 with a night picked, 30 no-shows, 2 attended, 50 cancelled, 18 released. 14 people have 2 or more wins, one has two open at once. The `raffle_give_*` functions and new keys are **not on production yet**.
- Checks run: 58 new tests (every link state on opening and on accepting, old server, gifted, given back once, started, cancelled, no-show, two wins, no signal, double tap, leaving mid-send). Full unit suite run once: 18 failures. One was real (the link token in error reports), now fixed and its tests re-run. The other 17 also fail on clean `main` in this sandbox (no database key, TypeScript path). `tsc`, knip, dancer-area isolation, mojibake, write doors, hook lint and integrity pass. Build passes.
- Red here and also red on clean `main` in this sandbox: `lint:architecture` (51 on both), `check:rpc-typing`, `check:wallclock-brand`, `check:p3-refusal-reasons`, `check:images`, `check:bundle-budget`, `check:lazy-route-css`.
- NOT verified: anything against the real server functions, because they do not exist yet. `check:first-load-requests` could not measure here. The e2e suites were not run. `pre-ship` was stopped by a time limit during its unit tests. `check:lazy-route-css` runs in the Vercel build: the raffle card styles now sit in a chunk called `GiveScreens` (it was `raffleNightCards` on `main`), so if the preview build fails on that name, add it to `LAZY_ONLY_ALLOWED`.

## Phone QA
- Sizes checked: 390x844 and 320x640, no sideways spill on any of 22 screens at both sizes.
- Walked: gate (new and today's), You won, pick, send, waiting, I can't come, Home (ticket, waiting, given away), friend page signed in and out, number page (empty and refused), all six dead ends. Local build in Chromium with made-up data.
- Not verified: a real phone, the real WhatsApp app opening, and copying in Safari.

## Tap table
| Button | Destination | prototype/OLD |
|---|---|---|
| Gate: Claim my free night | Sign in, back to the win link | prototype |
| Gate: Give it to a friend | Sign in, then the send page | prototype |
| You won: Choose my night | Pick a night | prototype |
| You won: Can't go? Give it to a friend | Send page | prototype |
| Pick: Can't use it? Give it to a friend | Send page | prototype |
| I can't come: Give it to a friend | Send page | prototype |
| I can't come: Pick another event for me | Gives the night back, pick list (as today) | prototype |
| I can't come: Keep my event | Dashboard (as today) | prototype |
| Send: Send on WhatsApp | Makes the link, WhatsApp, then dashboard | prototype |
| Send: Copy the link | Makes the link, dashboard with "Link copied" | prototype |
| Send: Keep my night | Back | prototype |
| Waiting: Send the link again | Send page, same link | prototype |
| Waiting: Cancel and keep my night | Cancels, ticket stays | prototype |
| Given away: Go to my dashboard | Dashboard | prototype |
| Friend: Get my free night | Sign in if needed, accept, then the win link | prototype |
| Friend: No thanks | Home page | prototype |
| Number: Continue | Accepts with the typed number | prototype |
| Dead ends (all six): Go to the home page | Home page | prototype |

Preview: not known yet; the Vercel bot posts it on this PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCnL8JzxVNgRTkCbkN
