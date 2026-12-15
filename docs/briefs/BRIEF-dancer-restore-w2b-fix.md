# BRIEF dancer-restore W2b fix: card row grid, tab order, teacher/DJ not-found (review 3241-r1)

Size: 4 files, 40 lines. Branch: claude/dancer-restore-w2b (PR website#3241, exists; add a commit, no new PR, no rebase).

## Fix, in `src/modules/person-page/restore/`
1. `Card.tsx` Row: a labelled row is ALWAYS `92px 1fr 30px` (linked or not), so a plain value is 190px wide as in SPEC and the frozen mockup `.r`. Icon rows (no label) keep `24px 1fr` (plus the 30px column only when linked).
2. `Header.tsx` Tabs: draw in the mockup order Dancer, Teacher, DJ. Keep using `roleTabs()` for which tabs exist, targets and labels; reorder its result here only. Do not change `roleTabsModel.ts` or `ROLE_ORDER` (the live pages keep their order).
3. `StateBoxes.tsx`: `NotFoundBox` takes a role (default dancer). Teacher: "We could not find this teacher", "See all teachers" to `/teachers`. DJ: "We could not find this DJ", "See all DJs" to `/djs`. Second line: take it from the mockup's `tmissing` / `dmissing` cases.
4. `../__tests__/restoreParts.test.tsx`: cover the three above.

Review text: branch claude/review-3241-r1, docs/review/3241-r1.md (only findings listed here are in scope).

## Rules
- Never run `gh api`. Never merge. Run `npx vitest run src/modules/person-page`, `npm run typecheck` (NOT `tsc -p .`, which checks nothing here), `node scripts/check-knip.mjs`.

## Inventory first
Before changing: write INVENTORY.md content (every row type, tab and not-found text this fix touches, SPEC and mockup, file:line cited, GAPs marked) and end with a coverage count. Put it in your final report; do not commit a file.
