# Brief: event page r6 B, Last night note, finished one-off, after Remove

Size: 5 files, 300 lines (4 source plus one test). Files (under `src/modules/organiser/p3/`): `r4/R4EventsMatch.tsx`,
`r4/MatchStates.tsx`, `r4/r4EventsMatch.css`, `v2/useEventStatus.tsx`.

Fix gap causes D, E and F from `docs/briefs/ev-r6/GAPS.md` (verify each cited line before editing).
- D saves. "Keep it going" sends the same repeat command the Every tab sends, once: guard a double tap, show an error
  line that says what to do on failure, keep the note until the save succeeds, then refetch. Weekly series with a
  today-or-later `until_date` only. After "End after the last night" return to My events.
- F: router state key is `p3RemovedDay` (weekday name, e.g. 'Friday'); the fixture sets it in the other worker's branch.

Also one review nit from #3111 in `r4/R4EventsMatch.tsx` (chips, about lines 130 and 247): the chip highlight is
wrong when the finished block is shown: use `aria-pressed={finShown ? g.row.id === finId : g === cur}`.

## Read first
- `git fetch origin brief/ev-shell-w5b`, then `git show FETCH_HEAD:docs/briefs/ev-r6/GAPS.md` and
  `git show FETCH_HEAD:docs/briefs/ev-r5/spec/ev-<case>.json` (exact CSS, sizes and text of each frozen mockup case).
  Build from the spec, never from a description. The mockup wins over the current code.
- Flag `organiserMatchEventPage` (off). With the flag off, DOM, words and saves are unchanged.
- Touch only the files named above plus one test file. Another worker edits `eventFixture.tsx` and `nightBody.css`.
- Keep `npx vitest run src/modules/organiser/p3`, `npx tsc --noEmit -p .` and `node scripts/check-knip.mjs` green.
- PR body sections "## Verified on real data" and "## Phone QA", filled in.
