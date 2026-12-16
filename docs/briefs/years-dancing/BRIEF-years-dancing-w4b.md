# BRIEF: Years dancing ladder W4b (dancer-app public page prints the one wording)

Brief-version: 1
Size: 4 files, 120 lines
Design: https://claude.ai/artifact/KtKEZrvxXCzF5CwPe53b6D (FROZEN mockup v7; text only, no layout change).
Repo: 123constante/bachata-website. Base: origin/main (W1-W4 merged). One PR, new branch claude/years-dancing-w4b. Stop after the push and report. Never merge or approve. Behind flags.yearsLadder only; OFF = today byte-for-byte. No change to partner years. HTML entities in JSX. Files over 2 KB: scripts/safe-edit.py / safe-write.py.

FIRST write docs/handover/years-dancing-w4b-INVENTORY.md: each printer below, file:line, GAPs, coverage count. Then build.

Why a separate PR: CI `dancer-area-isolation` (scripts/check-dancer-area-isolation.mjs) allows a PR touching src/modules/dancer-app/ to change only files inside that folder, tests, or listed seams. So this PR changes ONLY src/modules/dancer-app/** (+ tests) and, only if the isolation script lists it as a seam or allows it, scripts/check-years-dancing-formatter.mjs.

BUILD (flag ON only):
1. src/modules/dancer-app/public-page/model.ts ~line 361 `facts.dancing`: when flags.yearsLadder is ON print via yearsDancingTextFromYears (src/lib/yearsDancing.ts, same helper W4 used); OFF = existing `${years} year(s)` expression. Keep the `experience` object unchanged.
2. src/modules/dancer-app/public-page/DancerPageM1.tsx lines ~77,138: same, ON uses the shared helper; OFF unchanged.
3. Tests inside dancer-app/public-page/__tests__ (or extend src/lib/__tests__/yearsDancingPrinters.test.tsx only if that is not a dancer-app change blocker): years 2026, 2025, 2024, 1996, null, 1949, 2027 x page model + M1 render, flag ON and OFF.
4. Guard: remove model.ts and DancerPageM1.tsx from DEBT in scripts/check-years-dancing-formatter.mjs ONLY IF it still passes (`node scripts/check-years-dancing-formatter.mjs` and `--self-test`); the stale check fails if a DEBT file no longer offends, so the entries must go when the printers move. Fix the DEBT comment on line 28 (it wrongly names dancerPublicProfile as migrated; W4 migrated person-page/facts/index.ts and DancerProfileGrid.tsx). If the isolation check rejects the script edit, STOP and write the exact blocker at the top of the handover; do not widen the PR.
Run `node scripts/check-dancer-area-isolation.mjs` (base origin/main): 0 violations.

OUT OF SCOPE (separate later PR, not dancer-app): person-page/restore/DancerCards.tsx:117,125, pages/Dancers.tsx:78, app/lib/peopleListRows.ts:21, dancerPublicProfile.ts. Name them in the handover under Left.

## Files
- src/modules/dancer-app/public-page/model.ts
- src/modules/dancer-app/public-page/DancerPageM1.tsx
- a test file under src/modules/dancer-app/public-page/__tests__/
- scripts/check-years-dancing-formatter.mjs (if allowed)

## What main lacks
- the dancer-app public page still prints its own "N years" text -- src/modules/dancer-app/public-page/model.ts
