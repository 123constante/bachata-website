# PR #3189 review fixes (flag organiserMatchEventPage)
Size: 2 files, 30 lines
Design: none new (review fixes).

File `src/modules/organiser/p3/r4/R4EventsMatch.tsx`, branch claude/ev-cancel-fix (PR open; keep it).
1. `share`: the caption date must skip cancelled nights: `g.nights.find((n) => !n.old && !n.cancelled)`. No coming date left = same empty `when` as today.
2. Lone one-off row (`data-testid="r4-event-row"`): when its night is cancelled, show the date followed by " Cancelled" in the same text style the tiles use for the month word. Use no raw Unicode punctuation.

Tests: extend `r4/__tests__/evCancelTiles.flag.test.tsx` for both. `npx tsc --noEmit -p .` clean in touched files.
Never run `gh api`.
