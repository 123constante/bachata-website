Branch: claude/hunt-w3-organiser
Fix-of: #3743
Size: 4 files, 200 lines
Brief-version: 2
Design: none (review fixes; screens keep their current look)

# WEBSITE: fix round 1 for PR #3743

The independent review is on branch claude/review-3743-r1: `git fetch origin claude/review-3743-r1 && git show FETCH_HEAD:docs/review/3743-r1.md`. Read it first. Fix the blocking finding (the out-of-date source test) exactly as the review says. Work on the existing PR branch; open no new PR.

If the review names a text the PR body needs, put the corrected PR body in your handover doc. Calendar files are off limits.

## What main lacks
- changed: review findings of round 1 fixed -- grep: hunt_w3_organiser_r1_fixed (put it in the handover doc)

## Files
- `src/components/account/profiles/__tests__/organiserLinkSwapD3b.test.ts`
- `docs/handover/` (this job's handover doc)

## Six situations
- Signed out: each fixed screen behaves as before unless the bug is about signing in.
- No signal: a failed read or send says so with a retry, never shown as empty or saved.
- Reload or Back: no saved or typed state is lost.
- Second save: a second tap while sending is ignored.
- Account type: unchanged.
- Off or not loaded: a part that fails to load shows the failed state with a retry.

## Done when
- The blocking finding is fixed; a test fails before the fix and passes after it where a test can measure it.
- The affected unit tests, `npm run lint`, `node scripts/check-hook-lint.mjs origin/main` and typecheck (tests included) pass.
- Push once. Never merge, approve or deploy. Never run `gh api`.
