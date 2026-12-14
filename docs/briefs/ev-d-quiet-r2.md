# Brief: ev-d-quiet fix round 2 (review 3181-r1: F1, F2, F3)
Brief-version: 1
Branch: claude/ev-d-quiet (continue on it; website#3181 is open, do not open a second PR)
Lane: normal, Sonnet.

Size: 5 files, 50 lines
Design: owner-frozen mockup frames ev-d-undone, ev-d-date-saved (no black toast over the green note). No visual change in this round.

## Changes (all under src/modules/organiser/p3/v2/)
1. F1, OneOffBody.tsx (OneOffRows, the WhenSheet `onSave` wrapper): pass `quiet: true` only for the date move, i.e. when `steps[0]?.target === 'occurrence'` AND the existing flag + live condition holds. The same sheet saves the night's classes (`target: 'programme'`); those must keep their toast and its Undo.
2. F2, saveNow.ts: a quiet success must also clear a toast that is already showing: `if (opts.quiet) setToast(null); else show(label, onUndo);`.
3. F3: add a test that both NightUndo `onSave` calls (NightChanged.tsx) pass `{ noUndo: true, quiet: true }`.

## Tests
- saveNow.test.ts: a quiet success clears an earlier toast.
- One-off live, flag on: the date move passes quiet; a class (programme) save does not.
- The F3 test above.

## Done when
CI green apart from the review label. Push once, `[worker-done <ticket>]` in the last commit subject. Never merge, approve or apply. Never run `gh api`. Do NOT edit EditorV2.tsx or V2Sheet.tsx.

## Verified on real data
- Shapes surveyed: none needed (no query or write payload change; only whether a toast shows).
