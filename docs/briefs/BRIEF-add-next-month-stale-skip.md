# BRIEF: Add next month, Skip link on a stale sheet (open problem P526)

Brief-version: 2
Size: 3 files, about 40 lines
Repo: 123constante/bachata-website. Base: origin/main. Branch claude/add-next-month-stale-skip. One PR. Push and report. Never merge or approve.
Design: none (db/docs/ci)
Plan source: plans/FEATURE-add-next-month.md; review of PR #3533, finding 1.

Never run `gh api`. Read this brief with `git fetch origin brief/add-next-month-stale-skip && git show FETCH_HEAD:docs/briefs/BRIEF-add-next-month-stale-skip.md`.

## What main lacks
- extends: in src/modules/organiser/p3/screens/AddMonthSheet.tsx the note is `fail ?? (...)`. On a stale sheet the server answers `version_conflict`, the sheet re-reads the course, and `monthProblem` then finds the taken date. The conflict line hides it: there is no "already has a date" line, no Skip link, and Add is disabled with no visible reason. -- src/modules/organiser/p3/screens/AddMonthSheet.tsx

## DO
1. Write a failing test first: the send is refused with `version_conflict: expected 1, got 2`, the re-read course holds one of the draft dates. Expect the taken-date line (MONTH_COPY.taken) and the Skip link; tapping Skip clears the note and enables Add. Also: a conflict with no taken date still shows MONTH_COPY.conflict. Run the test against the unfixed code and see it fail.
2. Fix in AddMonthSheet.tsx only: when `fail.kind === 'conflict'` and `problem.skipDate` exists, the note and its Skip link come from `problem`. Do not change monthFailure, monthProblem or isVersionConflict. No new copy. Keep the typed date, count and earlier skips.
3. Files over 2 KB go through scripts/safe-edit.py. Run only your own tests. Write docs/handover/add-next-month-stale-skip.md with Verified / Not verified. Last commit subject ends "[worker-done <ticket>]".

FAILURE LIST: a disabled Add button with no reason on screen; a Skip link for a date already skipped; typed input lost after the refusal.

## Files
- src/modules/organiser/p3/screens/AddMonthSheet.tsx
- one test file for the sheet under src/modules/organiser/p3/ (extend an existing one if there is one)
- docs/handover/add-next-month-stale-skip.md
