# Independent review (quick): website#3122 (event page text spacing, CSS only)

Size: 4 files, 9 lines. Review only; change no code. Never run `gh api`.
PR branch `claude/ev-r8-pixels`, head 4f9b4afa40cd4a06a7bdb508990aec768cb537f4, base `main`.

Why: screenshot diff against the frozen mockup. The mockup uses line-height 1.35 for these texts and normal
letter-spacing on the 19px sheet titles.

Check: every changed selector, who else renders it (switches off too), and whether any of them gets a visible
regression (clipping, avatar letters off-centre, Finished card layout). Run `npm ci --ignore-scripts` and
`npx vitest run src/modules/organiser/p3`.

Write `docs/review/3122-r1.md` on branch `claude/review-3122-r1`. First line exactly:
`# Review website#3122 r1 head 4f9b4afa40cd4a06a7bdb508990aec768cb537f4`
Write no other "head <sha>" anywhere in the file. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`,
`## Hard-tier: PASS` or `FAIL`, findings with file:line, what you ran and results.

Commit, push, `[worker-done <ticket>]` in the last commit subject.
