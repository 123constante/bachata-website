# BRIEF: quick review of website PR #2934

Brief-version: 2
Size: 1 files, 30 lines
Repo: bachata-website. Review only: change no code, do not merge or approve. Stop after the push and report.

## What main lacks
- extends: main is red on the S8 punctuation rule; this PR fixes the test file. -- #2934

## What to check
Head da56bcdcf87ecfe27a96cf9022d01197a6c22238, branch claude/fix-main-red-dancer-quotes.
1. `git diff origin/main <head>` changes only
   src/modules/dancer-app/screens/nights/__tests__/partyWeekPicker.test.tsx, 4 lines.
2. Each change swaps one curly apostrophe for its escape inside a string or regex literal, so
   the asserted text is the same at run time. No assertion is weakened or removed.
3. `npx vitest run tests/client/dancerAppReviewFixes.test.ts src/modules/dancer-app/screens/nights/__tests__/partyWeekPicker.test.tsx` passes.

## Files
- docs/review/2934-r1.md (the review doc, on your own branch)

## Review doc shape
- Line 1: `# Review PR #2934 r1, head da56bcdcf87ecfe27a96cf9022d01197a6c22238`
- A line `head da56bcdcf87ecfe27a96cf9022d01197a6c22238`
- Heading `## Verdict: PASS`, `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`
- Heading `## Hard-tier: PASS` or `## Hard-tier: FAIL`
- Then what you ran, in a few lines.
