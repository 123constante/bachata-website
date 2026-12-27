# Handover: teacher switch sweep (teacherSwitchSweepP472)

PR #3805, MERGED to main as 1aeb314 (2026-12-27 17:36 UTC), during the worker's local gates. Code commit: 4bc5960. Ticket dt_12e3449f6dea.

## Left for the orchestrator / lead
1. PR #3805 merged before its description was written (`gh pr edit` is refused here and the task
   forbids `gh api`). The block below is that description, for the record.
2. CI results on the PR were not read by the worker.
3. After merge, remove the Vercel env variables `VITE_ENABLE_TEACHER_PROFILE_CHECK`,
   `VITE_ENABLE_TEACHER_ROLE_SIGNUP`, `VITE_ENABLE_TEACHER_CLAIM_SIGNUP`.

## PR description

## Summary
Deletes the three teacher switches released 2026-12-15 and every OFF branch (SWEEP P472).
The ON behaviour is unchanged. No DB change.

tsc run on 4bc5960: 0 errors in branch files.

22 code files, above the brief's 15: the extra ones are tests that only mocked a deleted flag file.
The brief marker `teacherSwitchSweepP472` is in `src/lib/__tests__/auth-claim-roles.test.ts`.

Vercel env variables to remove after merge: `VITE_ENABLE_TEACHER_PROFILE_CHECK`,
`VITE_ENABLE_TEACHER_ROLE_SIGNUP`, `VITE_ENABLE_TEACHER_CLAIM_SIGNUP`.

Tests changed because they asserted the OFF state: the switch-off cases are removed; `AuthClaimSignup`
(claim anyone off) now expects Dancer and Teacher on a claim link; `areaRoutes` stubs the check wrapper
and asserts only the teacher routes sit inside it.

`plans/FEATURE-claim-anyone.md` still names the old flag file (historical plan, left alone).

## Verified on real data
- Shapes surveyed: none; no data read or write changes, only dead switch branches are removed
- Checks run: unit tests, lint, knip, dancer-area isolation, mojibake, integrity, tsc, build, perf checks, both e2e suites; every failure seen also occurs on untouched main (7b9f476); one low-effort code review, no findings
- NOT verified: that Vercel production has all three variables set to true (taken from the brief); real production data; CI results on this PR; a real phone

## Phone QA
- Sizes checked: 390x844 and 320x640
- Walked: teacher claim link signed out (Create account and Sign in, no sideways spill); sign-up role step from a claim link (Dancer and Teacher ticked) and plain sign-up (Dancer only), mocked data; teacher area through tests/e2e/restyle-a-walk.spec.ts
- Not verified: signed-in teacher profile check form in a browser (unit tests only); real phone

## Failures also on main (left)
- Unit: 17 tests in 5 files (4 database contract files, integrityCouldNotRun).
- Lint: 8 of 40 links (onboarding-write-doors, no-social-word, architecture, rpc-typing, years-dancing x2, wallclock-brand, journey-grid).
- e2e: 7 in test:e2e, 10 in test:e2e:p3, 4 in restyle-a-walk (details pages).
- check:images (strict), bundle-budget, first-load-requests, lazy-route-css: same exit codes as main (local build).
