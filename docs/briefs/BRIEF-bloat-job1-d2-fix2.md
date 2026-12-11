# BRIEF bloat job 1, D2 FIX 2: restore two last live test cases

Size: 3 files, 90 lines (tests only).
Branch: `claude/bloat-job1-d2-delete` (EXISTING, PR website#3015, head 3873f0c1d). Push new commits on top. No new PR, no force-push, no production file changes. No visible change, no money, no database.

Never run `gh api`. Read this brief with:
`git fetch origin brief/bloat-job1-d2-delete && git show FETCH_HEAD:docs/briefs/BRIEF-bloat-job1-d2-fix2.md`.

## Why
Second independent review found one more live test lost with the deleted `teamShared.matrix.test.tsx`, plus leftovers.

## Do
1. NEW file `src/modules/organiser/team/__tests__/orgTeamSectionEmpty.test.tsx` (jsdom). Take from `git show 2381ea0ef:src/modules/organiser/team/__tests__/teamShared.matrix.test.tsx` the block `describe('public Team section when empty', ...)` (lines ~128-139: visitor sees nothing; organiser sees `org-team-own-empty` with "Your Team is empty. Add people in Team." linking `/account/o/team`). Imports only: vitest, @testing-library/react, react-router-dom MemoryRouter, `@/modules/profile/organiserTeam` (teamFromPublicRows), `@/modules/profile/OrganiserTeamSection`. First line `// @vitest-environment jsdom`. Component is live (`src/pages/OrganiserProfile.tsx:1145`).
2. NEW pure test of `readReturnTo` (used by `useEventSend.ts:22`, `GetPaid.tsx:115`): find it (`grep -rn "export.*readReturnTo" src`), and test: a same-site path is kept; external URL, `//evil`, `/\evil`, `javascript:` are dropped. Look at what origin/main's `goLiveSaveBack.matrix.test.tsx` (2381ea0ef) asserted about `?returnTo=` and port only the pure cases. Put in a small `*.test.ts` next to existing tests for that module. If `readReturnTo` already has a direct test, skip and say so in the handover.
3. In `src/modules/organiser/shared/__tests__/goLiveSaveBack.matrix.test.tsx` delete the dead setup nothing uses any more (`SendProbe`, `SAVE`, `doneButtons`, `BACK_SECTIONS`, `wsRaw`, and imports only they used) and rewrite the header comment (lines 1-9) to describe only the remaining pure `readDoneState` cases. Keep every test.

## Done when
- `npx tsc -p tsconfig.app.json --noEmit`: 0 errors in touched files.
- `npx vitest run` on the 3 touched/new spec files is green; mutation spot check: break `readReturnTo`'s external-URL check locally, the new test fails, revert.
- Update `docs/briefs/HANDOVER-bloat-job1-d2-delete.md` in place (one line per change). Last commit subject ends `[worker-done dt_XXXX]` with the ticket id from your prompt.
