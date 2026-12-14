# Brief: ev-d, no black toast over the green note, undo sheet gap
Brief-version: 1
Branch: claude/ev-d-quiet
Lane: normal, Sonnet.

Size: 6 files, 60 lines
Design: owner-frozen mockup frames ev-d-undone, ev-d-date-saved, ev-d-undo-ask (ledger https://claude.ai/artifact/EpsTwuNy3LtjRZBqegw4WF). Exact values are in this brief.

## Inventory first
Write docs/briefs/ev-d-quiet/INVENTORY.md: one line per change below, with a coverage count (3 of 3).

## Goal
All paths under src/modules/organiser/p3/v2/. Flag organiserMatchEventPage behaviour only; flag off stays unchanged.
1. saveNow.ts + the OnSave type in WhenSheet.tsx: add option `quiet?: boolean`. A successful save with `quiet` shows no toast (and so no toast Undo). Failures behave as now.
2. NightChanged.tsx, NightUndo: both `onSave` calls pass `{ noUndo: true, quiet: true }`. The green UndoneNote is the only confirmation (frame ev-d-undone has no toast).
3. OneOffBody.tsx, OneOffRows: the WhenSheet `onSave` wrapper passes `quiet: true` ONLY when the green SavedNote will show: `flags.organiserMatchEventPage && ws.series.lifecycle_status === 'live'`. Merge it with any opts the sheet passed (keep `noUndo`). Otherwise the toast stays as now (frame ev-d-date-saved has no toast).
4. nightChanged.css: `.ev2-sheet.nc .ev2-sheet-panel` gets `gap: 10px` (today it inherits 14px from v2.css, so the sheet is 4px taller than the frame). Check the new rule actually wins over v2.css.

Do NOT edit EditorV2.tsx or V2Sheet.tsx.

## Tests
- __tests__/saveNow.test.ts: quiet success gives toast null.
- One case for item 3: live + flag on passes quiet; a non-live status does not. Use __tests__/oneOffRows.shell.test.tsx if it fits.
- Fix any test that asserts the old opts object.

## Done when
CI green. Push once, `[worker-done <ticket>]` in the last commit subject. Never merge, approve or apply. Never run `gh api`.

## Verified on real data
- Shapes surveyed: none needed (no query or write payload change; only whether a toast shows, and one CSS gap).
