# Handover: years-dancing W1

## Done
- `flags.yearsLadder` (VITE_ENABLE_YEARS_LADDER), expiry 2026-12-30 in `scripts/flag-expiry.json`.
- `src/lib/yearsDancing.ts`: validStartYear, yearsAgo, yearsDancingText, ladderRows, startYearForRow, rowForStartYear. `now` clamped to the browser year.
- `src/lib/__tests__/yearsDancing.test.ts` (26 cases).
- `scripts/check-years-dancing-formatter.mjs` with canary; wired in package.json, run-lint-chain, pre-ship, prove-entry-point list. DEBT list = 6 files W4 migrates.
- INVENTORY: `docs/handover/years-dancing-w1-INVENTORY.md`.
- S3: no code in `src` treats a stored current year as unanswered (all checks are `!== null`). Grep recorded in the inventory. Nothing to change.

## Left / next
- W2+: ladder component, editors, printers migrate (shrink DEBT in the guard as each does). No screen changed in W1, so flag ON = OFF today.
- Switching `yearsLadder` at call sites is not in the W1 build list; nothing reads it yet.

## Verified
- vitest yearsDancing: 26 pass. Guard self-test 17 pass; live tree green; planted `'Under 1 year'` in a new file -> exit 1.

## Not verified
- No browser walk (no UI change). Admin repo readers of `dance_started_year` not inventoried. Real-data shape survey not run (no screen reads the formatter yet).
