# Independent review (deep, it saves): website#3114 (ev-shell r6 B, Last night note, finished one-off, after Remove)

Size: 1 files, 100 lines. Review only; change no code. Never run `gh api`.
PR branch `claude/ev-r6-myevents`, head 22b836bc6977ad98beeb7ead019b34c0fa54171f, base `main`.
Spec: `docs/briefs/ev-r6/B.md` and `GAPS.md` on branch `brief/ev-shell-w5b`.

Deep check of the save "Keep it going": it sends a repeat command with end kind "none". Verify the command keeps
weekday, interval and times; works for two weekdays, fortnightly and monthly rules (or is not offered there);
double tap sends once; failure shows an error and keeps the note; a non-owner, paused, ended or archived series;
`until_date` today, past, missing; Europe/London dates. Also: the return to My events after "End after the last
night"; the `p3RemovedDay` chip (reload, back button, last series removed, one-off removed); finished one-off block;
flag `organiserMatchEventPage` off = unchanged. `useEventStatus.tsx` behaviour change: check every caller.
Also check the shared fixture branch `claude/ev-r6-fixture` sets `p3RemovedDay` and merges cleanly with this one.
Run `npm ci --ignore-scripts`, `npx vitest run src/modules/organiser/p3`, `node scripts/check-knip.mjs`,
eslint on changed files, `npm run typecheck` (compare errors with main).

Write `docs/review/3114-r1.md` on branch `claude/review-3114-r1`. First line exactly:
`# Review website#3114 r1 head 22b836bc6977ad98beeb7ead019b34c0fa54171f`
Write no other "head <sha>" anywhere in the file. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`,
`## Hard-tier: PASS` or `FAIL`, findings with file:line, what you ran and results.

Commit, push, `[worker-done <ticket>]` in the last commit subject.
