# pause-until W1 handover

Done: `pauseUntil` flag (+ expiry 2027-01-12), `lifecycleCommand(to, {backOn})`, `setBackOnCommand`, `backOn` in `parseEventWorkspace`, `mapPauseError` (p3/data/pauseError.ts), tests for each. No .tsx touched; flag is read by nothing yet. Inventory: pause-until-w1-INVENTORY.md.

Left: W2-W4 screens.

## Verified
- vitest: pauseError, seriesCommands, eventModel test files green.
- tsc run: 0 errors (whole project, run on the branch before commit).
- check-flag-expiry passes; check:mojibake clean.
- lifecycleCommand with no opts is byte-identical (tested).

## Not verified
- Full unit suite and full CI chain not run locally; no browser walk (no UI change); no prod shape survey (back_on key missing from read until admin slice 3a, parsed as null).
- scripts/prepush-check.mjs does not exist here.
