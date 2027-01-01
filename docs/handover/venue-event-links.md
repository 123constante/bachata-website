# Venue page: server HTML links to its events (P835): handover

Done: the build is complete on `claude/venue-event-links`, PR #3989 (opened by the bot).
Left: paste the body below into the PR (the session could not: `gh api` is barred by its
task and `gh pr edit` is refused), then deal with the rpc-typing line under NOT verified.

No preview URL: `vercel.json` turns deployments off for `claude/*` branches.

---PR BODY---
The `/venue-entity/:id` server HTML now carries a link for every upcoming event (P835). The screen looks the same.

The loader prefetches the events under the page's own query key, with its own 3 s limit; a failed or slow read leaves the page as it was before. Rows 4 onwards are `hidden` until "See all" and fetch no poster. Words that depend on today (countdown, course lines, "On tonight", opening-hours today) appear after mount, and ended rows are dropped after mount.

HTML for the busiest venue (18 events), local production build, main then branch: 69,464 to 101,044 bytes (gzip 14,628 to 17,602); event links 0 to 18.

Build rules: 1 n/a (no saves). 2 n/a. 3 `venue-entity.loader.test.ts` (failed and hung events read) and the existing `VenueEntity.loadStates.test.tsx`. 4 loader test (0 events) and `VenueWhatsOnList.test.tsx` (1, 3, 4, 120 rows); ended rows checked in the browser only. 5 `VenueWhatsOnList` and the query key have one user each; `personScopedStorage.ts` lists the key name only and is unaffected. 6 n/a. 7 n/a.

| CI job step | Result |
| --- | --- |
| tsc `--noEmit -p .` | 0 errors |
| unit tests | 18 failed of 49,743 in 6 files: contract and integrity files fail on main too; the city-switch `nearby` test passed on rerun |
| knip, dancer-area isolation, mojibake, integrity, bom, hook lint, unit timing | pass |
| legacy tables and program RPCs, onboarding write doors, artifact policy, p3 specs, going legacy RPCs, image widths, chunk cycles, plan hygiene self-test, images | pass |
| lint chain (7 links), images strict, bundle budget, first-load requests, lazy route CSS, doc weight, p3 refusal reasons | red the same way on main |
| rpc typing | red on main; this PR adds one stale allowlist line (see below) |
| eslint on changed files | 1 error, already on main |
| build | pass |
| e2e smoke | not run |

## Verified on real data
- Shapes surveyed: read-only counts on production: 81 venues, 31 with events in 60 days, 194 rows, 19 venues over 3 rows, most 18; 0 rows without an end or poster; 2 course rows; 1 in progress.
- Checks run: loader, list and hydration tests (5 of the new tests fail on the old code); the CI steps in the table; browser walk of the busiest venue against production data at 390 and 320 wide, main beside branch: same look, no sideways spill, Back and reload keep the list, no hydration errors, ended rows drop when the clock is moved on.
- NOT verified: `check:rpc-typing` needs `node scripts/check-rpc-typing.mjs --write` for the moved `calendar_events_dto` call, which the brief barred (`scripts/**`); e2e smoke not run; poster images were blocked in the sandbox; no Vercel preview; no independent review.

## Phone QA
- Sizes checked: 390x844 and 320x844
- Walked: venue page list, See all, tap an event, Back, reload, and the events read blocked.
- Not verified: a real phone; posters on screen.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAtWPsDQByK8k3fHk3
