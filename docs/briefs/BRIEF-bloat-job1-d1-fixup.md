# BRIEF bloat job 1, slice D, PR D1 FIX-UP: make PR #3012 green

Branch: `claude/bloat-job1-d1-router` (ALREADY exists, head 400cefb24, PR #3012 open). Continue on it: fetch it, work on top, push to the same branch. ONE PR.
Size: 9 files, 300 lines. Dispatch with `--size-ok` (slice D precedent).
No visible change, no flow change, no money, no database: no design step. Owner approval "Build this: Pro" 2026-12-11 for slice D.
Never run `gh api` in this repo. Read the ORIGINAL brief first: `git fetch origin brief/bloat-job1-d1-router && git show FETCH_HEAD:docs/briefs/BRIEF-bloat-job1-d1-router.md`. All its hard limits still apply.

## Why
Independent review of head 400cefb24 = FAIL: the router cut is correct, but 258 unit tests and some e2e specs still expect the old area on `/account/o`. Fix exactly these, nothing else.

## Fixes (re-read every file before editing)
1. `src/pages/__tests__/DancerFirstGate.matrix.test.tsx` (36 failures): still expects the old Home (`org-page-home`) on `/account/o`. EDIT (mixed file, never delete): `/account/o` now redirects to `/account/p3`; assert that.
2. `src/modules/organiser/__tests__/parity-matrix.test.ts` (222 failures): checks old screens are reached from `OrganiserRoutes`. Every test in it is about removed behaviour: delete the file and say so in the PR body (check no other file imports it).
3. `tests/e2e/dancer-home.spec.ts` ~lines 160-200 (four tests expect `org-page-home`, `/\/account\/o$/`, old-area dancer row) and `tests/e2e/dashboard-switch-r4.spec.ts` ~lines 77-90 ("organiser area sheet" opens `/account/o` with P3 off): `/account/o` now goes to `/account/p3`, which does not exist with P3 off. Rewrite to the P3 behaviour if the test is about something that still exists (move to the P3 suite if needed), or remove the test if it only proves the old area. Fix the stale title in `tests/e2e/dancer-app/options.spec.ts:44`.
4. A mixed spec was deleted whole: `tests/e2e/organiser-onboarding.spec.ts` lines 141-157 held the public-header Sign in test (at least 44px tall, returnTo `/for-organisers?q=1`, widths 390 and 1280). Restore that one test into a KEPT spec (e.g. `tests/e2e/header-signin-fit.spec.ts`, read it first; `git show 400cefb24^:tests/e2e/organiser-onboarding.spec.ts` has the original). Update the comment at `src/components/__tests__/GlobalHeaderSignIn.test.tsx:5` to the new location.
5. `tests/e2e/organiser-legacy-redirects.spec.ts`: add ONE case: signed-out visit to `/account/o/events` ends at `/auth` with a returnTo that leads to the P3 address (copy the pattern of the old test at `git show 400cefb24^:tests/e2e/organiser-onboarding.spec.ts` ~line 134, adapt to the new expected path).
6. Keep the P3-off e2e step in `.github/workflows/e2e-smoke.yml` (it still runs about 20 dancer/auth/ambassador specs). If the original change dropped that step, put it back; fix only the stale comments.
7. `src/modules/organiser/shell/__tests__/p3Redirect.mount.test.tsx:103`: drop the dead `organiser.legacyArea` storage-key assertion.
8. List `ModuleLegacyRedirect` / `moduleLegacyPath` (`shell/LegacyRedirect.tsx`, `legacyPaths.ts`) under "left for D2" in the PR body.

## Hard limits
Same as the original brief: no `.skip`/`.only`, never `--write`/`--update` on a guard, do not touch wizard files, vite config, perf budgets, lockfile, dependencies. Source files over 2 KB: `scripts/safe-edit.py`. HTML entities in JSX.

## Checks
Run at head: `npm run typecheck` (error count not above base: base has 25 errors; none new), FULL `npm run test:unit` (must be zero new failures, no run was done before), `npm run lint` (no new FAIL), `npm run build`, `npm run check:e2e-spec-coverage` style guards touching e2e (read `.github/workflows` for e2e-smoke and architecture-guard), and the e2e specs you touched if a browser is available (else say "Not verified").

## Pushes
One early checkpoint, then ONE final push with the done signal. Never end your turn with a command running in the background.

## PR body
Bot-opened PR #3012 already exists. Put the filled PR body text (template sections `## Verified on real data` and `## Phone QA`, no TO FILL left) in the final commit message body: "No data read or written: tests and CI trims only. Phone QA: no screen changes." Include the honest Not verified, test count before/after, and the deleted-file reasons.

## Done
Unit gate fully green (zero new failures vs main), e2e specs touched are coherent with `/account/o` -> `/account/p3` redirect, header Sign in test and signed-out `/auth` returnTo case exist in kept specs, P3-off e2e step retained.
