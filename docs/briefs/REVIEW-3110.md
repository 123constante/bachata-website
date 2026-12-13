# Independent review: website#3110 (ev-shell r5 E, flags organiserMatchEventPage / organiserMatchMyEvents)

Size: 1 files, 80 lines. Review only; change no code. Never run `gh api`.
PR branch `claude/ev-r5-bodies`, head 022a5e8a6b5776c789d226a519f4c1818d2dae0b, base `main`.
Spec: `docs/briefs/ev-r5/E.md` on branch `brief/ev-shell-w5b`.

Spacing only: no change to words, saves or controls; the two quiet links stay. Flag off stays unchanged. Run `npm ci --ignore-scripts`, `npx vitest run src/modules/organiser/p3`,
`node scripts/check-knip.mjs`, eslint on changed files, `npx tsc --noEmit -p .`.

Write `docs/review/3110-r1.md` on branch `claude/review-3110-r1`. First line exactly:
`# Review website#3110 r1 head 022a5e8a6b5776c789d226a519f4c1818d2dae0b`
Write no other "head <sha>" anywhere in the file. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`,
`## Hard-tier: PASS` or `FAIL`, findings with file:line, what you ran and results.

Commit, push, `[worker-done <ticket>]` in the last commit subject.
