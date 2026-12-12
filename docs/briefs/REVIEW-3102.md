# Independent review: website#3102 (one-off rows and "Pause or end it", flag organiserMatchEventPage)

Size: 1 files, 80 lines. Review only; change no code. Never run `gh api`.
PR branch `claude/ev-shell-oneoff-rows`, head cad8af6c4dea96bc6c0d30e7d75a62c224f42251, base `main`.
Spec: `docs/briefs/BRIEF-ev-shell-oneoff-rows.md` on branch `brief/ev-shell-w5b`.

Quick-deep review (it saves data): flag off unchanged; every save sends the right command and version, and a failed
save keeps typed input; date change on a one-off moves the right occurrence; end / pause reachable only when it should be
and by owner or manager; weekly and Every views untouched; no duplicate save code. Run `npm ci --ignore-scripts`, the new
test and `npx vitest run src/modules/organiser/p3`, eslint on changed files, `npx tsc --noEmit -p .`.

Write `docs/review/3102-r1.md` on branch `claude/review-3102-r1`. First line exactly:
`# Review website#3102 r1 head cad8af6c4dea96bc6c0d30e7d75a62c224f42251`
Write no other "head <sha>" anywhere in the file. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`,
`## Hard-tier: PASS` or `FAIL`, findings with file:line, what you ran and results.

Commit, push, `[worker-done <ticket>]` in the last commit subject.
