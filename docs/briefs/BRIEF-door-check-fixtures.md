# Fix the nightly onboarding write-door check

Size: 2 files, 40 lines
Design: none (db/docs/ci)

Repo: 123constante/bachata-website. Branch: claude/door-check-fixtures, from origin/main.

Read this brief with `git fetch origin brief/door-check-fixtures && git show FETCH_HEAD:docs/briefs/BRIEF-door-check-fixtures.md`. Never run `gh api` (it waits on a permission prompt forever).

## Problem
`node scripts/check-onboarding-write-doors.mjs` fails on main with 12 violations (nightly db-contract-check runs 49075426971 and 49225909595).

- 11 `door-outside-wrapper`: fake RPC handlers in `src/modules/organiser/p3/r4/__fixtures__/`.
- 1 `unknown-write-rpc`: `owner_add_date_v1` in `src/modules/organiser/shared/addDate.ts`.

## Change (owner chose this on 2026-12-14)
1. `scripts/check-onboarding-write-doors.mjs`: do not scan files inside a `__fixtures__` directory. Match the whole path segment only. Follow how the script already excludes test files. Update the header comment to say so.
2. Add self-test cases in the same script: a door named in a `__fixtures__` file passes; the same call in a normal file, including one whose name merely contains "fixtures", still fails. Show the new pass case fails against the unfixed code.
3. `scripts/onboarding-write-doors.json`: add `owner_add_date_v1` to `not_event_writes`. Reason: it IS an event write. Latest body (admin `20270325130000_extra_date_set_programme_v1.sql`) calls `series_command_p5` first, in the same transaction, so the onboarding gate applies before anything else; then `organiser_set_occurrence_programme_v1` and `occurrence_command_p5` (both gated) and `ticket_night_price_set_v1` (already listed in `not_event_writes` as a price, not an event edit). If a newer migration redefines it and this is no longer true, stop and report.

No app code changes. Do not change what the check does for any other file.

## Done
- The script's self-test and its static part pass (0 violations). Run its unit tests if any exist, and every CI step that applies to the PR.
- Confirm no non-fixture, non-test source file imports from a `__fixtures__` folder in a way that ships a real save call. Report what imports them in the PR body.
- One PR, body from the repo template, including "Not verified" for the live database part.
