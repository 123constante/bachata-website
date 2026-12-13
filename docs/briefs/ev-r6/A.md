# Brief: event page r6 A, fixture roles and night spacing

Size: 3 files, 80 lines (2 source plus one test). Files (under `src/modules/organiser/p3/`): `r4/__fixtures__/eventFixture.tsx`, `v2/nightBody.css`.

Fix gap causes A and B from `docs/briefs/ev-r6/GAPS.md`, exactly as written there. Also in `eventFixture.tsx`:
add `p3RemovedDay: 'Friday'` to the router state of the `ev-removed` case (another worker reads that key).
Widen the `stateOf` return type if needed. In the same file, remove or use the `lastnight` `until_date` seed only if
it is never read; the other worker reads the end date from the series workspace, so keep the workspace seed.

## Read first
- `git fetch origin brief/ev-shell-w5b`, then `git show FETCH_HEAD:docs/briefs/ev-r6/GAPS.md` and
  `git show FETCH_HEAD:docs/briefs/ev-r5/spec/ev-<case>.json` (exact CSS, sizes and text of each frozen mockup case).
  Build from the spec, never from a description. The mockup wins over the current code.
- Flag `organiserMatchEventPage` (off). With the flag off, DOM, words and saves are unchanged.
- Touch only the files named above plus one test file.
- Keep `npx vitest run src/modules/organiser/p3`, `npx tsc --noEmit -p .` and `node scripts/check-knip.mjs` green.
- PR body sections "## Verified on real data" and "## Phone QA", filled in.
