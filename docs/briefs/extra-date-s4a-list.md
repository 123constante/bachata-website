# Brief: extra date S4a, All dates list and the "Extra" mark (flag organiserExtraDate, off in production)
Brief-version: 1
Branch: claude/extra-date-s4a-list
Lane: standard, Sonnet. Repo 123constante/bachata-website. Base: main at a0985b3c6 or later.
Size: 5 files, 400 lines
Design: docs/design/extra-date/{28-list-20-then-more,29-extra-findable-in-list,30-list-nothing-coming,31-list-loading,32-list-did-not-load,33-list-finished-event,05-added}.json on this brief branch (brief/extra-date-s4). Every text, size, colour and gap comes from these files.

Never run `gh api` (it hangs on a permission prompt here). Read files with `git fetch origin <branch> && git show FETCH_HEAD:<path>`.

## Files
- src/modules/organiser/p3/v2/DatesSheet.tsx
- src/modules/organiser/p3/v2/datesSheet.css (new)
- src/modules/organiser/p3/v2/EditorV2.tsx (ONLY the DatesSheet line and the non-shell title line; another worker owns the night slot)
- src/modules/organiser/p3/v2/EventShell.tsx (the "Extra" pill beside the series name under the date, frame 05)
- src/modules/organiser/p3/v2/__tests__/datesSheetExtra.test.tsx (new)

## Step 0: inventory first
Before code, write into the PR body every state of the All dates sheet (empty, some, over 20, cancelled and changed tags, date in another year, event paused / ended / cancelled / draft, loading, load failed) with file:line, and which frame covers it. A state whose frame needs a file outside this list (loading and load failed may be drawn by the page, not the sheet): report it, do not widen.

## Behaviour (all of it only when flags.organiserExtraDate is on; off = today's sheet exactly)
1. Coming nights only, soonest first: first 20, then a "Show more" button that adds 20; no button when nothing is left. Closing and reopening starts at 20.
2. A date in a later year than today shows its year (frame 28: "Friday 1 January 2027"); this year does not.
3. A date with added_by_hand === true shows the "Extra" pill (frame 29). Cancelled and Changed words stay as drawn.
4. "+ Add a date" dashed button above the list (frame 28) for a weekly event where the add button is offered today; it closes the sheet and opens the same add form as the floating button (same stored-state reset). Where the floating button is greyed with a reason (10 extra dates, paused, ended, cancelled), this one is greyed with the same reason: reuse the rule in AddDateForm.tsx / shared/addDate.ts, never a second copy.
5. Night header: "Extra" pill when the picked date has added_by_hand === true, in EventShell (frame 05) and beside the h1 title when the shell flag is off. Organiser screens only; no public page change.

## Tests (write first)
20 then Show more (19, 20, 21, 45 dates), year rule, pill only on added dates, flag off renders today's sheet, add button opens the form once, greyed reasons. CI must be green. Do not add files beyond the list.
