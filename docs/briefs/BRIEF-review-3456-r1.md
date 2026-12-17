# BRIEF: independent review r1 of PR 3456 at head dc5ba973d (several emails, before switch-on B)
Brief-version: 2
Branch: claude/review-3456-r1
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR. Review lane, read-only on code. Context cap 30%.
Size: 1 files, 40 lines
Design: none (no screen change)

## Goal
Deep review (sign-in) of PR 123constante/bachata-website#3456 at head dc5ba973d0fbe09bb0cf7d1e8be6298e43741702 (branch claude/several-emails-before-on-b). Everything is behind VITE_ENABLE_SEVERAL_EMAILS (OFF).

## What main lacks
- Review file for PR 3456 -- grep: review3456r1marker

## Files
- docs/review/3456-r1.md (new)

## What to build
1. Read brief/several-emails-before-on-b:docs/briefs/BRIEF-several-emails-before-on-b.md and docs/handover/several-emails-before-on-b.md on the branch; git diff origin/main...origin/claude/several-emails-before-on-b. The handover is a claim, check it.
2. Check: (1) joinModel.ts matching an email hint against any joined email, including loading, failed read and disabled; no stuck checking state; (2) the recheckStarted race fix in JoinPage.tsx; (3) no path where a stranger passes the hint. Flag OFF must behave exactly as main: no extra request, no changed text.
3. Mutate (rolled back, never push): undo each fix; say which test goes red.
4. Run only: npx vitest run src/modules/admin-organisers ; npx tsc --noEmit -p .

## Do NOT touch
Any file except the review file. Never merge, approve or apply.

## Done when
Review file written. Header names "PR #3456" and "head dc5ba973d". Exactly one "## Verdict: PASS | PASS WITH NITS | BLOCK" and "## Hard-tier: PASS|FAIL", findings with file:line, then Verified / Not verified. Final subject ends "[worker-done <ticket>]". Push only claude/review-3456-r1. Stop after the push and report.
