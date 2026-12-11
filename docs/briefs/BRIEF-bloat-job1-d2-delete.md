# BRIEF bloat job 1, slice D, PR D2: delete the unreachable old organiser screens and their tests

Size: 120 files, 9000 lines (74 files deleted = 7,322 lines, about 45 test files edited or deleted). Over the normal worker limit on purpose: the owner approved slice D as 3 PRs by folder (tap "Build this: Pro", 2026-12-11); dispatch with `--size-ok`, precedent D1 #3012 and PR B #2989. Push in slices.
Branch: `claude/bloat-job1-d2-delete`. ONE PR. Deletions plus test/guard edits only.
No visible change for anyone, no flow change, no money, no database change: no design step. D1 (#3012) is merged: `OrganiserRoutes.tsx` is already cut to redirect + wizard `complete` route, so nothing in prod reaches the files below.

Never run `gh api` in this repo. Read this brief with:
`git fetch origin brief/bloat-job1-d2-delete && git show FETCH_HEAD:docs/briefs/BRIEF-bloat-job1-d2-delete.md`.

## Why (claimed at origin/main 2381ea0ef; re-verify with the commands below)
Prod has P3 on, so every `/account/o/*` except `/account/o/complete` redirects to `/account/p3/*`; D1 removed the old routes. The 74 files below are reachable from no production entry point (import graph from `src/main.tsx` and all lazy routes, measured 2026-12-11). KEEP `src/modules/organiser/wizard/**` (live) and every shared piece P3 imports (TeamFlow, handover, switch, more, page, Done, SeriesOrganisers, events/eventModel, programmeSeriesModel): those are NOT in the list.

## The delete list (exactly these 74 files)
- `src/modules/organiser/home/index.tsx`
- `src/modules/organiser/events/index.tsx`
- `src/modules/organiser/events/OneEvent.tsx`
- `src/modules/organiser/dates/index.tsx`
- `src/modules/organiser/team/index.tsx`
- `src/modules/organiser/flows/change/index.ts`
- `src/modules/organiser/flows/add/index.ts`
- `src/modules/organiser/flows/cancel/index.ts`
- `src/modules/organiser/flows/new/index.ts`
- `src/modules/organiser/events/Details.tsx`
- `src/modules/organiser/events/ProgrammeSeries.tsx`
- `src/modules/organiser/flows/fix/index.ts`
- `src/modules/organiser/home/onboarding/golive/GoLiveFlow.tsx`
- `src/modules/organiser/home/onboarding/golive/goLiveModel.ts`
- `src/modules/organiser/home/onboarding/golive/RoleQuestionScreen.tsx`
- `src/modules/organiser/flows/fix/CoverFlow.tsx`
- `src/modules/organiser/events/ProfileLock.tsx`
- `src/modules/organiser/flows/fix/coverModel.ts`
- `src/modules/organiser/shared/components/LevelText.tsx`
- `src/modules/organiser/events/ProgrammeSheet.tsx`
- `src/modules/organiser/events/EditorRows.tsx`
- `src/modules/organiser/events/ClosedLines.tsx`
- `src/modules/organiser/events/MusicEdit.tsx`
- `src/modules/organiser/events/PaymentEdit.tsx`
- `src/modules/organiser/events/musicModel.ts`
- `src/modules/organiser/events/eventType.ts`
- `src/modules/organiser/flows/new/NewFlow.tsx`
- `src/modules/organiser/profile/useOrganiserChoice.ts`
- `src/modules/organiser/flows/new/model.ts`
- `src/modules/organiser/flows/new/useNewSend.ts`
- `src/modules/organiser/flows/new/whichPageModel.ts`
- `src/modules/organiser/flows/new/WhichPage.tsx`
- `src/modules/organiser/flows/cancel/CancelFlow.tsx`
- `src/modules/organiser/flows/cancel/WhichEvent.tsx`
- `src/modules/organiser/flows/cancel/WhichDate.tsx`
- `src/modules/organiser/flows/cancel/Confirm.tsx`
- `src/modules/organiser/flows/add/addModel.ts`
- `src/modules/organiser/flows/add/parts.tsx`
- `src/modules/organiser/flows/cancel/cancelModel.ts`
- `src/modules/organiser/flows/NoEventsYet.tsx`
- `src/modules/organiser/flows/add/AddFlow.tsx`
- `src/modules/organiser/flows/add/WhichEvent.tsx`
- `src/modules/organiser/flows/add/WhichDay.tsx`
- `src/modules/organiser/flows/add/Time.tsx`
- `src/modules/organiser/flows/change/ChangeFlow.tsx`
- `src/modules/organiser/flows/change/WhichEvent.tsx`
- `src/modules/organiser/flows/change/WhichDate.tsx`
- `src/modules/organiser/flows/change/WhatChanges.tsx`
- `src/modules/organiser/flows/change/Time.tsx`
- `src/modules/organiser/flows/change/Venue.tsx`
- `src/modules/organiser/flows/change/Detail.tsx`
- `src/modules/organiser/flows/change/TakeOff.tsx`
- `src/modules/organiser/flows/change/Copy.tsx`
- `src/modules/organiser/flows/change/Pick.tsx`
- `src/modules/organiser/flows/change/bulkApi.ts`
- `src/modules/organiser/flows/change/useChange.ts`
- `src/modules/organiser/flows/change/parts.tsx`
- `src/modules/organiser/flows/change/DateStep.tsx`
- `src/modules/organiser/team/ShareJoinLink.tsx`
- `src/modules/organiser/profile/OrganiserSwitcher.tsx`
- `src/modules/organiser/team/PublicToggle.tsx`
- `src/modules/organiser/p3/dash/team/TeamDashRoute.tsx`
- `src/modules/organiser/p3/dash/team/TeamDashView.tsx`
- `src/hooks/useUnsavedChangesGuard.ts`
- `src/modules/organiser/shared/cancelLabel.ts`
- `src/modules/organiser/dates/DateSheet.tsx`
- `src/modules/organiser/dates/DatePreview.tsx`
- `src/modules/organiser/dates/useDateEditor.ts`
- `src/modules/organiser/events/DatesTakenOff.tsx`
- `src/modules/organiser/events/EventList.tsx`
- `src/modules/organiser/events/LifecycleActions.tsx`
- `src/modules/organiser/events/takenOff.ts`
- `src/modules/organiser/home/useHomeData.ts`
- `src/modules/organiser/home/ProfileButton.tsx`

Also delete, if after the above nothing imports them (`git grep` each): `src/modules/organiser/shell/LegacyRedirect.tsx`; and remove `ModuleLegacyRedirect` / `moduleLegacyPath` from `src/modules/organiser/shell/legacyPaths.ts` (keep the file if anything else in it is used). Their tests: edit, do not delete whole files.

## Method (in this order)
1. Baseline on `origin/main` BEFORE any edit, save the numbers: `npm run typecheck` (error count), `npm run test:unit` (failed count), `npm run lint` (FAIL lines), `npm run build` (JS and CSS sizes).
2. `git rm` the list. Run `npx tsc -p tsconfig.app.json --noEmit`. A production file (not a test) that now fails to import a deleted file = the graph was wrong: STOP, restore that file, name it in the first line of the PR body, continue with the rest.
3. Fix every test and guard that names a deleted file. Rule: EDIT a test file that mixes live and dead cases (keep every live case); delete a whole test file only if EVERY case in it is about deleted screens, and name each such file in the PR body with one line why. Known mixed files (edit, do not delete): `src/modules/organiser/shared/__tests__/goLiveCheck.roles.test.ts`, `src/modules/admin-organisers/__tests__/adminCheck.d89.test.tsx`, `src/modules/organiser/p3/you/__tests__/you.matrix.test.tsx`, `src/modules/organiser/p3/shell/__tests__/P3NewFlow.exits.test.tsx`, `src/modules/organiser/p3/onboarding/__tests__/gate.matrix.test.tsx`, `src/modules/organiser/p3/__tests__/refusal.screenMatrix.test.tsx`, `src/modules/areas/home/__tests__/areasConsistency.test.tsx` (imports `profileTodoSub` from `organiser/home/ProfileButton`: if it is live, keep the function by moving it to where it is used and update the import; ask nothing, decide and say so), `src/modules/organiser/wizard/__tests__/homeAndModel.test.tsx`, `src/lib/__tests__/dancerProfilePrivateColumns.test.tsx` (a `vi.mock` of `useUnsavedChangesGuard`: drop only that mock line).
   Find the rest with: `npx vitest run` then read failures, plus `git grep -n -F -f <(list of deleted basenames) -- src tests scripts .github`. Also `src/modules/organiser/p3/new/pageModel.ts` and `src/modules/organiser/shared/sessionSummary.ts` mention deleted paths: check whether it is a comment or an import (comment: fix the wording).
   Also `src/pages/__tests__/DancerFirstGate.matrix.test.tsx`: if it still expects the old Home (`org-page-home`) on `/account/o`, rewrite it to expect the redirect to `/account/p3`.
4. Guards, same PR: `scripts/onboarding-write-doors.json` (line ~37 names the deleted home/index.tsx), `scripts/dancer-area-isolation-allowlist.json` (lines ~66 and ~318), `tests/autoWalkManifest.test.ts`, `tests/e2e-build/public-journeys.build.spec.ts`, `tests/e2e-phone/organiser-refusal-copy.phone.spec.ts`, `tests/e2e/organiser-events.spec.ts` or any e2e comment naming a deleted file. A pinned count that changes only because code is gone: set the new count and say why in the PR body. Run every `scripts/check-*.mjs` that names organiser files locally, NO `--write`.
5. `git grep` every deleted file's basename in `src tests scripts .github package.json`: must find nothing (docs/ history is left alone, say so).
6. List, do NOT drop: RPC names or helper exports (selfServeApi etc.) that had a caller only in deleted files and now have none. Put the list in the PR body as a follow-up. Delete nothing in `selfServeApi` or any API/RPC layer.

## Hard limits
- Do NOT edit `src/modules/organiser/wizard/**` (except the one test line above if unavoidable: say so), P3 screens, `src/lib/accountRouting.ts`, `src/lib/auth-otp-routing.ts`, sign-in landing, `vite.config.ts`, `perf-budgets.json`, `package-lock.json`, dependencies. Sign-in link repoint is D3, not this PR.
- No `.skip`, no `.only`. Never run a guard with `--write` or `--update`. Any red you cannot fix without widening scope: put that part back and say so.
- Source files over 2 KB: `scripts/safe-edit.py` (the pre-write hook prints the exact command). HTML entities, not raw Unicode punctuation, in JSX.

## Checks (at head vs baseline)
typecheck error count the same or lower; unit: no new failure (deleted tests are fine, count them); lint: no new FAIL line; build passes and no chunk grows (bundle budget; report sizes before/after); `npm run test:e2e:p3` and kept `test:e2e` specs pass locally if a browser exists (else say "Not verified"). Run every step of every CI job that applies (read `.github/workflows`; `architecture-guard`, `e2e-smoke`, `integrity` apply).

## Pushes
One early checkpoint after the delete + tsc is clean, then ONE final push with the done signal. Never end your turn with a command running in the background.

## PR body
Follow `.github/pull_request_template.md`. Include: file counts (deleted, edited), the 74-file list note, which whole test files were deleted and why, guards edited, base vs head numbers, the unused-RPC follow-up list, `## Verified on real data`: "No data read or written: dead-code deletion. Prod flags P3 and SELF_SERVE both true (Vercel read 2026-12-10)."; Phone QA: "No screen changes."; honest "Not verified". Label: look-only.

## Done
`/account/o`, `/account/o/events`, `/account/o/team/add`, `/account/o/go-live` still redirect to `/account/p3/*`; `/account/o/complete` still renders the wizard; none of the 74 files exists; `git grep` of their names in src, tests, scripts, .github finds nothing; tsc, lint chain, unit, e2e gate, build, bundle budget green.
