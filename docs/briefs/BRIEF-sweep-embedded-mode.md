# Sweep: delete the dead "embedded" profile mode (delete only)

Size: 5 files, 400 lines
(Size override: one leftover group of the swept personHub switch, one worker, one pass; FEATURE-stay-clean S3. Real size is about 25 files, nearly all deletions.)

Model: sonnet. Branch: claude/sweep-embedded-mode, from origin/main. PR base: main.

## Fact to verify first
`EmbeddedProfileContext.Provider` appears only in tests, and no app code passes the `embedded` prop
to DancerProfile (app/routes/dancers.tsx renders it without). So `embedded` is always false in production.
The /people/:id tabs that used it went with the personHub switch (#3092, #3101).
Check both with `git grep`. If either is wrong, stop and report; change nothing.

## Change (delete only, no rewriting of working code, no visible change)
1. Delete `src/lib/embeddedProfile.ts`.
2. In every consumer, keep the `embedded === false` path and delete the other:
   DJProfile.tsx, TeacherProfile.tsx, DancerProfile.tsx (also the `embedded` prop),
   PublicDancerPageV2.tsx, DancerPageM1.tsx (the prop), roleBarModel.ts, RoleSwitchBar.tsx,
   useCanonicalReplaceState.ts, GlobalLayout.tsx, DancerProfileGrid.tsx, DjTiles.tsx.
3. In DJProfile.tsx, `if (!embedded) { return <DjRolePage .../> }` is then unconditional: everything
   after it (the classic DJ page) is dead. Delete it, and every component, type, helper, import and
   style that only it used (DjTiles.tsx and its neighbours). Keep anything another file still uses.
4. Tests: delete tests that only cover embedded mode or deleted components (and their snapshots).
   In mixed test files remove only those cases. Never weaken an assertion about the kept path.
5. Also delete: unused import `ReactNode` in src/components/AnimatedRoutes.tsx, `flags` in
   app/routes/people.tsx, `readFileSync` in app/cityCanonical.test.ts, the dead `personHub` line in
   src/modules/dancer-app/public-page/__tests__/oneBack.test.tsx. Fix comments that describe embedded mode.

## Do not touch
src/modules/organiser/**, the switches personWorlds / personTemplate and their branches,
calendar files, dialog.tsx, workflows, scripts/**, supabase/**, .env*.

## Done when
`git grep -nE "useEmbeddedProfile|EmbeddedProfileContext|embeddedProfile" -- src app` prints nothing.
`npm run typecheck`, `npm run test:unit:offline`, `npm run lint` pass, and the Knip check that
.github/workflows runs passes with no new finding (paste the output).
PR opened from the PR template, with "Verified on real data: delete only, no data shape changes" and
"Not verified: 390x844 browser walk (planner checks live)".
