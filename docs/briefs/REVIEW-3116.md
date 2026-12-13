# Independent review (deep, sits beside a save): website#3116 (ev-shell r7 B, Last night note)

Size: 1 files, 90 lines. Review only; change no code. Never run `gh api`.
PR branch `claude/ev-r7-lastnight`, head c427376dc613cdef704386edd9ed49b733900da4, base `main`.
Spec: `docs/briefs/ev-r7/B.md` on branch `brief/ev-shell-w5b`; the findings it fixes are in
`docs/review/3114-r1.md` on branch `claude/review-3114-r1`.

Check: the note shows with 0 and 1 coming nights; the label uses the last rule weekday (two weekdays, fortnightly,
monthly rules; Europe/London dates; `until_date` today, past, missing); it shows for live series only (paused,
ended, archived, non-owner do not). "Keep it going" still sends one command that keeps weekday, interval and times;
double tap sends once; failure shows an error and keeps the note. Flag off = unchanged. Run the new test against
`main`'s source to confirm it fails there.
Run `npm ci --ignore-scripts`, `npx vitest run src/modules/organiser/p3`, `node scripts/check-knip.mjs`,
eslint on changed files, `npm run typecheck` (compare errors with main).

Write `docs/review/3116-r1.md` on branch `claude/review-3116-r1`. First line exactly:
`# Review website#3116 r1 head c427376dc613cdef704386edd9ed49b733900da4`
Write no other "head <sha>" anywhere in the file. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`,
`## Hard-tier: PASS` or `FAIL`, findings with file:line, what you ran and results.

Commit, push, `[worker-done <ticket>]` in the last commit subject.
