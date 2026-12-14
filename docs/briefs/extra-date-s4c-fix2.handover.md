# Extra date S4c fix 2: handover

## Done
1. `BentoPage.tsx`: group chat card now needs `state === 'ready'`, so it no longer shows the other night while the removed-date check is pending. The pending test asserts it; it fails without the fix (checked by stashing the fix).
2. `RemovedExtraDateScreen.tsx`: `fetchRemovedExtraDate` is no longer exported (knip). Also typed the RPC result as `unknown` so the file has zero tsc errors (`slice` on `never`).
3. `removedExtraDatePage.test.tsx`: header comment rewritten; `organiserExtraDate` restored in `afterEach`.

## Verified
- `src/modules/event-page` vitest folder: 55 files, 506 tests pass.
- `tsc -p tsconfig.app.json`: no errors in touched files.

## Not verified
- knip itself (not installed in this worker); the count should drop 566 to 565 by the export removal.
- Browser walk at 390x844, real-data shape survey, full pre-ship. Flag is off, so nothing changes for users.
