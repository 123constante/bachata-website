# Raffle true screens: PR text and hand-over

Branch `claude/raffle-true-screens`. The text below the line is the PR description.

---

## Summary

A dancer enters once and is in for every night until they win. Organiser screens no longer show a number of people or entries for a raffle night.

- **A.** Coming night: "Raffle open", the approved words, then the existing "Close the raffle" button. Tile and pill say "On". Lock and refusal wording is now about a winner.
- **B.** Past night: count 0 says "No winner this night"; above 0 says "Raffle closed" / "Nothing to do." Past lists say "Raffle closed", and only for a night that has ended.
- **C.** The greyed "Pick the winner" button and its help text are gone.
- **D.** Series switch refused with `holds_locked_win` has its own sentence. Every other refusal keeps the current text.
- **I.** "There is a raffle on DAY. You can remove the event after that date."

**How DAY is chosen (item I):** the server (`_cmd_series_remove_p5`) replies `series_has_sales raffle YYYY-MM-DD`. For each active or waitlisted entry it takes the first non-cancelled night on or after the London day the entry was made, and keeps it only if that night is still coming. It reports the earliest hit across tickets, guest list and raffle; on the same date tickets win, then guest list, then raffle. No logic changed.

### Differences from the brief

- **More files than the limit of 15.** D needs `RaffleParts.tsx` (the switch) and `raffleApi.ts` (which dropped the reason). "Anywhere" in A also covers the fixed "0 In the raffle" tile on `NewNightPage.tsx`, now "Off Raffle". 13 test files pinned old words, not 6 (26 files in all). One CSS comment changed too.
- **More than one winner.** The approved sentence says "one winner". A night can be set to 2 to 10 (5 nights on prod), so there it says "We pick 3 winners". With one winner the approved words are exact.

### For the owner to decide

1. The step row still reads Open / Entries / Closed / Winner. No night has its own entries, and a locked night marks "Entries" as current beside "We have picked a winner". No prod night has the locked state today. The brief did not cover this row, so it is unchanged.
2. The refusal `raffle_locked` now says "We have picked a winner, so this can no longer be changed", as briefed. On prod the server sends it when Bachata Calendar has locked the event's raffle, not when a winner is picked. The controls are already off then, so it shows only if the lock lands while the sheet is open.

## Verified on real data
- Shapes surveyed: read-only counts on prod of every night by state: open 836 (all count 0), off 448, past with count 0 824, past with count above 0 and no winner 235, winner picked 18 (all named), cancelled 169, draft 1298, locked 0. Nights set to more than one winner: 5. Server functions read for `holds_locked_win`, `raffle_locked` and the DAY reply.
- Checks run: matrix tests for every state, browser walk at 390x844 and 320x640, and the CI steps in the table below.
- NOT verified: a signed-in session against prod (the walk used prod-shaped mocked replies); a real `holds_locked_win` refusal from prod.

## Phone QA
- Sizes checked: 390x844 and 320x640, no sideways scroll on either.
- Walked: event night, Raffle page, Raffle pop-up, for open, locked, past 0, past 23, winner picked and off, in both the current look and the new look (24 runs); the refused series switch.
- Not verified: a real phone; the Sold / Guests / Raffle tiles and the New night page in a browser (unit tests only).

## Verified

| CI job | Step | Result |
|---|---|---|
| unit-tests | `npm run test:unit` | 42,420 pass, 17 fail. The same 17 fail on clean main in this sandbox: 12 live-database contract tests (invalid API key here) and 5 in `integrityCouldNotRun` (temp-folder setup) |
| unit-tests | `check:dancer-area-isolation` | pass |
| typecheck | `npm run typecheck` | pass, 0 errors |
| typecheck | `check:rpc-typing`, `check:wallclock-brand` | exit 1, same as main without this change |
| architecture-guard | `check-integrity`, `check:legacy-tables`, `check:legacy-program-rpcs`, `check:mojibake` | pass |
| architecture-guard | `check:images` (`AUDIT_STRICT=1`) | exit 1, same as main without this change |
| knip-guard | `check-knip.mjs` | pass, 557 of baseline 557 |
| bom-check | `bom-check.sh` | pass |
| perf-budget | build, bundle budget, first-load requests, chunk cycles, lazy route css | build passes; the four budget checks fail here with output identical to a clean main build |
| lint | `npm run lint` | 33 of 40 links pass; the same 7 fail on clean main (no-social-word, architecture, rpc-typing, years-dancing and its self-test, wallclock-brand, journey-grid) |
| walk | `walk-r4-shell.spec.ts` raffle test | pass |

One code review round was run; its two findings are the winner count (fixed) and the step row (listed above).

## Not verified

- Hosted CI on this PR.
- Lighthouse, live-QA and preview checks, which need a deploy.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBnMLJxSfgn24EBMMk
