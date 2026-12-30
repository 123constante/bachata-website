# Handover: no rating link on a festival

State: built and pushed on `feat/festival-no-rating` (code commit dca4eee). **PR not opened**: `gh pr create` is refused in cloud sessions (GraphQL) and the task forbids `gh api`; `feat/**` gets no bot PR. Left: open the PR against `main` with the title and body below, then check CI and the preview.

Title: fix(attendance): no rating link on a festival night

---

## Summary
- My Attendance no longer offers "Rate the dancing level" on a festival night (owner decision 2026-12-30: a festival as a whole has no level). No other text or layout change.
- `get_my_going_v1` does not send `series_format` yet (a sibling database PR adds it). A missing or null value keeps the link, so this is safe to merge first.
- `useNightGoing.ts` needed no change (the field is optional).

- tsc run on dca4eee: 0 errors in branch files

## Verified on real data
- Shapes surveyed: prod, read-only counts by series format: course 25 series / 0 going rows; festival 17 / 0; one_off 676 / 2 (1 past); recurring 110 / 53 (49 past). The live get_my_going_v1 has no series_format key today.
- Checks run: matrix tests for festival, party, class, null and missing; full unit run; tsc 0 errors; browser walk at 390x844 and 320x640 with faked session and RPC (table below).
- NOT verified: the real series_format value from the database (sibling PR not applied); no festival night has a going row in prod; no walk on a deployed preview or real phone.

## Phone QA
- Sizes checked: 390x844 and 320x640
- Walked: /account/attendance with a festival, a recurring and a format-less past night (preview going flag, local dev server): festival has no link, the other two keep it, nothing spills sideways.
- Not verified: real device; the tests/e2e-phone suite was not run locally (no phone spec covers this page).

## Checks, per job (local; CI is the authority)
| Job | Result |
|---|---|
| Source integrity: integrity, legacy tables/RPCs, write doors, image widths, plan/artifact/p3-spec checks, mojibake, going-legacy, entry point | pass |
| Source integrity: lint:architecture, check:images (AUDIT_STRICT=1), p3 refusal reasons | fail or cannot run, the same on main; no file of this PR listed |
| Typecheck: rpc-typing, wallclock-brand | fail, the same on main; no file of this PR listed |
| Knip, dancer-area isolation, BOM, hook lint, eslint on changed files | pass |
| Unit tests | 48221 passed, 18 failed. One was a temporary walk spec, since removed (rerun passes). The rest are live-database contract tests and integrityCouldNotRun (typescript resolves in this sandbox's temp repo) |
| E2E smoke (test:e2e) | 149 passed, 53 skipped, 6 failed: account-settings delete_failed, ambassador-queue x2, dancer-app photo in-viewport x3. None is on this page; not rerun on main |
| E2E P3 step, Phone QA suite | not run locally |
| Perf budget | build passes; chunk-cycles passes; bundle-budget, first-load-requests, lazy-route-css fail or cannot measure locally (not compared with main); doc-weight needs a deploy |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBsTR1MD4T9yAWKa6G
