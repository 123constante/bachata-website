# ev-b3 X1: drop "Move this date" from the new event page

Owner click 2026-12-13: "Drop from page". The frozen event-page drawing does not show it.
Flag `organiserMatchEventPage` is OFF. This is a removal only.

Repo: 123constante/bachata-website. Base: main.
Size: 5 files, about 250 lines, nearly all deletions.
Result: the night page matches its frozen drawing again (nothing above the timeline).

## Changes (all under src/modules/organiser/p3/v2/)

1. `NightDate.tsx`: delete the file.
2. `NightBody.tsx`: remove the `NightDate` import and `<NightDate {...slot} />`. Keep `slot` if other children use it. Keep the `?night=` handling if anything else uses it.
3. `__tests__/moveDate.test.tsx`: remove every case that renders `NightDate`, and helpers only they used. Keep the `isPeopleRefusal` case and the one-off `WhenSheet` case.
4. `__tests__/n1.followups.test.tsx`: remove the "N1 fix 1" block and imports only it used. Keep "N1 fix 2" (video).
5. `moveDate.css`: remove classes that no file uses after step 1 (grep each one first).

## Do NOT change

- `MoveDateSheet.tsx` and `WhenSheet.tsx`: one-off events still use the sheet's "people are on this date" confirm step.

## Done

- `git grep -n NightDate -- src` returns nothing.
- Unit tests and every CI job for the PR are green.

Read this brief with `git fetch origin <brief-branch> && git show FETCH_HEAD:docs/briefs/ev-b3-drop-move.md`. Never run `gh api`.
