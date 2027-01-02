# Brief: Computer home page as drawn
Brief-version: 2
Branch: feat/desk-home-sketch
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 4 files, about 100 lines
Design: https://claude.ai/artifact/1W4YAmmwTo9CeJ8guqJTan (owner "Build this" 2027-01-02). Exact source on this branch: prototype/desktop-layout/desktop.css and prototype/desktop-layout/views/HomeMapShell.tsx

## Goal
Home page on a computer (1024px and wider) matches the drawing already on this branch. Below 1024 nothing changes. Look only: no flag, no data change.

## What main lacks
- Computer-only full-width footer under list and map -- grep: hm-deskfoot

## Files
- src/modules/home-map/HomeMapShell.tsx
- src/modules/home-map/homeMap.css
- src/modules/home-map/cards/AllEventsList.tsx
- src/modules/home-map/useMapList.ts

## What to build
1. HomeMapShell.tsx: port only the two real differences from the drawing copy (`diff` them; ignore import paths): `lg:hidden` on the in-list footer block, and the `hm-deskfoot` full-width footer after the side column. Keep the exact classes and text.
2. homeMap.css: copy every rule of prototype/desktop-layout/desktop.css inside `@media (min-width: 1024px)`, values unchanged. The popup, date box and city box rules must only apply while the home page is on screen (the stylesheet stays loaded after leaving home; scope them, e.g. `html:has(.home-map-fill)`).
3. The page now scrolls as a document from 1024: in AllEventsList.tsx the IntersectionObserver root must be null at >=1024 (else the list never grows); in useMapList.ts the two listRef scrollTo calls must scroll the window at >=1024 (keep the 96px offset, account for the header). Resizing across 1024 must keep both working. Below 1024 unchanged.
4. Do not edit prototype/. Run `bash prototype/desktop-layout/dell.sh`-style shots if possible and say in the PR what you compared.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: same page as today; the join box sits centred at 1280
- No signal: n/a because no request changes; the existing error state is untouched and the desktop footer is hidden on error
- Reload or Back: returning to home keeps the scrolled-to place at least as well as today at both widths
- Second save: n/a because nothing saves
- Account type: n/a because the layout is the same for every account
- Off or not loaded: loading and error states show no desktop footer; styles do not leak to other pages

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
