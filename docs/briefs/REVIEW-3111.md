# Independent review: website#3111 (ev-shell r5 D, flags organiserMatchEventPage / organiserMatchMyEvents)

Size: 1 files, 80 lines. Review only; change no code. Never run `gh api`.
PR branch `claude/ev-r5-myevents`, head 64f93eb1ddf88f2f7b2106fb494ab37e0dd581f6, base `main`.
Spec: `docs/briefs/ev-r5/D.md` on branch `brief/ev-shell-w5b`.

Look only: white page rule must not leak to flag-off or other screens; chip highlight and Finished block changes must not change behaviour; any new control must use an existing command. Flag off stays unchanged. Run `npm ci --ignore-scripts`, `npx vitest run src/modules/organiser/p3`,
`node scripts/check-knip.mjs`, eslint on changed files, `npx tsc --noEmit -p .`.

Write `docs/review/3111-r1.md` on branch `claude/review-3111-r1`. First line exactly:
`# Review website#3111 r1 head 64f93eb1ddf88f2f7b2106fb494ab37e0dd581f6`
Write no other "head <sha>" anywhere in the file. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`,
`## Hard-tier: PASS` or `FAIL`, findings with file:line, what you ran and results.

Commit, push, `[worker-done <ticket>]` in the last commit subject.
