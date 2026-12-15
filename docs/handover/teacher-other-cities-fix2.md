# Handover: teacher Other cities, fix2 (PR #3260)

Ticket dt_ab95ae5ff2ed. Branch claude/teacher-other-cities-web. Switch VITE_ENABLE_TEACHER_OTHER_CITIES stays OFF.
Inventory: `docs/handover/teacher-other-cities-fix2-INVENTORY.md`.

## Done
1. `src/lib/featureFlags.ts:436`: `teacherOtherCities` is a plain property like every other flag (was a getter).
2. `TeachersOtherCities.test.tsx`: sets `flags.teacherOtherCities` directly, restores it in afterEach; no `vi.stubEnv`.
3. Ran and passing: TeachersOtherCities (14), stripeStatusCardGuardsB (3), createStepsV2.matrix (28). stripeStatusCardGuardsB fails 3/3 on the old getter.
4. Other-cities Try again: `font-semibold` removed; plain underlined text.

## Left
- PR #3260 body not edited from this run (routine forbids gh api). Paste the block below; both body checks exit 0 on it.
- Preview URL not added (no gh / Vercel token): needs owner: Vercel token, or read it from the PR's Vercel check.

## Next
- Re-review r3, owner phone check with the switch on in a preview, then switch on.

## PR #3260 body to paste

```markdown
## fix2: switch is a plain property again (switch VITE_ENABLE_TEACHER_OTHER_CITIES stays OFF)
`flags.teacherOtherCities` was a getter, so tests that copy and restore `flags` (stripeStatusCardGuardsB, createStepsV2.matrix) threw TypeError. Now a plain property like every other flag; the new test sets the flag on `flags` and restores it after each test; other-cities Try again is plain underlined text (not bold), per mockup A.

## Verified on real data
- Shapes surveyed: prod read-only SELECT of get_public_teachers_other_cities_v1: 34 teachers in 7 cities, 0 without photo; walk used prod-shaped rows (the sandbox cannot reach Supabase).
- Checks run: npx vitest run TeachersOtherCities.test.tsx (14), stripeStatusCardGuardsB.test.tsx (3), createStepsV2.matrix.test.tsx (28): 45/45 pass; stripeStatusCardGuardsB fails 3/3 with the old getter (TypeError reproduced); tsc -p tsconfig.app.json: 0 errors in branch files; check:mojibake clean.
- NOT verified: Vercel preview URL not read (no gh/Vercel token in this run); e2e gate and full npm run lint not run locally.
## Phone QA
- Sizes checked: 390x844 (dev server, network stubbed with prod-shaped rows); no horizontal scroll (scrollWidth 390).
- Walked: switch on: normal list (OTHER CITIES with 2 cards), other-cities empty (group hidden), other-cities error (red box, Try again weight 400, underlined); switch off: no other-cities request, London only.
- Not verified: owner phone; live prod data in the browser.
```

