## Summary
A failed read no longer looks like "you have none", and a failed refresh no longer removes a good ticket.

- **Shared helper** `src/lib/readState.ts`: idle / loading / failed / ready. "Empty" can only come from a successful reply.
- **B61, dancer Home tickets:** a failed ticket read now shows "We couldn't load your tickets just now" with Try again, above everything else, also when a going night is shown. "Buy one on the calendar" shows only when the server says there is no ticket. An order still being processed says so.
- **B67, raffle winner's door ticket:** opening the door view, pressing Done and losing signal keeps the QR. So does switching tabs and back. A successful reply with no win still removes it, and another account never sees it.
- An unknown reply shape now counts as a failed read, not "no win".

Added beyond the brief, because the ticket is now remembered:
- After "I can't come" (given back, cancelled, or no answer), Home forgets the remembered ticket and asks again.
- Straight after a win, an older remembered answer is ignored.

No save or database change. Door codes stay in memory only.

## Needs a decision: one CI check is red
`check:dancer-area-isolation` fails because `src/lib/readState.ts` and `src/lib/__tests__/readState.test.ts` are not on its allow-list. The brief asks for those two files but forbids edits under `scripts/**`, and the check says adding a seam is an orchestrator decision. To clear it, add both paths to `seams` (with a `seamNotes` reason) in `scripts/dancer-area-isolation-allowlist.json`.

## Tests
Written first and seen failing on the unfixed code: 10 in `homeRaffleWin` and 12 in `PosterHomePlain`. One of those 10, "just won", failed there only because main has no query cache. No existing test was removed or loosened. `raffleAfterWin` now renders inside a QueryClientProvider, because the cards use React Query.

## Checks run locally
| Job | Result |
|---|---|
| Unit tests (full suite, run before the last small fix) | 43,768 pass, 17 fail, the same 17 as on main (note below) |
| Unit tests: `raffleAfterWin` after the last fix | 30 pass |
| Unit tests: hook lint | pass |
| Unit tests: dancer-area isolation | **red, caused by this PR** (above) |
| Typecheck | `tsc` 0 errors; rpc-typing and wallclock-brand red, naming files this PR does not touch |
| Knip | pass |
| BOM check | pass |
| Source integrity | pass except onboarding-write-doors, p3-refusal-reasons, images and lint:architecture, which give the same result on main |
| Perf budget: build, chunk cycles | pass |
| Perf budget: bundle-budget, first-load-requests | could not measure here, on main either |
| Perf budget: lazy-route-css | red with 25 new entries on main and here; one chunk is renamed (`raffleNightCards` to `useMyRaffleWins`), same CSS |
| Workflow lint | masking and preview-prefixes pass; notification lint red, no workflow changed here |

The same 17 tests fail on main in this sandbox: 12 need the live database, 5 are in `integrityCouldNotRun`, which this PR does not touch.

tsc run on c1a55ce71: 0 errors in branch files.

## Verified on real data
- Shapes surveyed: production, read-only, counts only. Raffle wins: contacted 209 (1 waiting to pick again), cancelled 50, no-show 28, locked with a QR 18, released 18, attended 2 (1 without a QR). Tickets: valid 21, used 36, refunded 2; 13 orders with no ticket.
- Checks run: tests for every ticket-card state on the three Home variants, every readState case, and the winner card for error, thrown, unknown, empty and other-account replies; browser walk with invented records in the same reply shape; the job table above.
- NOT verified: a real signed-in account, the live raffle and ticket functions, first-load request count, the e2e and phone suites, and the preview (URL not available: the sandbox blocks api.vercel.com).

## Phone QA
- Sizes checked: 390x844 and 320x640, no sideways scroll, Try again at least 44px tall.
- Walked: failed tickets then Try again; failed tickets with a going night; winner opens the door view, loses signal, presses Done, changes tab and returns with the QR still there; reload with no signal shows the failed box and Retry recovers.
- Not verified: a real phone, and the pending, processing and paid-by-email lines in a browser (unit tests only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEitow4UVpgr6NSAvf
