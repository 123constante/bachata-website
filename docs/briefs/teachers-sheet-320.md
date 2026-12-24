# Brief: fix(teachers): style sheet fits at 320 and close button shows on keyboard focus (P658)
Brief-version: 2
Branch: claude/teachers-sheet-320
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 1 files, about 10 lines
Design: none (small bug fix, no new screen)

## Goal
At 320px wide the Dance style sheet on the teachers page shows every style button in full, and keyboard users can see the close button when it has focus.

## What main lacks
- extends: in the Dance style sheet, both columns of .tc-two must fit inside 320px wide with nothing cut off (long names may wrap or ellipsis); no visible change at 390 -- grep: tc-two
- The visually hidden close button (.tc-sheethost>button) becomes visible with a gold outline when it has keyboard focus, and stays hidden otherwise -- grep: tc-sheethost.tcd.cm-page>button:focus-visible

## Files
- src/modules/teachers-directory/teachers.css

## What to build
1. In teachers.css make the .tc-two columns shrink (minmax(0,1fr)) and let button text wrap or ellipsis; check what forces the width before changing.
2. Add a :focus-visible rule for the hidden close button that undoes the hiding and draws the gold outline.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because layout only, same for signed in or out
- No signal: n/a because nothing is fetched or saved
- Reload or Back: n/a because no state is kept
- Second save: n/a because nothing is saved
- Account type: n/a because layout only
- Off or not loaded: n/a because no switch and no data

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
