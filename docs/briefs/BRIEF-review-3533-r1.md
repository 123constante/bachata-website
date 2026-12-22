# BRIEF: independent review r1 of PR 3533 at head dbb2b4b (Add next month: error lines)
Brief-version: 1
Branch: claude/review-3533-r1
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR. Review lane, read-only on code. Context cap 30%.
Size: 1 files, 50 lines
Design: none (db/docs/ci)

## Goal
Review PR 123constante/bachata-website#3533 at head dbb2b4b (full: dbb2b4b22d2e2f6419b594d04a4871aeaf6ecdbc; git rev-parse origin/claude/add-next-month-errors). It changes only the failure mapping `monthFailure` in src/modules/organiser/p3/model/addMonth.ts plus tests: (1) code 42501 reads as signed out, (2) a refusal naming date_taken / date_removed is read BEFORE the version-conflict check so the Skip link stays, (3) first_date_past and not_a_course get their own plain lines. Brief it was built from: docs/briefs/BRIEF-add-next-month-errors.md on branch brief/add-next-month-errors. Quick review (no SQL, no money, no new save path).

## What main lacks
- Review file for PR 3533 -- grep: review3533r1marker

## Files
- docs/review/3533-r1.md (new)

## What to build
1. git diff origin/main...origin/claude/add-next-month-errors. Read the brief for what was asked.
2. Check: (a) the new order cannot send a real version conflict to the taken line (a pure version_conflict message with no date_taken still gives the conflict copy; test exists); (b) 42501 handling cannot mask a different permission error that should show another line, and says nothing wrong to a signed-in person (read how the sheet uses kind signedOut); (c) the two new lines name no control that is not on the page, no raw server text, HTML entities not needed (plain ASCII); (d) isVersionConflict in ../../shared/selfServeErrors untouched; (e) tests fail on the unfixed code (stash the src change, run the new cases, show red, restore; never push); (f) no other file changed beyond addMonth.ts, its matrix test and docs/handover/add-next-month-errors.md.
3. Run only: npx vitest run src/modules/organiser/p3/model ; npx tsc --noEmit -p . (errors in touched files only); node scripts/check-knip.mjs.

## Do NOT touch
Any file except the review file. Never merge, approve or apply. Never write to prod.

## Done when
Write the review file named under Files. Title line exactly "# Review 3533-r1: Add next month error lines (PR #3533, head dbb2b4b22d2e2f6419b594d04a4871aeaf6ecdbc)". Then exactly one "## Verdict: PASS | PASS WITH NITS | BLOCK" and "## Hard-tier: PASS|FAIL", findings with file:line (a BLOCK needs proof from current code or a run command), then Verified / Not verified. One-line headings only. Commit subject ends "[worker-done <ticket>]".
