# Independent review: website#3112 (ev-shell r5 A, fixture data only)

Size: 2 files, 85 lines. Review only; change no code. Never run `gh api`.
PR branch `claude/ev-r5-fixture`, head 365a2fdf98a64f52b5617ac74f98eef848728ab3, base `main` (rebase nothing; three sibling PRs merged since it forked).
Spec: `docs/briefs/ev-r5/A.md` on branch `brief/ev-shell-w5b`.

Fixture seeds and their test only: no screen code, no real saves. Confirm no fixture path can reach a real Supabase write,
and the fixture stays behind its flag / preview-only route. The builder ran the full p3 suite before fixing its new test,
so run the full suite yourself: `npm ci --ignore-scripts`, `npx vitest run src/modules/organiser/p3`,
`node scripts/check-knip.mjs`, eslint on changed files, `npx tsc -p tsconfig.app.json --noEmit`.

Write `docs/review/3112-r1.md` on branch `claude/review-3112-r1`. First line exactly:
`# Review website#3112 r1 head 365a2fdf98a64f52b5617ac74f98eef848728ab3`
Write no other "head <sha>" anywhere in the file. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`,
`## Hard-tier: PASS` or `FAIL`, findings with file:line, what you ran and results.

Commit, push, `[worker-done <ticket>]` in the last commit subject. Never amend or force-push.
