# Independent re-review (small): website#3116 r2

Size: 1 files, 40 lines. Review only; change no code. Never run `gh api`.
PR branch `claude/ev-r7-lastnight`, head 2a863a28115452744d88ed6e5cc6dc92dc32214c, base `main`.
Round 1 is `docs/review/3116-r1.md` on branch `claude/review-3116-r1` (BLOCK: finding 1, switch off read a warm cache).
Check only the commit after r1's head: finding 1 is fixed, the new test fails without the fix, nothing else changed.
Run `npm ci --ignore-scripts`, `npx vitest run src/modules/organiser/p3`, `npm run typecheck`, `node scripts/check-knip.mjs`.

Write `docs/review/3116-r2.md` on branch `claude/review-3116-r2`. First line exactly:
`# Review website#3116 r2 head 2a863a28115452744d88ed6e5cc6dc92dc32214c`
Write no other "head <sha>" anywhere in the file. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`,
`## Hard-tier: PASS` or `FAIL`, findings with file:line, what you ran and results.

Commit, push, `[worker-done <ticket>]` in the last commit subject.
