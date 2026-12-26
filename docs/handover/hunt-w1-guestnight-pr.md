## Summary
- **What:** on a later date's page, the guest list card now reads, joins and live-updates *that* night's list. Before, no night was sent, so names went on the next night's list.
- **Visible change (owner approved):** the card and the confirmation name the date: "Guest list for Sat 9 Jan", "See you on Sat 9 Jan!".
- **Which night:** the one the page itself resolved (same rule as the raffle box), so a stale link never asks about another night. Until it is known, nothing is asked or sent.
- **Live updates:** only rows for the night on screen join the list, matched on the id the server returned. A permanent name re-reads the list.
- **Switching night:** the typed name stays; the "name taken" card and the reminder reset. A failed save rolls back the night it was sent for. An answer that lands after the switch is shown as a message naming the night it was for.
- **No signal:** the save now fails with a message instead of waiting silently.
- **New refusals:** `night_not_found`, `cancelled` and `past` each have their own message.

No SQL here; the two functions are already live. Handover: `docs/handover/hunt-w1-guestnight.md`.

**Tests changed:** the cache test passes the night to each helper (they now need it), and the pinned list of server reasons gains the three new ones. No assertion was removed or loosened. Run against the old source, 33 of the 41 tests written by then in the four guest list files failed.

## For the owner to decide
A **cancelled** night, and a night in the few hours **after it ends**, still show the form. The server refuses with a clear message. One guest list event is cancelled tonight (26 Dec) and looks like this. Hiding the form there is a one-line change, but it is outside the approved visible change, so it is not in this PR.

## Verified on real data
- Shapes surveyed: read-only, production, 2026-12-26. 6 live events with a guest list, 263 nights: 159 upcoming, 1 upcoming cancelled, 14 past cancelled, 89 past; 52 of them have no legacy id. The read returned the right date for all 263, and all 211 legacy ids resolved to the right night. 588 entries, 58 of them permanent names with no night. The page resolved the night asked for on all 20 upcoming nights sampled.
- Checks run: full unit suite: 43,995 passed, 17 failed, none about this change. 12 of the 17 are database contract tests that the sandbox pointed at a dead database; all 12 pass against production. The other 5 (`tests/integrityCouldNotRun.test.ts`) fail the same way on `main` in this sandbox; typecheck; knip; mojibake; integrity; dancer-area isolation; legacy tables and RPCs; image widths. tsc on `tsconfig.app.json`: 0 errors in the files touched. Local reds, all in files this PR does not touch: onboarding write doors, lint:architecture, check:images (strict), check:rpc-typing. check:p3-refusal-reasons could not run here.
- NOT verified: a real save on production (saves were faked in the browser, so no test name was added); a live row arriving over the real realtime connection (unit tests only); the Vercel preview (this sandbox cannot reach Vercel); the production build and bundle budgets, left to CI.

## Phone QA
- Sizes checked: 390x844 and 320x640, local server reading production data. Nothing spills sideways.
- Walked: one real event on three nights (tonight, a later night opened by its legacy id, a later night with no legacy id). Card date, read and save all matched the night. Failed save and "night is over": message shown, typed name kept. Then a good save and the confirmation.
- Not verified: a real phone; tapping from one night to another in the browser (page tests cover it).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDVvfpSuLD48Juohuw
