# Handover: flag cleanup C4, organiserTeamR3 removed

Files: src/lib/featureFlags.ts (key removed), src/modules/organiser/p3/r4/R4TeamR2.tsx (canUndo no longer gated), src/modules/organiser/p3/r4/__tests__/r4TeamR2.undo.test.tsx (OFF test deleted, flag mock emptied).
No other readers in src/app/scripts/.env.example. Vercel env untouched.

## Verified
- vitest src/modules/organiser/p3/r4: 65 files, 2381 tests pass.
- tsc -p tsconfig.app.json: 0 errors in R4TeamR2 / featureFlags (25 pre-existing elsewhere).

## Not verified
- npm run lint / pre-ship, browser walk at 390x844, check:mojibake not run.
- PR not opened: brief forbids gh api and plain git cannot open one. Open PR from branch claude/flagclean-c4-organiser-team-r3 (ON path unchanged, no UI path change).
