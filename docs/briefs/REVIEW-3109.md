# Independent review: website#3109 (ev-shell r5 C, flags organiserMatchEventPage / organiserMatchMyEvents)

Size: 1 files, 80 lines. Review only; change no code. Never run `gh api`.
PR branch `claude/ev-r5-sheets`, head 05329a8a2c0530c3956e5bd0c52988dc4008d619, base `main`.
Spec: `docs/briefs/ev-r5/C.md` on branch `brief/ev-shell-w5b`.

It saves data: check the busy guard on End sheet and Make it live again (one command only, never stuck after a failed or thrown save), errors cleared on sheet close without hiding a live one, footer buttons equal. Flag off stays unchanged. Run `npm ci --ignore-scripts`, `npx vitest run src/modules/organiser/p3`,
`node scripts/check-knip.mjs`, eslint on changed files, `npx tsc --noEmit -p .`.

Write `docs/review/3109-r1.md` on branch `claude/review-3109-r1`. First line exactly:
`# Review website#3109 r1 head 05329a8a2c0530c3956e5bd0c52988dc4008d619`
Write no other "head <sha>" anywhere in the file. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`,
`## Hard-tier: PASS` or `FAIL`, findings with file:line, what you ran and results.

Commit, push, `[worker-done <ticket>]` in the last commit subject.
