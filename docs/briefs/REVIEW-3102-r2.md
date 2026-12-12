# Delta review r2: website#3102

Size: 1 files, 40 lines. Change no code. Never run `gh api`.
PR branch `claude/ev-shell-oneoff-rows`, head 201619a5795b5268c9e1b1e12358390e599fd238.
r1 (branch `claude/review-3102-r1`, `docs/review/3102-r1.md`) passed the commit before it with nits.
The only new commit removes the word `export` from `FactRow` in `OneOffBody.tsx` (the knip check failed on it).
Check that `git diff HEAD~1 HEAD` is exactly that, nothing imports `FactRow`, and tsc is clean. Do not re-review r1.

Write `docs/review/3102-r2.md` on branch `claude/review-3102-r2`. First line exactly:
`# Review website#3102 r2 head 201619a5795b5268c9e1b1e12358390e599fd238`
Write no other "head <sha>" anywhere in the file. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`,
`## Hard-tier: PASS` or `FAIL`.

Commit, push, `[worker-done <ticket>]` in the last commit subject.
