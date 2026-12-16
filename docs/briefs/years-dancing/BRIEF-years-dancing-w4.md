# BRIEF: Years dancing ladder W4 (every public printer prints the one wording)

Brief-version: 1
Size: 5 files, 300 lines
Design: https://claude.ai/artifact/KtKEZrvxXCzF5CwPe53b6D (FROZEN mockup v7). Spec: docs/briefs/years-dancing/spec/ladder.md (exact px, colours, text) + spec/ladder-mockup.md (the CSS, incl. the .row.on::before tick). Build from the spec numbers, never from a description. Behaviour + decisions S1-S12: docs/briefs/years-dancing/FEATURE.md (read it all first).
Repo: 123constante/bachata-website. Base: origin/main. One PR. Stop after the push and report. Never merge or approve. Everything behind flags.yearsLadder (env VITE_ENABLE_YEARS_LADDER, OFF = today byte-for-byte). Expiry: release + 14 days (saves). No change to partner years. Use HTML entities in JSX, not raw Unicode punctuation. Source files over 2 KB: scripts/safe-edit.py / safe-write.py.
Needs W1 merged. Independent of W2/W3. Mockup rule for this slice: public row text only, "Years dancing" row label, Under 1 year / 1 year / N years.

FIRST write docs/handover/years-dancing-w4-INVENTORY.md: every field, state and option of the current Website screens and public page this slice touches (and the admin app readers of dance_started_year), file:line cited, GAPs listed against the mockup spec, ending with a coverage count. Then build.

BUILD (flag ON only; OFF = unchanged): replace each printer's own formatting with yearsDancingText(startYear) from src/lib/yearsDancing.ts, feeding it the STORED start year (not a derived number): src/modules/dancer-app/public-page/model.ts:363 (also no "0"), src/modules/person-page/facts/index.ts yearsDancingLine, src/modules/person-page/worlds/dancer/model.ts, src/components/profile/DancerProfileGrid.tsx (lines ~100: drop calculateDuration use when ON), src/modules/person-page/hub/model.ts:104, src/modules/person-page/restore/DancerCards.tsx:117,125, src/pages/Dancers.tsx:78, app/lib/peopleListRows.ts:21, src/modules/profile/dancerPublicProfile.ts:228 (carry the start year through; keep the old string field for flag off). If this exceeds 5 files, do the first five by the order above, hand over what is left as "W4b" and stop. Remove each migrated file from the allowlist in scripts/check-years-dancing-formatter.mjs. Add ONE matrix test (src/lib/__tests__/yearsDancingPrinters.test.tsx) rendering/calling every migrated printer with stored years 2026, 2025, 2024, 1996, null, 1949, 2027 and asserting identical text. Update tests that pin "N years dancing" strings in the same PR. SEO/OG/share cards: grep for years text first and report in the handover.
Handover docs/handover/years-dancing-w4.md: Verified / Not verified.

## Files
- src/modules/dancer-app/public-page/model.ts
- src/modules/person-page/facts/index.ts
- src/modules/person-page/worlds/dancer/model.ts
- src/components/profile/DancerProfileGrid.tsx
- src/modules/person-page/hub/model.ts

## What main lacks
- extends: seven public printers each format years dancing differently (some show 0). -- src/modules/person-page/facts/index.ts
