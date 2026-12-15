# Two small look fixes from the picture review

Size: 4 files, 40 lines
Design: https://claude.ai/artifact/EpsTwuNy3LtjRZBqegw4WF (festival days sheet, one-off page with no dates)

## Inventory first
Before coding write docs/handover/screens-small-fixes/INVENTORY.md: every state of the two places below with file:line,
GAPs listed, ending with a coverage count "covered N of N".

Branch `claude/screens-small-fixes` from main. Look only: no save, no money, no new screen. Never run `gh api`.

1. Festival days sheet: header must read "Close" like the other sheets, not a round X.
   `src/modules/organiser/p3/r4/R4FestivalTop.tsx` about line 78: pass `closeWord="Close"` to the sheet (see `V2Sheet.tsx`
   `closeWord`). Do not edit `V2Sheet.tsx`.
2. One-off event with no dates: the "Add a date >" row on the event page is squashed to the left in an empty outlined
   box. `p3/v2/EditorV2.tsx` about lines 243-250 renders it; `p3/v2/v2.css` about line 203 styles `.row` only inside
   `.ev2-sheet`. Give this page row the same layout (full width, words left, chevron right) with a CSS rule scoped to it.
   Do not edit `EditorV2.tsx` unless a class is truly missing.

## Done
Test for fix 1 (the sheet shows a "Close" button). CI green apart from the `gate` label check. PR opened with the body
label lines. Commit subject ends with the worker-done marker.
