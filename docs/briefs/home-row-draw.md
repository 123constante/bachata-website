# Brief: home row: All, Pick date, Near me, Festivals plus audit bugs
Brief-version: 2
Branch: claude/home-row-draw
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 10 files, 900 lines
Design: the drawn screen files on this branch, `prototype/home-row/views/` (owner said "build this" 2026-12-28; frozen). Scope truth: the FEATURE notes copied below; nothing else to read.

## Goal
The public home row becomes All, Pick date, Near me, Festivals. Pick date works on list and map. Fix the audit bugs. Keep the current colours: the new look (colour.css, soft.css) is a later PR.

## What main lacks
- Pick date month sheet on the home row -- grep: HomeDateSheet
- picked day kept in the address -- grep: usePickedDay

## Files
- src/modules/home-polish/PosterRow.tsx
- src/modules/home-map/cards/AllEventsList.tsx
- src/modules/home-map/HomeMapShell.tsx
- src/modules/home-map/HomeMapCard.tsx
- src/modules/home-map/useMapList.ts
- src/modules/home-polish/menuModel.ts
- src/modules/home-map/homeMap.css
- src/modules/home-map/CityMapScreen.tsx
- src/modules/home-map/DateSheet.tsx (new)
- src/modules/home-map/pickedDay.ts (new)

## Inventory first
Before editing, list what each changed screen shows today and check `docs/acceptance/INVENTORY.md` coverage for it; nothing in that list disappears unless this brief removes it (removed: Today, Weekend, Festival, Party, Class words; the "Festivals further afield" section).

## What to build
1. The drawn views ARE the code. `prototype/home-row/build-views.py` rewrites today's `src` files into `prototype/home-row/views/` (it has been run; main is merged into this branch). Move the views into `src` (PosterRow, AllEventsList, HomeMapCard, menuModel, DateSheet), fix import paths back to the file's own style, keep their markup and classes exactly; small additions only. `day.ts` and the prototype `useMapList.ts` show the wiring: write it properly as `src/modules/home-map/pickedDay.ts` and in the real `useMapList.ts`. Compare each view with the current `src` file first so nothing newer on main (tap counter) is lost. Leave `prototype/` in place.
2. Row: All, Pick date, Near me, Festivals (a real link to /festivals). Menu gains "London parties" (/parties) and "London classes" (/classes).
3. Pick date: month sheet, today to today+90, days without events greyed. Picking a day filters list AND map pins; the word shows the day; tapping it reopens the sheet; All clears. Picked day is in the address `/?day=YYYY-MM-DD`, read after first paint; past or bad value falls back to All, other address values kept. Picking a date clears Near me and cancels a pending location request. Phone Back closes the sheet before leaving the page. Feed loading: days without dots; feed failed: "Could not load dates" with Try again. A day with nothing: "Nothing on <day>" with "Show all dates".
4. A picked day: festivals from other cities show only if they run that day (every day start to end). Search under All also finds them, and the desktop match count agrees. A new city with no events still shows the row, with "Coming soon" under it.
5. Map card with a picked day: "N on <day> in <city>", counting only events still on in this city and their venues. "Open map" carries the day; beyond the big map's 10 days it says "The map shows the next 10 days" and opens on today.
6. Bugs: B1 search plus filter dead end; B3 Near me frames hidden venues (HomeMapCard). Also: visible city title stays the one h1 with the same words, row fits 320 wide, Near me cancel hint shows at once. Cancelled nights faded in the list. (A second job on another branch owns the other bugs and SEO files.)
7. Tap counter: `src/lib/homeTaps.ts` and the listener in HomeMapShell already exist; make the new controls send kinds word_all, word_date, date_picked, near_me, word_festivals, menu_parties, menu_classes, each once per page load.
8. Google: title, description, canonical and footer unchanged; the server ignores ?day=; no link points to ?day=.
9. Tests: one per rule above that can break; update `homeOneRow.test.tsx`, `posterRow.test.tsx` and any e2e spec naming the old words. Do not edit `useCalendarEvents.tsx` or other exempt calendar files.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files (tests in the `__tests__` folders and specs naming the old words are allowed).

## Prototype checklist
- [ ] Row word All
- [ ] Row word Pick date, and the picked day shown as the word
- [ ] Row word Near me, finding state and cancel hint
- [ ] Row link Festivals
- [ ] Month sheet: month arrows, day tap, close X, backdrop, Esc, phone Back
- [ ] Map card chip for a picked day, and "Open map"
- [ ] Menu links London parties and London classes
- [ ] Empty states: "Nothing on <day>" and search with a day picked
End the PR body with a tap table (button | destination | prototype/OLD); any OLD row = not done.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: same as signed in; the page is public.
- No signal: list keeps its usual message; the sheet shows Try again; a lost tap count never blocks or delays a tap.
- Reload or Back: a picked day stays (address); the word filter otherwise resets to All; Near me is remembered as today; Back closes the sheet first.
- Second save: n/a because nothing is saved except daily tap totals, each kind once per page load.
- Account type: n/a because organiser and admin see the same page; the database excludes admin and bot taps.
- Off or not loaded: the row only exists with homeOneRow, homeFeedLook and homePolish on (live: on); a day past midnight falls back to All.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
