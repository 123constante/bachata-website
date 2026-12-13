# Independent review: website#3113 (ev-shell r6 A, fixture roles and night spacing, flag organiserMatchEventPage)

Size: 1 files, 80 lines. Review only; change no code. Never run `gh api`.
PR branch `claude/ev-r6-fixture`, head 7df9b06335bb996d52e2d70f82b752a6a23e33a7, base `main`.
Spec: `docs/briefs/ev-r6/A.md` and `GAPS.md` on branch `brief/ev-shell-w5b`.

Check: `nightBody.css` is used by which screens, and does the new base spacing change any screen with the flag off;
tap targets; the fixture change is preview-only. Run `npm ci --ignore-scripts`, `npx vitest run src/modules/organiser/p3`,
`node scripts/check-knip.mjs`, eslint on changed files, `npm run typecheck` (compare errors with main).

Write `docs/review/3113-r1.md` on branch `claude/review-3113-r1`. First line exactly:
`# Review website#3113 r1 head 7df9b06335bb996d52e2d70f82b752a6a23e33a7`
Write no other "head <sha>" anywhere in the file. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`,
`## Hard-tier: PASS` or `FAIL`, findings with file:line, what you ran and results.

Commit, push, `[worker-done <ticket>]` in the last commit subject.
