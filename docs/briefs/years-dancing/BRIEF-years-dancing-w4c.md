# BRIEF: Years dancing ladder W4c (split PR #3321 so dancer-area isolation passes)

Brief-version: 1
Size: 3 files, 40 lines
Design: https://claude.ai/artifact/KtKEZrvxXCzF5CwPe53b6D (FROZEN mockup v7; no visual change).
Repo: 123constante/bachata-website. Continue ON branch claude/years-dancing-w4 (PR #3321 exists). Push to that branch, no new PR. Stop after the push and report. Never merge or approve. Behind flags.yearsLadder only; OFF = today byte-for-byte.

FIRST update docs/handover/years-dancing-w4-INVENTORY.md: every printer touched or moved out of this PR, file:line cited, GAPs listed, ending with a coverage count. Then build.

Problem: CI check `dancer-area-isolation` is red on this PR. A PR that changes any file under src/modules/dancer-app/ may change only files inside that folder, tests, or listed seams. This PR changes src/modules/dancer-app/public-page/model.ts AND files outside (DancerProfileGrid.tsx, scripts/check-years-dancing-formatter.mjs, the test).
Fix: REVERT src/modules/dancer-app/public-page/model.ts to origin/main in this PR (no dancer-app file may remain changed). Keep it listed as debt in the guard allowlist (it stays debt; the stale check must still pass). Remove from src/lib/__tests__/yearsDancingPrinters.test.tsx the rows that exercise the public-page model printer (keep the other printers). The public-page printer moves to a later dancer-app-only slice (W4b); say so in the handover. Run `node scripts/check-dancer-area-isolation.mjs` locally (base origin/main): must report 0 violations. Run `node scripts/check-years-dancing-formatter.mjs --self-test` and the check itself.

## Files
- src/modules/dancer-app/public-page/model.ts
- src/lib/__tests__/yearsDancingPrinters.test.tsx
- scripts/check-years-dancing-formatter.mjs

## What main lacks
- extends: PR #3321 printers without the dancer-app file; the public-page printer is deferred. -- src/lib/__tests__/yearsDancingPrinters.test.tsx
