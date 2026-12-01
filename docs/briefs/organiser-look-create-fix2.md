Branch: claude/organiser-look-create
Size: 3 files, ~60 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: fix2 for PR #2696: Back between steps must not open the leave sheet (same branch, same PR)

Independent review r2 of #2696 head eada78d = FAIL on two small points (doc: `git show origin/claude/review-2696-r1:docs/review/2696-r2.md`). Push to the SAME branch `claude/organiser-look-create`. NEVER run `gh api`.

## What main lacks
- The 4-step shell's Back guard fires between steps, so going back a step shows "Your event isn't saved yet". -- #2696

## Files
All in `src/modules/organiser/p3/new/CreateStepsV2.tsx`, `__tests__/createStepsV2.matrix.test.tsx`, `docs/design/organiser-look-create-INVENTORY.md`:
1. Guard ONLY leaving the flow: step 1 Back/Cancel, the top-bar Cancel and tab close keep the leave sheet (when the draft has typed input or a cover). On steps 2-4, Back (button and phone back) just goes to the previous step, no sheet, typed input kept. E.g. `if (step > 1) return;` in the guard click handler; handle the popstate/phone back the same way.
2. `CreateStepsV2.tsx:212` `Discarding&hellip;` shows literally: use `'Discarding…'` in the JS string.
3. Tests (write first, see red): replace "Back with typed input opens the leave sheet" so step 3 Back reaches step 2 with no sheet and the name kept; add: step 1 Cancel with typed input still opens the sheet; partial-save Discard shows the text "Discarding" followed by U+2026 (no literal `&hellip;`).
4. Inventory row 21: update to say the leave guard applies only on leaving the flow; keep the coverage count right.

## Do not touch
Everything else.

## Done when
`npx vitest run src/modules/organiser/p3/new` green (paste counts), `npm run typecheck`, `npm run check:mojibake`. Final commit subject: `fix(organiser): Back between steps never opens the leave sheet [worker-done <ticket>]`. Update the PR body only if a line is now wrong.
