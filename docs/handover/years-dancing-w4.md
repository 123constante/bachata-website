# years-dancing W4 handover

Branch claude/years-dancing-w4. Inventory: docs/handover/years-dancing-w4-INVENTORY.md.

## Done (all behind flags.yearsLadder, OFF = unchanged)
- `yearsDancingTextFromYears` added to src/lib/yearsDancing.ts.
- Migrated: person-page/facts/index.ts (so worlds/dancer, hub, template follow), DancerProfileGrid.tsx (drops calculateDuration/months when ON).
- Matrix test src/lib/__tests__/yearsDancingPrinters.test.tsx: years 2026, 2025, 2024, 1996, null, 1949, 2027 x page model, facts line, dancer world card, hub facts, grid (rendered); plus flag-OFF pin.
- SEO/OG/share: none print years (grep).

## Left (W4b)
public-page/model.ts:363 printer (moved out: dancer-area-isolation CI; dancer-app-only slice),
DancerPageM1.tsx (+ "Years dancing" row label), restore/DancerCards.tsx:117,125, pages/Dancers.tsx:78, app/lib/peopleListRows.ts:21, dancerPublicProfile.ts start-year carry-through (retires the string round trip). Guard DEBT entries: delete with the OFF branches.

## Verified
- vitest: person-page, public-page, components/profile, src/lib: 117 files, 3205 passed.
- check-years-dancing-formatter (+ --self-test 22 cases) pass; check:mojibake clean.
- tsc -p tsconfig.app.json: 0 errors in files touched (run on this branch's head before the last commit).

## Not verified
- No PR opened (gh not usable here; plain git only), so no PR body or CI per job, no Vercel preview URL.
- No 390x844 browser walk, no prod-shape survey (Supabase not queried), no /code-review round, no full `npm run pre-ship`.
- Flag ON text on the dancer hub/headline ("4 years") not eyeballed.
