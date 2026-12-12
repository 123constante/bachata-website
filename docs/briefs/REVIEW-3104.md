# Independent review: website#3104 (the Every tab on the new event page, flag organiserMatchEventPage)

Size: 1 files, 80 lines. Review only; change no code. Never run `gh api`.
PR branch `claude/ev-shell-every-view`, head 99eada934867f7aff1502da9ab8e44dae920d9a2, base `main`.
Spec: `docs/briefs/BRIEF-ev-shell-every-view.md` on branch `brief/ev-shell-w5b`.

It saves data: flag off unchanged (DOM and words); every save from the new timeline, chips and rows sends the same
command and version as before and keeps typed input on failure; session sheet edits the USUAL programme, not a date;
tags on people come from the right date; night page unchanged by the shared renderer; drafts, paused, ended,
cancelled and non-weekly events still reach every control they had on main (list any lost one). Run
`npm ci --ignore-scripts`, `npx vitest run src/modules/organiser/p3`, `node scripts/check-knip.mjs`, eslint on changed
files, `npx tsc --noEmit -p .`.

Write `docs/review/3104-r1.md` on branch `claude/review-3104-r1`. First line exactly:
`# Review website#3104 r1 head 99eada934867f7aff1502da9ab8e44dae920d9a2`
Write no other "head <sha>" anywhere in the file. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`,
`## Hard-tier: PASS` or `FAIL`, findings with file:line, what you ran and results.

Commit, push, `[worker-done <ticket>]` in the last commit subject.
