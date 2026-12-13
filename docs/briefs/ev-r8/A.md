# Brief: event page r8 A, saves found broken by the real-save walk (flag organiserMatchEventPage)

Size: 5 files, 200 lines (maximum). Design: owner-approved frozen screens; NO visual change.
All under `src/modules/organiser/`.

## Inventory first
`docs/briefs/ev-r8/INVENTORY-A.md`: every caller of `useOwnerCommand` and every place that sends a cancel reason
(screen x command x offline behaviour x what the person sees), file:line. End with a coverage count and GAPs.

## Fixes
1. "No reason" cancel never works. `p3/v2/CancelNight.tsx:28` sends `''`; the server refuses
   ("cancellation_reasons label"). Send the `cancellation_reasons` label with key `no_reason` (label "No reason",
   read from the loaded list, never hard-coded). Same pattern at `p3/v2/StatusSheets.tsx:52`. If the list has not
   loaded or lacks it, keep the button disabled.
2. Offline save is replayed later. `shared/useOwnerCommand.ts` uses the default `networkMode`, so a mutation made
   offline pauses and runs by itself when the phone is back online (walk: "Start it again" offline showed
   "No signal", then restarted the series later). Set `networkMode: 'always'` so it fails once and is never
   replayed. Check every caller still shows its offline message and keeps typed input.

Tests: each new test must fail on the old code first (offline: go offline, mutate, go online, command sent 0 or 1
times only, never later). Run `npx vitest run src/modules/organiser`, `npm run typecheck`, `node scripts/check-knip.mjs`.
PR body from the template, with "## Verified on real data" and "## Phone QA".
