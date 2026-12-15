## Summary
- Festival days sheet (`R4FestivalTop.tsx`) passes `closeWord="Close"` to `V2Sheet`: header reads "Close" like the other organiser sheets, no round X / grab handle. `V2Sheet.tsx` untouched.
- One-off event with no dates: the page's "Add a date >" row gets a rule scoped to `.ev2-page .card > .row` in `v2.css` (full width, words left, chevron right, 52px tall). Sheet `.row` rules unchanged (sheets portal outside `.ev2-page`). `EditorV2.tsx` untouched.
- Inventory: `docs/handover/screens-small-fixes/INVENTORY.md` (covered 12 of 12).

## Verified on real data
- Shapes surveyed (read-only, counts): NOT done — first query hit a wrong table name and I stopped; the fixes are class/prop-only and do not branch on data.
- Checks run: new test in `r4NightFestival.test.tsx` fails on unfixed code (`expected '×' to be 'Close'`) and passes with the fix; all `src/modules/organiser/p3` vitest green (399 files, 12789 tests); `tsc --noEmit` no errors in touched files; eslint clean on touched TSX; `check:mojibake` clean. Browser check at 390x844 of the real `v2.css`+`look.css` on the row markup: button 340px in a 342px card, 52px tall, words 17px from left, chevron 17px from right, both looks.
- NOT verified (be honest): full `npm run pre-ship` (timed out at ~10 min in the worker); full app browser walk on a real one-off with no dates; real-data shape survey; PR not opened by the worker (no `gh` allowed) — CI on PR not observed.

## Phone QA
- Phone QA: not done — Ricky to open a festival's days sheet (header says Close) and a one-off event with no dates (Add a date row spans the card, chevron on the right).
