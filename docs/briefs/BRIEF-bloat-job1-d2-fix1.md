# BRIEF bloat job 1, slice D, PR D2 FIX 1: put back live test coverage the first D2 pass dropped

Size: 6 files, 450 lines (test files only; restore from origin/main, delete only the dead-screen lines).
Branch: `claude/bloat-job1-d2-delete` (EXISTING, PR website#3015 already open, head 27788169a). Push new commits on top of it. Do NOT open a new PR, do NOT rebase or force-push, do NOT touch production files.
No visible change, no flow change, no money, no database.

Never run `gh api` in this repo. Read this brief with:
`git fetch origin brief/bloat-job1-d2-delete && git show FETCH_HEAD:docs/briefs/BRIEF-bloat-job1-d2-fix1.md`.

## Why
Independent review of #3015 found that D2 deleted whole test blocks that tested LIVE code, because one line or one case in them used a deleted screen. Rule: keep every live assertion; remove only the single case/line that renders or imports a deleted screen. For each file below, take the version at `origin/main` (`git show origin/main:<path>`) as the base and drop only what touches a deleted file.

## Fix list (restore, minus the dead part)
1. `src/modules/organiser/golive/__tests__/goLiveNewRules.matrix.test.tsx` (check exact path with `git ls-tree -r origin/main --name-only | grep goLiveNewRules`; the review named line 30) and `goLiveWalk.matrix.test.tsx` (line 83): restore the `newRules` matrices and the "Go live list x shape" cases. Drop ONLY the `goLiveGaps` surface/case (dead). Goal: `profileCounts`, `showsProfileRow`, `goLiveLeft` (goLiveKeys.ts) and `leftCount` (lifecycleModel.ts) are asserted again, plus "every goLiveList row has words and a link" and the homeJobs go_live sub-line count check. If a whole-file deletion removed one of these, restore that file with only the dead cases cut.
2. `goLiveSaveBack.matrix.test.tsx`: restore the pure `readDoneState` cases ("Done itself is never the way back"; "a crafted router state with an unsafe back is dropped": `//evil`, `javascript:`). Open-redirect guard in `flows/doneState.ts`, live via lazy `Done` at `P3Routes.tsx`. They render nothing.
3. `src/modules/organiser/__tests__/areasConsistency.test.tsx` (describe around line 98): restore the whole block; delete only the one `profileTodoSub` assertion. Keeps: YourAreasPage and SwitcherAreas status parity, `toFinishWords === requiredLeftText`, `isAreaShown`, "every area link is a registered route" (`areaAction`, `AREA_HREF`), `UNFINISHED_WORDS`.
4. `requiredLeft.oneFormatter.test.tsx` (describe around line 37): restore everything except the single Home / `ProfileButton` case that renders a deleted screen. Keeps `requiredLeftText`, `RequiredLine`, `profileLock` reason, wizard `ProgressBar`, `profileRowLabel`.
5. Whole-file deletions with live pure cases: from `team/__tests__/teamShared.matrix.test.tsx` (origin/main) move the pure cases for `parseSharedTeam`, `rowSwitch`, `SHARED_ROLE_LABEL` (team/teamShared.ts) and `parsePublicTeam` (publicTeamApi.ts) into one kept spec (e.g. `team/__tests__/teamShared.pure.test.ts`). From `p3/dash/team/teamDash.matrix.test.tsx` keep only the direct cases of `buildPersonSheet` and `removalLoses` (and `buildTeamDash` if it imports no deleted file) in a new `teamDash.pure.test.ts`. No render of a deleted screen.
6. Stale references (tiny): `scripts/lint-runtime-architecture.mjs:77` remove the allow-list entry for the deleted `goLive.webA1a.test.tsx`; `src/lib/__tests__/dancerProfilePrivateColumns.test.tsx:154` remove the `vi.mock` of deleted `@/hooks/useUnsavedChangesGuard` only if the test stays green without it; `src/modules/organiser/.../sessionSummary.ts:2` comment: drop the names `dates/index.tsx` and `DatePreview`. Leave `scripts/auto-walk-manifest.mjs:79` alone unless a check fails.

## Done when
- `npx tsc -p tsconfig.app.json --noEmit` 0 errors (same as head).
- `npx vitest run src/modules/organiser tests/autoWalkManifest.test.ts` green, and each restored/new spec FAILS if its target function is broken (spot-check one by editing the function locally, then revert).
- `node scripts/check-onboarding-write-doors.mjs`, `node scripts/check-dancer-area-isolation.mjs`, `node scripts/lint-runtime-architecture.mjs` give the same result as on origin/main (11 / OK / 19 violations; none new).
- No restored file imports a path deleted by #3015 (`git diff --name-status origin/main...HEAD | grep ^D` list).
- Push to `claude/bloat-job1-d2-delete`. In the handover (`docs/briefs/HANDOVER-bloat-job1-d2-delete.md`, update in place) list each restored file and what was cut. Note in it: 2 tests (`legacy.test.tsx` "replaces the history entry", `r4RemovedToast`) may fail locally from an AbortSignal/undici mismatch and fail the same on main: ignore.
