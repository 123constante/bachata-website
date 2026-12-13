# Brief: extra date S3a fix1: server refusals mapped wrongly
Brief-version: 2
Branch: claude/extra-date-s3a
Lane: careful, Sonnet. Repo 123constante/bachata-website. Same PR (3163); fetch the branch first and keep its commits.
Size: 2 files, 40 lines
Design: none, no screen.

## Goal
("(new)" under Files means new against main; both already exist on the branch.)
`addDateProblem` and `addDateButton` must match what the live server really does. Review found these gaps.

## What main lacks
- addDate.ts is not on main -- grep: addDateProblem

## Files
- src/modules/organiser/shared/addDate.ts (new)
- src/modules/organiser/shared/__tests__/addDate.test.ts (new)

## What to build
1. Past day: the server sends `permission_denied: series.add_date on a past date is admin-only` (it never sends `past_date:` for an add). Both strings map to "That day has passed. Pick today or later." action 'add'. The test must use the real message.
2. `permission_denied: date_cap: this series already has N upcoming dates (cap 30)...` (not the same as date_cap_extra) -> "Not added. You already have 30 dates coming up. Your changes are kept." action 'add'.
3. `no_sessions_for_time_override: ...` -> "Not added. This date has no set times to change. Your changes are kept." action 'add'.
4. `permission_denied: series.add_date on an ended series is admin-only` -> the finished-event message already used by `addDateButton`, action 'add'.
5. `addDateButton`: in prod an ended series has NO recurrence_rule. A series that is ended, not a festival or course, with no festival_id and more than one date in `ws.dates`, is shown with the finished message. Keep the other rules as they are. Fix the test fixture so the ended case has no rule; add a one-date ended case that stays hidden.

## Do NOT touch
Any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:); tests green; every CI job step that applies has been run; last commit subject ends with the [worker-done ...] marker.
