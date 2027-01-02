# Brief: Desktop layout for home and event page
Brief-version: 2
Branch: feat/desktop-layout
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 8 files, 260 lines
Design: owner approved the drawing 2027-01-02; its source is on this branch in prototype/desktop-layout/ (desktop.css + views/). Copy it exactly, never redraw.

## Goal
From 1024px wide the home page shows the list beside the map with a big day number, and the event page shows its answers in a side panel. Below 1024px nothing changes.

## What main lacks
- no computer layout for the home list and map -- grep: hm-daygroup
- no side panel for the event page on computers -- grep: ev-panel

## Files
- src/modules/home-map/cards/AllEventsList.tsx
- src/modules/event-page/bento/BentoPage.tsx
- src/modules/event-page/bento/EventTopBoxes.tsx
- src/modules/event-page/bento/EventStickyActionBar.tsx
- src/modules/event-page/bento/PayBar.tsx
- src/index.css
- src/test/ticketsBlock.test.tsx
- src/modules/event-page/bento/panel.ts (new)

## What to build
1. The branch already exists and holds the drawing. Merge origin/main into it first; do not recut it.
2. Copy each file in prototype/desktop-layout/views/ over its app file (AllEventsList to src/modules/home-map/cards/; BentoPage, EventTopBoxes, EventStickyActionBar, PayBar, panel.ts to src/modules/event-page/bento/). Only allowed edits: restore the relative imports the drawing rewrote to @/..., and reword comments that say Drawing. If main changed an app file since the drawing, keep the change from main and re-apply the drawing diff.
3. Append the rules of prototype/desktop-layout/desktop.css to src/index.css with every size unchanged. Keep the existing phone footer padding limited to phones and correct the old "no side map" comment.
4. Update tests that pin the 430px width. FestivalDetail shares the pay bar and must look unchanged.
5. Test at 1280: every ticket state (buy, link, door, sold out, closed, how to pay, course, no bar: no empty gap in the panel), cancelled and ended banners, resize across 1024 both ways (never two bars, never a lost venue box), window under 700px high (panel not sticky). Screenshot home and event at 390 and 1280; 390 must be identical to origin/main.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files, except deleting nothing in prototype/.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: same as signed in, both pages are public; join popup still closes with X and Esc
- No signal: n/a because no data call changes
- Reload or Back: event and date reopen at both widths; Back works as today
- Second save: n/a because nothing is saved
- Account type: n/a because layout is the same for every account
- Off or not loaded: no switch; before the panel element exists the bar must not flash at the window bottom on computers for more than the first render, and phones are unaffected

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
