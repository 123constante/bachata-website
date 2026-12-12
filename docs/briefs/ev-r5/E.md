# Brief: event page r5 E, Every tab spacing

Size: 4 files, 80 lines. Files: `v2/EveryBody.tsx`, `v2/NightBody.tsx` (only if needed), `v2/nightBody.css`.

Fix gap cause 18 (case ev-every: timeline about 8px low, Name/Music rows about 3px high, Social block pills at the
bottom of the block). Layout only; no save changes. Do not remove anything (gap cause 5 is decided: keep).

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
