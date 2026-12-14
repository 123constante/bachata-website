# extra-date-s6-inline: "+ Add a date" sits in the page, not floating (flag organiserExtraDate, off)

Branch: `claude/extra-date-s6-inline` from `main`. Owner click 2026-12-14: the floating button covered the "Change" link; it must cover nothing.
Size: 3 files, 30 lines
Design: https://claude.ai/artifact/W6LXYWgrbih68eYXZBvX2n (button look unchanged; placement moved into the page by owner click 2026-12-14)

Do not run `gh api` (permission prompt that never resolves). This brief: `git fetch origin brief/extra-date-s6-inline && git show FETCH_HEAD:docs/briefs/extra-date-s6-inline.md`.

## Change (src/modules/organiser/p3/v2/)
1. `addDate.css` `.adf-fab`: no longer `position: fixed`. It flows in the page where `AddDateButton` already renders (under the date heading, after the `.adf-why` line). Drop `position/right/bottom/z-index/box-shadow`; add `display: block; width: fit-content; margin: 0 0 12px;`. Keep height, padding, radius, colours, type.
2. `addDate.css`: add `.ev2-page:not(.evs-page) > .adf-fab { margin-left: 16px; }` so it lines up with `.adf-why` there.
3. `addDate.css`: delete `.adf-fab-bar` and `.adf-pad`. Fix the two comments that say "floating".
4. `AddDateForm.tsx`: remove the `aboveBar` prop; className is `adf-fab`. Fix the "floating" doc comment.
5. `EditorV2.tsx`: remove `aboveBar={shell}` and the `adf-pad` className (leave no unused variable).

No copy or logic changes. Update any test that asserts the removed classes.

## Check
`npx vitest run addDate extraDate removeExtra`, `npx tsc --noEmit -p .`, `npm run check:mojibake`. Both PR-body checks exit 0.
PR title: `extra date: add-a-date button sits under the date, covering nothing (flag off)`.
