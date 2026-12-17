Branch: claude/review-3472-r2
Size: 1 file
Brief-version: 2

# Brief: second review of website PR #3472 (P491 "Set up my profile"), READ-ONLY, findings doc only

Repo 123constante/bachata-website. PR branch `claude/p491-setup-web`, head 59c9784478ae7a4779791be0051ff19d82128380. You did not build it. DEEP tier: saves and sign-in flows. No source or test edits, no DB write. Never run `gh api`.

## What main lacks
- changes: a written second review of PR #3472 at the new head -- grep: Review 3472-r2

## Files
docs/review/3472-r2.md

## Read
`git fetch origin claude/p491-setup-web claude/review-3472-r1 main`.
1. First review: `git show origin/claude/review-3472-r1:docs/review/3472-r1.md` (verdict BLOCK, one blocker F1: a "Tap to add" photo circle that did nothing; it covered the whole diff at 01774d64f).
2. The fix since then: `git diff 01774d64fa6fe258c1b9b4a6371dfdd87e503332..59c9784478ae7a4779791be0051ff19d82128380` (6 files).

## Judge
- F1 is really fixed. Prove it: render `PosterQuestions` with `missing=['avatar_url']` and the REAL `AvatarUpload` (scratch test, delete it after). Expect one file input labelled "Add your photo" and one "Tap to add".
- The other changes in the delta (ready marker, YoureIn, tests) break nothing and add no new blocker.
- Run the tests under `src/modules/setup-profile` and `src/components/profile/__tests__/AvatarUpload.circle.test.tsx`, plus one input the builder did not use.
- Do not re-review parts r1 passed unless the delta touches them.

## Output
Every blocking finding needs proof: a current code line or a command you ran with its output. Doc starts `# Review 3472-r2: setup my profile (PR #3472, head 59c9784)`, includes the line `Reviewed head 59c9784478ae7a4779791be0051ff19d82128380.`, then `## Verdict: PASS`, `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`, then `## Hard-tier: PASS` or `## Hard-tier: FAIL`. Hard-tier PASS is allowed when this delta passes and r1 read the whole earlier diff (say so). Then every file read, findings ranked (file:line, failing input, exact fix), and "Not reviewed".

## Done =
Push `claude/review-3472-r2` once; final commit subject ends with the done marker from your prompt. Stop at 30% context with a PARTIAL marker.
