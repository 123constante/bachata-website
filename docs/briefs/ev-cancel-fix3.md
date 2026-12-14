# PR #3189: cancelled date page matches its picture (flag organiserMatchEventPage)

Size: 3 files, 40 lines
Design: none new (the frozen `ev-c-cancelled-*` frames, branch `brief/ev-cancel-fixtures`).

Branch `claude/ev-cancel-fix` (PR open; keep it). Paths under `src/modules/organiser/p3/v2/`.
The walk measured the app 1.58% off the picture on `cancelled-nosales` and `cancelled-team`. Two causes:

1. `cancelSheets.css`: `.cn1-area` gap becomes `0`. `.cn1-area .cn1-p` gets margin `0 0 15px`. Leave `.cn1 .cn1-p` (the sheets) at `15px 0`: split the shared selector.
2. `CancelNight.tsx`, `NightCancelArea`, the wide cancelled block: show "Dancers see: X" only when `nightReason` is a real reason.
   - Hide it when `nightReason` equals `noReasonLabel(rows)` from `useCancelReasons()`. Never hard-code "No reason".
   - Hide it while the reasons list is still loading.
   - Call the hook above the early return.
   - A real reason (for example "Venue closed") still shows.
   - Flag off and the `noButtons` path: unchanged.

Test: add to the existing `__tests__` for the cancel look: "No reason" hidden, real reason shown, loading hidden. Run the tests for the cancel look and `npx tsc --noEmit -p .` clean in touched files if the sandbox has packages.
Never run `gh api`.
