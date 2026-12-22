# BRIEF: Add next month, error lines fix (review nits N2 and N3 of web#3525)

Brief-version: 2
Size: 3 files, about 60 lines
Repo: 123constante/bachata-website. Base: origin/main. Branch claude/add-next-month-errors. One PR. Push and report. Never merge or approve.
Design: none (db/docs/ci)
Plan source: plans/FEATURE-add-next-month.md; review docs/review/3525-r1.md on branch claude/review-3525-r1 (N2, N3).

## What main lacks
- extends: `monthFailure()` in src/modules/organiser/p3/model/addMonth.ts only recognises signed-out as `authentication_required|jwt expired` or code PGRST301. An anon call to owner_add_next_block_v1 returns Postgres 42501 "permission denied", so a signed-out organiser sees the generic line, not "Sign in again" (MONTH_COPY.signedOut). -- src/modules/organiser/p3/model/addMonth.ts
- extends: refusals first_date_past, not_a_course, command_failed, idempotency_conflict fall through to `commandErrorMessage(error)` (generic). first_date_past must show MONTH_COPY.past-style text (the sheet already blocks past dates before sending, so this is a stale-clock case); not_a_course must show a plain line ("This is not a course, so it cannot have a next month."); command_failed and idempotency_conflict keep the generic line (leave them). -- src/modules/organiser/p3/model/addMonth.ts
- extends: in the Dell walk a stale-sheet refusal (date_taken sent by the server) showed the generic "Someone else just changed" copy with no "already has a date" line and no Skip link (shot 10-A-date-taken.png in the walk). Find why: probably `isVersionConflict(error)` matches before the date_taken regex runs. Fix the ORDER so a message containing date_taken/date_removed is read as `taken` first. Do not change isVersionConflict itself (shared by other flows). -- src/modules/organiser/p3/model/addMonth.ts

## DO
1. Add a failing test for each case first (matrix test file src/modules/organiser/p3/model/__tests__/addMonth.matrix.test.ts): 42501 permission denied -> signedOut; a date_taken message that ALSO looks like a version conflict -> taken with the date; first_date_past -> its own line; not_a_course -> its own line. Run them against the unfixed code to see them fail, then fix.
2. Fix addMonth.ts as above. Use HTML entities in JSX, plain apostrophes via \u2019 as the file already does. Files over 2 KB go through scripts/safe-edit.py.
3. If the sheet needs no change, leave AddMonthSheet.tsx alone (the "taken" kind already offers Skip this date when skipDate is set; check the date reaches skipDate on this path and add a test if not).
4. Run only your own tests (never on this PC: use the Dell recipe in the dispatch notes). Update docs/handover/add-next-month-errors.md with Verified / Not verified. Last commit subject ends "[worker-done <ticket>]".

FAILURE LIST: a signed-out organiser who sees "Sign in again" but loses typed input; a taken date with no Skip link; any line that points at a control not on screen.

## Files
- src/modules/organiser/p3/model/addMonth.ts
- src/modules/organiser/p3/model/__tests__/addMonth.matrix.test.ts
- docs/handover/add-next-month-errors.md
