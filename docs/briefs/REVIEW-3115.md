# Independent review (quick, CSS only): website#3115 (ev-shell r7 A, last CSS gaps)

Size: 1 files, 60 lines. Review only; change no code. Never run `gh api`.
PR branch `claude/ev-r7-css`, head 9cdc68908235e74537a88c751d537d913abf50dc, base `main`.
Spec: `docs/briefs/ev-r7/A.md` on branch `brief/ev-shell-w5b`.

Check: every item A1-A6 is done with the brief's values; no rule leaks to screens outside the organiser event page
(check each changed selector's users); flag `organiserMatchEventPage` off = unchanged; no file outside the brief.
Run `npm ci --ignore-scripts`, `npx vitest run src/modules/organiser/p3`, `node scripts/check-knip.mjs`,
`npm run typecheck` (compare errors with main).

Write `docs/review/3115-r1.md` on branch `claude/review-3115-r1`. First line exactly:
`# Review website#3115 r1 head 9cdc68908235e74537a88c751d537d913abf50dc`
Write no other "head <sha>" anywhere in the file. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`,
`## Hard-tier: PASS` or `FAIL`, findings with file:line, what you ran and results.

Commit, push, `[worker-done <ticket>]` in the last commit subject.
