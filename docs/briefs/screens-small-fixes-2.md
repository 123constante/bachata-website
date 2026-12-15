# Style the festival days "Close" word

Size: 2 files, 10 lines
Design: https://claude.ai/artifact/EpsTwuNy3LtjRZBqegw4WF (festival days sheet)

## Inventory first
Before coding, add to docs/handover/screens-small-fixes/INVENTORY.md one line per `V2Sheet` caller that passes
`closeWord` (file:line, class that styles its close word, or NONE), ending with "covered N of N".

Continue branch `claude/screens-small-fixes` (PR #3249). Look only. Never run `gh api`.

Review BLOCK: `R4FestivalTop.tsx` passes `closeWord="Close"` with no sheet class, and every `.ev2-sheet-close-word`
rule in the repo is scoped to a sheet class, so this button renders as plain black text with no tap height.

Fix: in `src/modules/organiser/p3/v2/v2.css` add one low-specificity default rule, so every scoped rule still wins:

```css
.ev2-sheet-close-word { min-height: 40px; min-width: 52px; padding: 0; border: 0; background: none; color: #b9481a; font: 600 19px/25.65px "Inter Variable", system-ui, sans-serif; cursor: pointer; }
```

Check that no existing sheet changes because of it (a scoped rule that sets only some of these properties).
Report any that does in the inventory. Do not edit other files.

## Done
CI green apart from the `gate` label check. Commit subject ends with the worker-done marker.
