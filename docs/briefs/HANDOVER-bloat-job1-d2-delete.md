# Handover: bloat job 1 D2 delete (dt_3febcac97e76)

Branch `claude/bloat-job1-d2-delete`. No PR opened (gh pr / gh api not usable by this worker): open it from the branch; body below.

## Done
- `git rm` of the 74 listed files. No production file failed to import any of them.
- `ModuleLegacyRedirect` and `moduleLegacyPath` removed. `LegacyRedirect.tsx` is KEPT: `LegacyAccountRedirect` is live in `AnimatedRoutes.tsx`.
- Whole test files deleted (every case was about a deleted screen): flows add/cancel/change(tsx)/new/fix tests, home/__tests__ (HomeR1, HomeTodo, OnboardingSignOut, p3Handoff.wiring), golive/__tests__ (3), team/__tests__ (Team, TeamG3, TeamFixPass, teamShared.matrix, PublicToggle.invalidate, profileRequired.oneCopy), p3/dash/team teamDash.matrix, flows/__tests__/upsertName, events/__tests__ (takenOff.matrix, goLiveSession x2, pdates.oneEvent, goLive.webA1a), dates/__tests__ (7 screen tests), organiser/__tests__ (consistency.dates.matrix, consistency.render.matrix, draftOrganiser.matrix), tests/e2e-phone/organiser-refusal-copy.phone.spec.ts (drove the deleted change flow, not in any gate).
- Mixed test files edited (describe/it blocks that render deleted screens dropped; pure/live cases kept): about 30 files, see the diff.
- Guards: onboarding-write-doors.json (bulkApi entry), dancer-area-isolation-allowlist.json (home/index x2), autoWalkManifest.test.ts (3 rows).
- `profileTodoSub`: only used by a dead areasConsistency case; that case was dropped, not moved.

## Not verified / left
- `npm run build` and bundle sizes, `test:e2e*`, browser walk: not run.
- Baselines for lint/unit not taken before edits. `npm run lint` shows unknown-write-rpc FAIL lines on files this PR does not touch, plus a "Social" word guard (likely pre-existing: confirm against main).
- Full `vitest run`: after the fixes, only network contract tests (tests/*.contract, integrityCouldNotRun: no API key) failed; the organiser failures found were fixed and re-run green.
- Unused-RPC follow-up list (not dropped): admin_bulk_occurrence_command_p5 caller (runBulkCommand) and other selfServeApi helpers whose only caller was a deleted file: not enumerated.
- The `[V]` docs/ history still names deleted files (left alone).
- tsc run on the branch: 0 errors.

## PR body (draft)
Label: look-only
## Verified on real data
- Shapes surveyed: none. No data read or written: dead-code deletion. Prod flags P3 and SELF_SERVE both true (Vercel read 2026-12-10).
- Checks run: tsc app config 0 errors; full vitest (organiser failures fixed); check:mojibake.
- NOT verified: build, bundle budget, e2e, lint baseline compare.
## Phone QA
- Sizes checked: none
- Walked: no screen changes.
- Not verified: browser walk.

## FIX 1 (restored live test coverage) [dt_2bbfec4ca728]

Restored from origin/main, cutting only what touches a deleted file:
- `shared/__tests__/goLiveNewRules.matrix.test.tsx`: both `newRules` matrices back; cut only the `goLiveGaps` surface/import/assertion.
- `shared/__tests__/goLiveWalk.matrix.test.tsx`: "Go live list x shape" block back (incl. homeJobs go_live sub-line); cut only the `goLiveGaps` case + import.
- `shared/__tests__/goLiveSaveBack.matrix.test.tsx`: pure `readDoneState` cases back (Done is never the way back; unsafe back dropped), no render.
- `areas/home/__tests__/areasConsistency.test.tsx` (the file that exists at this path): whole status-parity block back; cut the `profileTodoSub` assertion + import.
- `shared/__tests__/requiredLeft.oneFormatter.test.tsx`: required_left describe back; cut the Home `ProfileButton` case + import.
- New `team/__tests__/teamShared.pure.test.ts` (parseSharedTeam, rowSwitch, SHARED_ROLE_LABEL, parsePublicTeam) and `p3/dash/team/__tests__/teamDash.pure.test.ts` (buildTeamDash, buildPersonSheet, removalLoses); no screen rendered.
- Stale refs: removed `goLive.webA1a` allow-list entry (lint-runtime-architecture.mjs), the `useUnsavedChangesGuard` vi.mock (test green without it), and the dead names in `sessionSummary.ts` comment.

Checks: `vitest run src/modules/organiser src/modules/areas tests/autoWalkManifest.test.ts` 508 files / 17329 tests pass. Mutation spot-check: breaking `readDoneState` sanitising fails 2 restored cases (reverted). Guards: write-doors 11 violations, dancer-area OK, runtime-architecture 19 (same as main). tsc -p tsconfig.app.json: 0 errors in touched files (only pre-existing `app/routes/+types` errors).
Ignore: `legacy.test.tsx` "replaces the history entry" and `r4RemovedToast` may fail locally (AbortSignal/undici), same on main.
Not verified: CI on the pushed head; browser walk (test-only change).

## Fix 2 (dt_74b8e9ea9c6e)
- NEW `team/__tests__/orgTeamSectionEmpty.test.tsx`: restored "public Team section when empty" (visitor sees nothing; organiser sees own-empty line linking /account/o/team).
- NEW `flows/__tests__/readReturnTo.test.ts`: readReturnTo had no direct test; same-site kept, external/`//`/`/\`/`javascript:`/Done dropped.
- `goLiveSaveBack.matrix.test.tsx`: removed dead SendProbe, SAVE, doneButtons, BACK_SECTIONS, wsRaw, unused imports; header rewritten; all 3 tests kept.
- Mutation check: disabling the `//` check in sanitizeReturnTo failed 3 readReturnTo cases; reverted.
- tsc -p tsconfig.app.json: 0 errors in touched files. vitest on the 3 specs: 12 pass.
