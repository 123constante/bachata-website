# Handover: stay clean, sweep 2 (PARTIAL)

Branch `claude/stay-clean-sweep-2`. Ticket dt_cdb78e314e2e. No PR opened yet.

## Done
- Switch 1, `teachersDirectory`: fully removed (commit "delete the teachersDirectory switch"). Source, edge
  (`app/cityCanonical.ts` gateEnv + `citySubpageNoindex` deleted, `middleware.ts` noindex lines deleted),
  sitemap always fetches active cities, `teachersGate` wrapper deleted, `.env.example`, playwright.phone.config,
  featureFlags entry, tests updated. Deleted file: `src/modules/teachers-directory/__tests__/teachersGate.routes.test.tsx`.
  Tests for the touched files passed; tsc (tsconfig.app.json) 0 errors on that commit.
- Switch 2, `personHub`: SOURCE edits done (ON kept), tests NOT yet fixed:
  `app/routes/people.tsx`, `PersonPage.tsx` (tabbed page deleted), `AlsoRoles.tsx` (AlsoBar/AlsoRolesRow deleted),
  `roleBarModel.ts`, `wall/model.ts`, `PublicDancerPageV2.tsx` (labelColor -> LABEL_AA), `DancerProfile.tsx`, `DJProfile.tsx`;
  `alsoBar.test.tsx` trimmed.

## Left (personHub)
1. Remove `personHub` from `src/lib/featureFlags.ts` (lines ~117-119; fix the personTemplate comment that names it).
2. Fix failing tests (delete flag-OFF cases, drop `personHub` from mocks and `setHub`): `app/routes/people.loader.test.ts`,
   `app/routes/personPages.partialSnapshot.test.ts`, `app/routes/dancers.rolesSeed.test.tsx`, `src/components/dj/__tests__/{djRolePage,djRoleShapes,djTemplatePage}.test.tsx`,
   `src/pages/__tests__/DJProfileWorlds.test.tsx`, `src/modules/ambassador/link/__tests__/AmbassadorBadge.test.tsx`,
   `src/modules/dancer-app/public-page/__tests__/{embedded,oneBack}.test.tsx`, `src/modules/person-page/__tests__/{roleSwitch,embedded,alsoRolesBox}.test.tsx`,
   `src/modules/person-page/hub/__tests__/{hub,hubHeldRoles}.test.tsx`. Other tests in these dirs not yet run to the end.
3. Comments naming `personHub`: `app/cloudflarePurge.ts` (~124-131), `pageGrounds.ts`, `DjRolePage.tsx`, `djRoleModel.ts`, `DancerRoleBar.tsx`,
   `PublicDancerPageV2.tsx`, `RoleSwitchBar.tsx`, `PersonHub.tsx`, `hub/model.ts`, `roleSwitch.ts`, `wall/tokens.ts`.
   Then `git grep -E "teachersDirectory|TEACHERS_DIRECTORY|personHub|PERSON_HUB" -- . ':!docs'` must be empty (p3 has none).
4. Dead code: unused imports in touched files (`flags` in DancerProfile/DJProfile/people.tsx/wall model etc., `AlsoRoles` import in DancerProfile if unused);
   `personRoles.ts` exports (TAB_HASH, TAB_LABEL, roleFromHash, rolePagePath, ROLE_LABEL) may now be unused; run `node scripts/check-knip.mjs`.
5. `npm run typecheck`-equivalent (`npx react-router typegen && npx tsc -p tsconfig.app.json --noEmit`), `npm run test:unit`, `npm run lint`, build, `npm run check:mojibake`.
6. Open PR (body labels per the task prompt, list deleted files + simplified conditions), preview URL, walk 390x844 (teachers, a teacher, DJ, dancer pages, /sitemap.xml).

Note: plain `npx tsc --noEmit -p .` checks nothing here; use `-p tsconfig.app.json`.

## Not verified
Build, lint, knip, full unit suite, browser walk, PR checks. tsc run on the teachers commit only.
