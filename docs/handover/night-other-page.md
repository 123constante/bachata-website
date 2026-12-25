# Handover: night screen finds the event on any of the organiser's pages

Done: `useRowOnAnyPage` (new, shared), used by R4Night and R4Raffle; `nightOtherPage.test.tsx` (6 cases).
Code head tested: ece9839. Left: nothing in the brief. PR body is below the line.

**Already merged:** the bot opened PR #3635 from the first push and it merged to main (cff0f2e, 2026-12-25 05:03 UTC) while the local CI steps below were still running. So the body below was not on #3635 when it merged; this file reaches main by a docs-only follow-up.

---

## Summary
An organiser with two or more pages opened the night screen of an event on a page that is not selected (by link, or Back from Raffle). Date, status, numbers, money and raffle row were missing and Share was disabled with "It gets a link once it is live". The night screen now looks on every page and uses that page for the share code and raffle row. The selected page is never changed. The Raffle screen uses the same helper, with no behaviour change. While home is still loading, the share reason reads "Still loading this event".

Preview URL: not captured by this session.

## Not changed: other selected-page-only lookups of one event in p3/r4
- `R4EditNight.tsx` `c.rows.find((r) => r.id === id)`
- `R4Tickets.tsx` `c.event`. The night screen's Tickets row links to `tickets?e=<id>`, so for an event of an unselected page Tickets does not open that event. Worth a follow-up.
- `R4DoorInvite.tsx` `c.event`
- `R4Compare.tsx` `c.event`

## CI job steps (local, sandbox)
| Job | Result |
| --- | --- |
| tsc --noEmit | run on ece9839: 0 errors in branch files (0 errors at all) |
| unit tests | 43195 passed, 17 failed in 5 files the branch does not touch: 4 live contract tests (sandbox API key refused) and integrityCouldNotRun (typescript resolves in its temp repo). Not re-run on main |
| hook lint, eslint on branch files, dancer-area isolation, knip, mojibake, bom-check | pass |
| architecture-guard | integrity, legacy tables and RPCs, write doors, image widths, plan hygiene, artifact policy, P3 specs, entry point, going RPCs: pass |
| architecture-guard: lint:architecture, check:images (strict), check:p3-refusal-reasons | fail; fail on clean main too |
| typecheck: rpc-typing, wallclock-brand | fail; identical output on main |
| perf-budget | build passes. bundle-budget, first-load-requests, chunk-cycles, lazy-route-css fail; fail on main too (chunk cycle and lazy-css counts identical). Lighthouse and doc-weight not run |
| e2e-smoke, P3 step (CI flags) | 144 passed, 14 failed; the same 3 specs show 14 failures on main |
| e2e-smoke, legacy step | 136 passed, 3 failed (ambassador-queue, which also fails on main: 2 failures there), 1 flaky (dancer photo) |
| phone-qa | not completed: stopped at a 6 minute limit with 6 failures in public-page specs (map tiles are blocked here). Not compared with main |

## Verified on real data
- Shapes surveyed: read-only counts on prod. Of 27 accounts that belong to an organiser page, 25 have one page and 2 have more than one (up to 49 pages). claimed_by alone never exceeds one page per account.
- Checks run: nightOtherPage.test.tsx (one page, two pages with the event on the unselected one, home loading; both looks; 4 of 6 fail on the old code), raffleOtherPage.test.tsx green, browser walk in both looks, CI steps in the table above.
- NOT verified: no signed-in session against prod data; the walk used the mocked organiser fake. Signed-out and offline behaviour unchanged and not re-walked.

## Phone QA
- Sizes checked: 390x844 and 320x700, both looks.
- Walked: night screen of an event on the unselected page by link, reload, Raffle then Back; date shown, Share enabled, no sideways scroll.
- Not verified: a real phone; the preview deployment; in the new look, the "No live night to show here" note can still appear for a moment while home loads (R4NightV2 was not in scope).
