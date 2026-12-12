# Brief: event page r5 D, My events states

Size: 4 files, 150 lines. Files: `r4/R4EventsMatch.tsx`, `r4/MatchStates.tsx`, `r4/r4EventsMatch.css`.

Fix gap causes 8, 14, 15 and 16 (screen code: the "Last night ... Keep it going" note; wire "Keep it going" to the
existing command that clears or moves the end date, never a new one; if none exists, draw nothing and say so).
The series end date for the fixture is added by another worker: test with your own data.

## Read first
- `git fetch origin brief/ev-shell-w5b`, then `git show FETCH_HEAD:docs/briefs/ev-r5/GAPS.md` (the gap list) and
  `git show FETCH_HEAD:docs/briefs/ev-r5/spec/ev-<case>.json` (exact CSS, sizes and text of each frozen mockup case).
  Build from the spec, never from a description. The mockup wins over the current code.
- Page: `/account/p3/fixture/event?case=ev-<case>` at 390x844. If Chromium is available, run the app locally with the
  flags on and measure with getBoundingClientRect against the spec; say in the PR what you measured and what you did not.
- The two links "This night's price" and "No door this night" are wanted by the owner: keep them.
- Folder: `src/modules/organiser/p3/`. Flag `organiserMatchEventPage` (off). With the flag off, DOM, words and saves are unchanged.
- Touch only the files named above plus one test file. Other workers edit the other files of the gap list right now.
- Keep `npx vitest run src/modules/organiser/p3`, `npx tsc --noEmit -p .` and `node scripts/check-knip.mjs` green.
- PR body sections "## Verified on real data" and "## Phone QA", filled in.
