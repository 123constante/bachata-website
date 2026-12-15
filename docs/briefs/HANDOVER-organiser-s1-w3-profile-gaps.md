# S1-W3 handover: PR body + status (organiser-s1-w3-profile-gaps)

The PR could not be opened from the cloud worker (`gh api` is forbidden by the dispatch, `gh pr` is refused here).
Open it from https://github.com/123constante/bachata-website/pull/new/claude/organiser-s1-w3-profile-gaps
with the body below (everything under the line).

---

## Summary
With the server switch `organiser_new_rules` ON, profile gaps stop blocking Go live on every website screen; OFF (or an unreadable switch) shows exactly what main shows. Plus the two #3001 review nits: Settings rename copy and the "No page yet" flash.

PR 3 of 3 (W1 #3000, W2 #3001). Brief: `brief/organiser-s1-w3-profile-gaps` (sha 9e42648).

### Files changed (non-test)
- `src/modules/organiser/shared/goLiveCheck.ts:36-40` `GoLiveCheck.newRules?`; `:113-127` `readNewRules` + `fetchGoLiveCheck` reads `organiser_new_rules_on_v1` in parallel (boolean -> `newRules`, error/non-boolean/throw -> field absent = today); `:153-158` `withCheckSwitch` (a refusal takes the check's switch). `parseGoLiveCheck` unchanged.
- `src/modules/organiser/shared/goLiveKeys.ts:99-107` `profileCounts = applies && newRules !== true`, used by `showsProfileRow` and `goLiveReasons` (:157).
- `src/modules/organiser/home/onboarding/golive/goLiveModel.ts:14,112` `goLiveGaps` uses `profileCounts`.
- `src/modules/organiser/p3/screens/StatusSheet.tsx:3,82` refusal merged with the check's switch (brief item 3: the check is cached there, so no new query key was needed).
- `src/modules/organiser/events/LifecycleActions.tsx:8,127` and `src/modules/organiser/home/onboarding/golive/GoLiveFlow.tsx:16,153` the same merge on the older twins (review finding 1; dead in prod, fix the cause once). These 2 files are beyond the brief's 5; 66 non-test lines in total.
- `src/modules/organiser/p3/onboarding/SettingsSheet.tsx:9,36,51-52` rename words from `pageModel` (`PAGE_COPY['name-page'].reason`, `NAME_TOO_LONG`, `NAME_UNCHANGED`, `renameFailureOf` / `RENAME_FAILURE_COPY`); typed name kept.
- `src/modules/organiser/p3/onboarding/OnboardingFlow.tsx:242` `status.isSuccess && !status.isFetching && !rs`.
- The create flow's stop (`useCreateSave.ts:395`, `NewFlow.tsx:301`) and `lifecycleModel.goLiveList` follow through `showsProfileRow` with no edit.

### Review (one round, medium; stopping rule stated: ONE round, screen with saves)
Fixed: twin refusal paths dropped the switch. Not changed, by the brief: an unreadable switch is never inferred ON from `ready` (brief "do not guess"); unknown rename errors read "No signal" exactly as the Page name step does (brief: same words); `!isFetching` per brief item 5 (a focus refetch on a settled "No page yet" shows loading briefly); "letters" wording is the shared copy. Noted for later: the switch is read once per check (Home with N drafts makes N extra small reads; a shared `['organiser-new-rules']` query would dedupe); a refusal before the check has loaded uses today's rule.

## Verified on real data
- Shapes surveyed: prod (read-only SELECT): `organiser_new_rules_on_v1()` = false; 14 draft/rejected series, all not ready with event gaps, profile rule applies to all; 4 of them also have profile gaps (the "event gap + profile gaps" Status-sheet shape the tests cover), 10 have none. No ready-with-profile-gaps draft exists while OFF.
- Checks run: `npx vitest run src/modules/organiser` 525 files / 18549 tests green; new tests run against the unfixed code first (32 failed there, all pass now); `npx tsc --noEmit -p .` 0 errors in branch files; `npm run check:mojibake` clean.
- NOT verified: the switch-ON walk on prod data (switch is OFF in prod; the flag-ON walk is done later on the Dell in the owner-approved ON window); `npm run pre-ship` and the full CI job list were not run locally; PR checks not seen (no PR opened from the worker).
## Phone QA
- Sizes checked: 390x844 not walked in a browser (organiser screens sit behind sign-in; no test account in the worker). Copy-only change, no CSS.
- Walked: none in a browser; the create flow, Status sheet, Settings rename and "No page yet" were rendered in vitest/jsdom with prod-shaped answers.
- Not verified: the 390x844 browser walk; the Vercel preview URL (api.vercel.com is blocked from this worker; see the PR's Vercel check).

---
Worker status: code head 768f001; tsc run on 768f001: 0 errors in branch files. Done: brief items 1-5 + tests. Left: open the PR with this body, CI per job, the switch-ON walk on the Dell, the 390x844 browser walk.
