# Brief: event page r8 B, screen faults found by the real-save walk (flag organiserMatchEventPage)

Size: 5 files, 300 lines (NameSheet.tsx, EveryBody.tsx, useEventStatus.tsx, NightBody.tsx, one test file) plus
inventory. All under `src/modules/organiser/p3/v2/`. No change with the flag off. Do not edit WhereSheet.tsx,
CancelNight.tsx, StatusSheets.tsx or shared/useOwnerCommand.ts (another worker).

## Inventory first
`docs/briefs/ev-r8/INVENTORY-B.md`: Every tab and night page x series state (live, all coming nights cancelled,
paused, ended, ended with tonight still on) x what is shown and offered, file:line. Coverage count and GAPs.

## Fixes
1. Too-long name fails silently. `EveryBody.tsx` saveName drops the save result; NameSheet stays open with no words.
   Show the returned error in NameSheet (role="alert"), keep the typed text, close on success, one save per double
   tap, `maxLength={80}` on the input (server limit: `name_too_long`).
2. "Cancel all coming nights" can stop part-way at the daily change cap: some nights are cancelled, the message
   does not say so and the page still shows Live. Find how saveNow reports a part-failure; say how many nights were
   cancelled and how many were not, in plain words, and refresh the page state. Same for "Make it live again".
3. When every coming night is cancelled the Every tab pill says "Live" while the night page says "Cancelled".
   Use the same all-nights-cancelled fact for both. The "Pause, end or cancel" block is indented out of line with
   the rows above: align it.
4. Ended series: the Repeats row reads "Repeats on custom dates". Show the weekly wording it had.
5. Ended series night page says the schedule cannot be changed but still offers "Cancel <date>". Read what the
   server does for occurrence.cancel on an ended series (quote file:line or say not verifiable). Refused: hide the
   button. Accepted (a night still to run, e.g. tonight): keep it and do not show words that contradict it.

Tests: table-driven over the states above, each new test failing on the old code first.
Run `npx vitest run src/modules/organiser/p3`, `npm run typecheck`, `node scripts/check-knip.mjs`.
PR body from the template, with "## Verified on real data" and "## Phone QA".
