# years-dancing W4b handover

**BLOCKER (guard, not done):** `scripts/check-years-dancing-formatter.mjs` was NOT edited. `check-dancer-area-isolation.mjs` rejects it (rule a: not in dancer-app, not a test, not a seam). Also: the DEBT entries for public-page/model.ts and DancerPageM1.tsx must stay while the flag-OFF branches exist (removing them makes the guard fail on those files), and the guard already fails on main at `EditScreen.tsx:464 currentYear - dance_started_year` (W3 code, not in DEBT). The wrong DEBT comment (line 28) still needs fixing in a non-dancer-app PR.

Branch claude/years-dancing-w4b. Inventory: docs/handover/years-dancing-w4b-INVENTORY.md.

## Done (flag.yearsLadder ON only; OFF unchanged)
- model.ts `facts.dancing` prints `yearsDancingTextFromYears(view.yearsDancing)`; `experience` unchanged.
- DancerPageM1.tsx "Dancing" row prints `model.facts.dancing` (row hidden if null); ` · since Y` suffix kept.
- Test: public-page/__tests__/yearsDancingPage.test.tsx: years 2026, 2025, 2024, 1996, null, 1949, 2027 x model + M1, ON; OFF pinned.

## Left
- Guard script edit + DEBT comment (needs a non-dancer-app PR); EditScreen.tsx:464 guard offence on main.
- Out of scope printers: person-page/restore/DancerCards.tsx:117,125, pages/Dancers.tsx:78, app/lib/peopleListRows.ts:21, dancerPublicProfile.ts.

## Verified
- vitest src/modules/dancer-app/public-page: 11 files, 248 passed.
- tsc -p tsconfig.app.json run on 252dd83 (+ working changes): 0 errors in public-page files. check:mojibake clean. dancer-area-isolation: OK.

## Not verified
- No PR opened (gh not used, plain git only), no CI per job, no preview URL.
- No 390x844 walk, no prod shape survey, no /code-review round, no full pre-ship.
