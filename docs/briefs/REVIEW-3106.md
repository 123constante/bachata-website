# Independent review: website#3106 (carried fixes on the new event page, flag organiserMatchEventPage)

Size: 1 files, 80 lines. Review only; change no code. Never run `gh api`.
PR branch `claude/ev-shell-carry-fixes`, head f4fd5572b5f8c25d96d9fe1529ad82981bb3674d, base `main`.
Spec: `docs/briefs/BRIEF-ev-shell-carry-fixes.md` on branch `brief/ev-shell-w5b`.

It saves data. Check: flag off unchanged (DOM, words, saves), including `OneOffBody` after `setLife` moved into
`useOneOffSave`; "Make it live again" on a paused / ended / cancelled one-off sends the same command and version as
before and shows a refusal; draft, archived, rejected and live one-offs show the right controls; the untouched-Done
compare on the Every tab never drops a real edit (tags, levels, people, times, a new session, a removed session);
the busy guard cannot stick after a failed or thrown save. Run `npm ci --ignore-scripts`,
`npx vitest run src/modules/organiser/p3`, `node scripts/check-knip.mjs`, eslint on changed files,
`npx tsc --noEmit -p .`.

Write `docs/review/3106-r1.md` on branch `claude/review-3106-r1`. First line exactly:
`# Review website#3106 r1 head f4fd5572b5f8c25d96d9fe1529ad82981bb3674d`
Write no other "head <sha>" anywhere in the file. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`,
`## Hard-tier: PASS` or `FAIL`, findings with file:line, what you ran and results.

Commit, push, `[worker-done <ticket>]` in the last commit subject.
