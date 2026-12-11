# BRIEF bloat job 1, slice D, PR D1: cut the old organiser router down, drop the `?legacy` code, trim the old-area e2e gate

Size: 25 files, 1500 lines. Over the normal worker limit on purpose: the owner approved slice D as 3 PRs by folder (tap "Build this: Pro", 2026-12-11); dispatch with `--size-ok`, precedent PR B #2989. Push in slices.
Branch: `claude/bloat-job1-d1-router`. ONE PR. Removals and trims only; nothing is deleted that D1 itself still imports.
No visible change for anyone, no flow change, no money, no database change: no design step. Owner approval: tap "Build this: Pro", 2026-12-11 (slice D = 3 PRs: D1 this one, D2 delete the old screens, D3 sign-in link repoint).

Never run `gh api` in this repo. Read this brief with:
`git fetch origin brief/bloat-job1-d1-router && git show FETCH_HEAD:docs/briefs/BRIEF-bloat-job1-d1-router.md`.
Full plan (read only if stuck): `plans/FEATURE-bloat-job1-sliceD.md` is NOT in the repo; everything you need is below.

## Why (facts, claimed at origin/main eb77c3d6d; re-read every file before you edit it)
- Prod has `VITE_ENABLE_ORGANISER_P3=true` and `VITE_ENABLE_ORGANISER_SELF_SERVE=true`. So every `/account/o/*` URL except `/account/o/complete` already redirects to the matching `/account/p3/*` screen (`r1AreaRedirect`). The old screens behind the router can no longer be reached.
- The `?legacy=1` window (`LEGACY_UNTIL = '2026-12-08'`) is closed. `?legacy=1` is already a plain redirect.
- `/account/o/complete` is the profile wizard (`src/modules/organiser/wizard/*`). It is LIVE: P3 page, ProfileLock, lifecycleModel, goLiveCheck link to it. It stays.

## The change
1. `src/modules/organiser/shell/OrganiserRoutes.tsx` (read it whole first): shrink it to
   - `useNoindexMeta(true)`;
   - the redirect: `const toP3 = r1ToP3Path(pathname, search, hash); if (toP3) return <Navigate to={toP3} replace />;` (decision S1: no flag check any more; with P3 flags off the old Home is gone, so an unconditional redirect is right). The redirect still runs BEFORE `AuthGuard`, as today;
   - `AuthGuard` > `AccountGated` > `Suspense` > ONE route `complete` -> `ProfileWizard` (lazyWithRetry, unchanged), and a `*` route `<Navigate to=P3 home replace />` (use the P3 home path constant that P3 code already exports, or the string `/account/p3`).
   - Keep `ShellFallback` and `AccountGated` as they are. Keep `PrefetchOrganiserHome` ONLY if the wizard (or a hook it uses) reads `organiserHomeQueryKey`; check `git grep -n organiserHomeQueryKey src/modules/organiser/wizard src/lib/profileCompletion*`. If nothing there reads it, remove the component and the `fetchOrganiserHome`/`organiserHomeQueryKey` imports from this file only (the exports stay).
   - Remove every other `lazyWithRetry` import, every other `<Route>`, `stickyLegacy`, `LEGACY_KEY`, `AREA`, the `flags` and `londonTodayKey` imports, `ModuleLegacyRedirect`, `ORG_PATHS`, `r1LegacyPath` imports if now unused.
2. `src/lib/organiserAreaHome.ts` (import-free, LAZY ONLY: keep it import-free): remove `LEGACY_UNTIL`, `LEGACY_UNTIL_LABEL`, `legacyWindowOpen`, `legacyAreaHref`, `r1LegacyPath`. Keep `LEGACY_QUERY` ONLY if `r1ToP3Path` still deletes the `legacy` query key (it must: old links with `?legacy=1` drop it). Change `r1AreaRedirect` to `(f, loc)`: `if (!p3AreaLive(f)) return null; return r1ToP3Path(loc.pathname, loc.search, loc.hash);` (`src/pages/Account.tsx` still calls it with the flags; sign-in landing is D3's job, do NOT change what it decides). Update the header comment so it no longer describes `?legacy=1` or the window.
3. `src/pages/Account.tsx`: remove `ORGANISER_LEGACY_KEY`, `stickyLegacyChosen`, and the `londonTodayKey`/`sticky` arguments; call the two-argument `r1AreaRedirect`. Fix the doc comment above `organiserLanding`. Nothing else changes in that file.
4. `src/modules/organiser/p3/you/YouScreen.tsx`: remove `LegacyAreaLink` (the "Use the old organiser area" row), its `<LegacyAreaLink />` use and its two imports (`LEGACY_UNTIL_LABEL`, `legacyAreaHref`). Remove `londonTodayKey` import only if now unused.
5. `src/modules/organiser/shell/LegacyRedirect.tsx` / `legacyPaths.ts`: if `ModuleLegacyRedirect` / `moduleLegacyPath` now have no importer (`git grep`), leave the files (D2 deletes dead screens) and list them in the PR body as "left for D2". Do not delete any file in D1 except e2e specs named in step 7.
6. Unit tests that name the removed code, EDIT them (never delete a whole file unless every test in it is about removed behaviour; say which in the PR body):
   `src/lib/__tests__/p3Landing.matrix.test.ts`, `p3LandingWelcome.table.test.ts`, `p3WtLand.table.test.ts`, `src/modules/organiser/shell/__tests__/p3Redirect.mount.test.tsx` (drop the `?legacy=1 keeps the old area` / window / P3-off cases; keep the redirect table, the signed-out case, and the `/account/o/complete` still renders the wizard case), `src/modules/organiser/p3/you/__tests__/youLook.test.tsx` (mock + legacy-row cases), `tests/client/signinHintExits.test.tsx`, `tests/client/signinHintCleanup.test.tsx` (cases about `?legacy=1` or the old area only). Every redirect-target assertion for a real old URL stays.
7. E2E and CI (the old-area specs run with P3 OFF, step 1 of `.github/workflows/e2e-smoke.yml`):
   - `package.json` `test:e2e` list: drop the specs that walk the OLD screens with P3 off (candidates, verify each by reading it: `organiser-onboarding`, `organiser-home`, `organiser-events`, `organiser-date`, `organiser-team`, `organiser-profile`, `organiser-layout`, `organiser-loop`, `organiser-tap-targets`). KEEP `organiser-legacy-redirects.spec.ts` (the one browser proof that `/account/o` redirects) and edit it to match step 1 (remove any `?legacy=1` case). Delete a dropped spec file only if no other file imports it and it is not in `test:e2e:p3`.
   - `.github/workflows/e2e-smoke.yml`: the first step (P3 off) is dropped; the P3 step stays as the one suite. Fix the comments that say P3 takes over and legacy specs fail. Keep matrix/sharding valid (read how `matrix.suite` and `steps.changes` are used before cutting).
   - Edit in the SAME PR whatever names the dropped specs or step: `scripts/check-p3-specs-not-skipped.mjs`, `scripts/check-e2e-spec-coverage.mjs`, `scripts/pre-ship.mjs`, `tests/autoWalkManifest.test.ts` (lines ~28-39), plus any test of those scripts. Run each check script locally with NO `--write`.
   - `tests/e2e/p3-landing-redirect.spec.ts`: remove the `?legacy=1` case(s) only.

## Do-not-start checks
1. `git grep -n -E "legacyAreaHref|r1LegacyPath|legacyWindowOpen|LEGACY_UNTIL" -- src tests scripts` must list ONLY the files named above. Any other hit = another reader: leave that symbol in, say so in the first line of the PR body.
2. The wizard files `src/modules/organiser/wizard/**` must not be edited at all.

## Hard limits
- Do NOT delete or edit any screen folder (`flows`, `events`, `dates`, `team`, `home`, `page`, `more`, `switch`, `shared`, `profile`, `p3/**` except the YouScreen row and its test). D2 owns that.
- Do NOT touch `vite.config.ts`, `perf-budgets.json`, `package-lock.json`, any dependency, `src/lib/accountRouting.ts`, `src/lib/auth-otp-routing.ts`, or the sign-in landing logic.
- No `.skip`, no `.only`. Never run a guard with `--write` or `--update`. A pinned count that changes because code is gone: set the new count and say why in the PR body. Any other red: put that part back and say so; never widen the PR.
- Source files over 2 KB: use `scripts/safe-edit.py` (the pre-write hook prints the exact command). Use HTML entities, not raw Unicode punctuation, in JSX.

## Checks: baseline first
Before the first edit, on `origin/main`, save: `npm run typecheck` (error count), `npm run test:unit` (failed count), `npm run lint` (FAIL lines), `npm run build` (JS and CSS sizes). Run every step of every CI job that applies (read `.github/workflows`; `e2e-smoke` and `architecture-guard` apply). At your head: typecheck count the SAME or lower; unit no new failure; lint no new FAIL line; build passes; no chunk grew (bundle budget); `npm run test:e2e:p3` and the kept `test:e2e` specs pass locally if a browser is available (say "Not verified" if not).

## Pushes
Push one early checkpoint once coherent, run long checks in the foreground, then ONE final push with the done signal. Never end your turn with a command running in the background.

## PR body (full text in the final commit message body; the bot opens the PR)
Follow `.github/pull_request_template.md`. Include: files cut and why; the do-not-start grep result; which e2e specs were dropped and the proof each walks only the old area; files left for D2; base vs head numbers (typecheck, unit, lint, build sizes); `## Verified on real data`: "No data read or written: router and test trims only. Prod flags P3 and SELF_SERVE both true (Vercel read 2026-12-10)."; Phone QA: "No screen changes: one row removed from You (old-area link, expired 2026-12-08)"; an honest "Not verified". Label: look-only.

## Done
`/account/o`, `/account/o/events`, `/account/o/team/add`, `/account/o/go-live` redirect to the matching `/account/p3/*` screen; `/account/o/complete` renders the profile wizard; no code mentions `LEGACY_UNTIL`, `legacyAreaHref`, `r1LegacyPath` or `stickyLegacy`; tsc, lint chain, unit, e2e gate and build are green; the P3 e2e step is the only e2e suite.
