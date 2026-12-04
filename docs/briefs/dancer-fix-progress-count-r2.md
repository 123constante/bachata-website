# Brief: fix review findings on PR #2852 (dancer-fix-progress-count)

Size: 4 files, 150 lines

Work and push ONLY on existing branch `dancer-fix-progress-count` (fetch, check out; never another branch). Read `docs/handovers/dancer-fix-progress-count.md` on that branch and the original brief (`brief/dancer-fix-progress-count`). Switch `VITE_ENABLE_DANCER_PROGRESS_COUNT` stays OFF by default; switch off must change nothing.

## Fix (independent review of bfc28c090 said FAIL)

1. `src/modules/areas/home/areaStatus.ts` `accountAreasWords` (callers `SwitcherAreas.tsx:37`, `RoleAreaPage.tsx:118`) never gets the dancer profile, so with the switch on it falls back to `row.complete` / "Not finished". A dancer at 100% strength with an incomplete wizard row: Your areas says "Complete", account home says "Dancer: Not finished". Pass the cached dancer profile (`myDancerEditKey` cache, same as Your areas) into `accountAreasWords` so account home uses the same `thingsLeftWords` mapping. Keep file count within the cap: if a caller needs a new hook read, put it in one small helper.
2. `YourAreasPage.tsx:44-49`: while the dancer query is pending, show no words yet (treat `dancer.isPending` like progress-loading) instead of "Not finished" then flipping.
3. Add to the table test (`areasConsistency.test.tsx`) an agreement row per surveyed shape: account home row words equal Your areas row words equal Me/Home count, including the 100% strength + incomplete wizard row shape.
4. `OnboardingScreen.tsx`: leave the unmount-marker issue alone; record it in the handover as known.

## Before stopping
`npx tsc --noEmit -p tsconfig.app.json` (0 errors in touched files), `npx vitest run src/modules/areas src/modules/dancer-app`, `npm run check:mojibake`, `node scripts/check-dancer-area-isolation.mjs` if it exists (add seams to the allowlist only if it demands). Append to the handover doc. Final commit subject ends with the done signal in the dispatch prompt; push; never push again.
