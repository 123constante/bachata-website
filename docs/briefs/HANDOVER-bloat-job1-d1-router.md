# HANDOVER bloat job 1 D1 (router cut): PARTIAL

Branch `claude/bloat-job1-d1-router`. Brief: `docs/briefs/BRIEF-bloat-job1-d1-router.md` (on `brief/bloat-job1-d1-router`).

## Done
- `OrganiserRoutes.tsx` cut to: noindex, unconditional `r1ToP3Path` redirect before AuthGuard, `complete` -> ProfileWizard, `*` -> `/account/p3`. Prefetch component removed (wizard does not read `organiserHomeQueryKey`).
- `organiserAreaHome.ts`: removed LEGACY_UNTIL, LEGACY_UNTIL_LABEL, legacyWindowOpen, legacyAreaHref, r1LegacyPath; `r1AreaRedirect(f, loc)`. `LEGACY_QUERY` kept (r1ToP3Path drops it).
- `Account.tsx`: sticky legacy code removed. `YouScreen.tsx`: old-area row removed.
- Unit tests edited: p3Landing.matrix, p3WtLand.table, p3LandingWelcome.table, p3Redirect.mount, youLook, signinHintExits, signinHintCleanup (the old-area-key describe deleted), shell routes.test (route cases removed, shell cases kept), gate.matrix (now asks /account/o/complete), legacy.test (moduleLegacyPath mount cases now expect P3 targets). All pass.
- E2E: 9 old-area specs deleted (onboarding, home, events, date, team, profile, layout, loop, tap-targets: each opens `/account/o*` screens that now redirect). `organiser-legacy-redirects.spec.ts` rewritten for P3 targets and moved to `test:e2e:p3`. `p3-landing-redirect.spec.ts` legacy case now expects the redirect. check:p3-specs-not-skipped and check:e2e-spec-coverage pass.

## Deviation (decide)
Brief says drop the P3-off workflow step. `test:e2e` still holds ~20 NON-organiser specs (dancer, auth, ambassador), so dropping the step would drop them from CI. I kept the `legacy` matrix suite and only fixed comments in `e2e-smoke.yml`.

## Left / red (not fixed)
1. `src/modules/organiser/__tests__/parity-matrix.test.ts`: 222 failures; it asserts old screens are reached from routes in OrganiserRoutes. Wholly about removed behaviour: delete it (or D2 does).
2. `src/pages/__tests__/DancerFirstGate.matrix.test.tsx`: 36 failures; it expects the old Home (`org-page-home`) after the gate on `/account/o`. Needs rewrite to expect the P3 redirect (`/account/p3`).
3. Not run: full `npm run test:unit`, `npm run lint`, `npm run build`, bundle budget, browser e2e, base-vs-head numbers beyond tsc.
4. `LegacyRedirect.tsx` / `legacyPaths.ts` `ModuleLegacyRedirect`/`moduleLegacyPath`: still imported by tests; left for D2.
5. No PR opened (no gh). PR body needs the labels in the task prompt; Phone QA: one row removed from You.

tsc: `tsc -p .` 0 errors; `tsconfig.app.json` 25 errors on base (+types) and none new in touched files (a new one in p3LandingWelcome.table fixed).
