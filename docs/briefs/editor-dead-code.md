# Brief: delete organiser editor code that only runs with a switch off

Owner said "Build this" (click, 2026-12-25). No visible change for anyone: every switch involved is already on in production. Undo = revert the PR.

Brief-version: 2
Branch: claude/editor-dead-code
Size: 15 files, 1400 lines

## What main lacks

- the flag-off v1 cancel sheet is still on main and must go -- grep: R4CancelSheet

## Task

Delete the flag-off branches of the organiser event editor. Paths are under `src/modules/organiser/p3/`. Line numbers are from `27b01a917`; check current code.

First read `src/lib/featureFlags.ts` and each gate. Delete a branch only if it is unreachable whenever its flag is on. If a branch is still reachable with the flag on (for example for courses or festivals), keep it and say so in your report.

1. `r4/R4Night.tsx`: the v1 markup below the look switch (about lines 140-215), and `r4/R4CancelSheet.tsx` (v1) if nothing else uses it. `R4NightV2`, `R4FestivalTop` and the courses/festivals path must keep working.
2. `v2/NightCard`: the component used only with the shell off. KEEP `ownedKeys` and `backToUsualStep` (NightBody and NightChanged use them).
3. `v2/OneOffBody`: the component used only with the shell off. KEEP `OneOffRows` and `FactRow` (EditorV2 and EveryShell use them).
4. The `v2/TicketsV2` route (`P3Routes.tsx` about line 137). KEEP the `TicketRow` type; check TicketsView and tests that import it.
5. `v2/EditorV2.tsx`: the non-shell tabs and chips (about lines 297-324 and 343-349).

Leave the flag definitions in `featureFlags.ts` if anything else still reads them. Delete a definition only if nothing reads it, and list it in the report.

## Do not

- Do not delete or change `r4/R4EditNight.tsx`, `r4/r4EditModel.ts` or the `/edit` route. They are a later job.
- Do not change any screen, wording or style that shows with the flags on.

## Tests

Delete or update tests that only cover the removed flag-off branches. Keep every assertion that covers the flag-on screens; move it if its test file goes. Check `tests/e2e/` specs that may run with flags off, and fix them. Run typecheck, lint, unit tests and the checks CI fails most before the last push.

## Files

- src/modules/organiser/p3/r4/R4Night.tsx
- src/modules/organiser/p3/r4/R4CancelSheet.tsx
- src/modules/organiser/p3/v2/NightCard.tsx
- src/modules/organiser/p3/v2/OneOffBody.tsx
- src/modules/organiser/p3/v2/TicketsV2.tsx
- src/modules/organiser/p3/v2/EditorV2.tsx
- src/modules/organiser/p3/shell/P3Routes.tsx
- src/lib/featureFlags.ts
- tests that cover the above

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because no route guard changes; confirm the existing signed-out tests still pass.
- No signal: n/a because no load or save path changes with the flags on.
- Reload or Back: an old tickets link must still open the current ticket screen, never a blank page.
- Second save: n/a because no save code that runs with the flags on changes.
- Account type: the same screens for organiser and admin as today.
- Off or not loaded: check what shows while flags are still loading; if it used a removed branch, show the existing loading state, not a blank page.

## Report

Stop after the push and report: files deleted, lines removed, anything you kept and why. Do not merge or approve.
