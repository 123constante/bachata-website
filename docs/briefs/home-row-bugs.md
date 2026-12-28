# Brief: home row audit bugs and festival links
Brief-version: 2
Branch: claude/home-row-bugs
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 5 files, 250 lines
Design: none (bug fixes; no visible change except where named).

## Goal
Fix four bugs found by the home page audit. Another job is changing the home row at the same time: do not touch its files (src/modules/home-polish, HomeMapShell, AllEventsList, HomeMapCard, useMapList, CityMapScreen).

## What main lacks
- extends: an old /city/london link answers 404 instead of going home -- src/components/AnimatedRoutes.tsx
- extends: cancelled nights are counted in home numbers -- src/modules/home-map/mapListDerivations.ts

## Files
- src/components/AnimatedRoutes.tsx
- src/modules/home-map/mapListDerivations.ts
- src/modules/home-map/EventMap.tsx
- src/pages/FestivalGridCard.tsx
- vercel.json

## Inventory first
List what each touched screen shows today and check `docs/acceptance/INVENTORY.md` coverage; nothing disappears.

## What to build
1. B4: /city/london answers 301 to "/" (vercel.json or the existing redirect place), and a stored old city slug is checked before the redirect in AnimatedRoutes, never landing on a 404.
2. B5: cancelled nights are not counted in any homeStats number (today, next 3 days, week, month) in mapListDerivations.
3. B6: the map drag limit is restored after it is lifted (EventMap, near line 1104).
4. /festivals cards become real links (FestivalGridCard), same look, so Google can follow them.
5. Tests: one per fix, run against the unfixed code first.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files (tests in the `__tests__` folders and specs naming the old words are allowed).

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: same as signed in; all pages are public.
- No signal: the city check fails open (keeps the city, never a redirect loop).
- Reload or Back: redirect replaces history so Back does not bounce; links work with Back.
- Second save: n/a because nothing is saved.
- Account type: n/a because every account sees the same.
- Off or not loaded: a feed still loading counts nothing wrong; an unknown slug goes to the root city.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
