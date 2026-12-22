# BRIEF: independent review r1 of PR 3525 at head d155c5b (Add next month: organiser sheet on All dates)
Brief-version: 2
Branch: claude/review-3525-r1
Lane: careful, Opus. Repo 123constante/bachata-website. One PR. Review lane, read-only on code. Context cap 30%.
Size: 1 files, 60 lines
Design: none (review only; the screen was built from the frozen mockup https://claude.ai/artifact/6EDqLzGyc7zAXajEBde4d3)

## Goal
Review PR 123constante/bachata-website#3525 at head d155c5b (full: d155c5b10fee0f1c4fc8a25a340bffa2b61f7d11; git rev-parse origin/claude/add-next-month-sheet). It adds an "Add next month" sheet on All dates for a course (SAVES to prod through owner_add_next_block_v1, live in prod since 2026-12-22). Brief it was built from: docs/briefs/BRIEF-add-next-month-sheet.md on branch brief/add-next-month-sheet. Deep review: saves.

## What main lacks
- Review file for PR 3525 -- grep: review3525r1marker

## Files
- docs/review/3525-r1.md (new)

## What to build
1. git diff origin/main...origin/claude/add-next-month-sheet. Read the brief for what was asked.
2. Check against the REAL server function (read it: git show origin/main:supabase/migrations in the ADMIN repo is not here; use `node ~/.claude/bin/prod-sql.mjs --read --sql "select pg_get_functiondef('public.owner_add_next_block_v1(jsonb,date,integer,jsonb)'::regprocedure)"` or the handover docs/handover in the PR): (a) the call shape (envelope keys target_id, idempotency_key, expected_version, actor_id, reason; p_first_date, p_count, p_skip) is exactly what the function reads; (b) every refusal string the function can raise reaches a sensible message and no raw server text is shown; (c) ONE idempotency key per form, new key on any change of date/count/skips, double tap sends once; (d) typed input kept on every error, on Close then reopen, and across a sign-in round trip; (e) after an error the course is re-read before a conflict message; (f) paused/ended/archived show the line and no button; non-course unchanged; (g) the first-date default and the preview (year boundary, DST week, cancelled class); (h) status.ts:70 wording; (i) the Repeat-disabled-for-custom-rule test really proves LATER_REPEAT_SAVE cannot be sent; (j) texts match the brief exactly, HTML entities in JSX, px tap targets (>=44px), no rem sizes.
3. Mutate (rolled back, never push): remove the key reuse (new key per tap) and show which test goes red; remove the skip clear on date change and show the test.
4. Run only: npx vitest run src/modules/organiser/p3 ; npx tsc --noEmit -p . (errors in touched files only); node scripts/check-knip.mjs.

## Do NOT touch
Any file except the review file. Never merge, approve or apply. Never write to prod.

## Done when
Write the review file named under Files. First lines of the header MUST name "PR #3525" and "head d155c5b". Then exactly one "## Verdict: PASS | PASS WITH NITS | BLOCK" and "## Hard-tier: PASS|FAIL", findings with file:line (a BLOCK needs proof from current code or a run command), then Verified / Not verified. One-line headings only. Commit subject ends "[worker-done <ticket>]".
