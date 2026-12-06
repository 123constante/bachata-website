# Festival headliners public block, walk fix 2 (PR #2915)

Size: 1 file, 1 line
Model: sonnet

Work ON branch `claude/headliners-web-public` (PR #2915 is open; push to it, open no new PR). Read this brief with
`git fetch origin brief/headliners-web-public && git show FETCH_HEAD:docs/briefs/headliners-web-public-fix2.md`.
Write no migrations. Never run `gh api`.

Design: owner-approved mockup F. Photos in one row sit on the same top line. No other look change.

## Bug (seen on a 390x844 walk, 2026-12-06)
In `.fh-grid`, when one name wraps to two lines, the other photos in that row sit about 8px lower. The cells are
`<button>` elements, stretched to the row height, and a button centres its content vertically.

## Inventory first (small, fix-only)
Before changing code, write a short INVENTORY.md section in your handover listing each state of the block (no acts,
one act, many acts, two-line name, no photo, sheet open) with `file:line` and any GAP. End with a coverage count.

## Fix
In `src/components/festival/FestivalHeadliners.tsx`, add `align-self:start` to the
`.cinematic-festival .fh-cell` rule. Nothing else.

## Tests
Existing `FestivalHeadliners.test.tsx` stays green. Add no test for a single CSS property.
