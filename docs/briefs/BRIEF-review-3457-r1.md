# BRIEF: independent review r1 of PR 3457 at head e1d81a627 (several emails, before switch-on A)
Brief-version: 2
Branch: claude/review-3457-r1
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR. Review lane, read-only on code. Context cap 30%.
Size: 1 files, 40 lines
Design: none (no screen change)

## Goal
Deep review (sign-in) of PR 123constante/bachata-website#3457 at head e1d81a627c186b0468621afe3d2f0358ab2a95dd (branch claude/several-emails-before-on-a). Everything is behind VITE_ENABLE_SEVERAL_EMAILS (OFF).

## What main lacks
- Review file for PR 3457 -- grep: review3457r1marker

## Files
- docs/review/3457-r1.md (new)

## What to build
1. Read brief/several-emails-before-on-a:docs/briefs/BRIEF-several-emails-before-on-a.md and docs/handover/several-emails-before-on-a.md on the branch; git diff origin/main...origin/claude/several-emails-before-on-a. The handover is a claim, check it.
2. Check: (1) every brief item is fixed and the fix is complete; (2) swap and sign-out ordering in accountSwap.ts and the joined notice in AddEmail.tsx under slow network, sign-out mid swap and a second tab; (3) typed input is not lost on any error. Flag OFF must behave exactly as main.
3. Mutate (rolled back, never push): undo each fix; say which test goes red.
4. Run only: npx vitest run src/components/account src/lib ; npx tsc --noEmit -p .

## Do NOT touch
Any file except the review file. Never merge, approve or apply.

## Done when
Review file written. Header names "PR #3457" and "head e1d81a627". Exactly one "## Verdict: PASS | PASS WITH NITS | BLOCK" and "## Hard-tier: PASS|FAIL", findings with file:line, then Verified / Not verified. Final subject ends "[worker-done <ticket>]". Push only claude/review-3457-r1. Stop after the push and report.
