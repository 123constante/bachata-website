# Brief: London venues page lists London venues only
Brief-version: 2
Branch: claude/venues-london-only
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 8 files, about 120 lines

## Goal
The London venues page (/venues, /city/london-gb/venues) and the server list Google reads must show only London venues. Today 5 off-city venues (Birmingham, Budapest, Istanbul, Gammarth, Nottingham) are listed under an "Elsewhere" group. Owner decision 2026-12-11 overrides the 2026-10 "London byte-identical" rule. Spec: C:/Users/ecual/.claude/plans/FEATURE-venues-london-only.md is not readable by you; everything needed is below.

## What main lacks
- londonVenueRows helper -- grep: londonVenueRows

## Files
- src/services/venuePublicService.ts
- src/components/listing/EmptyCityNote.tsx
- src/pages/Venues.tsx
- app/lib/peopleListRows.places.ts
- src/lib/__tests__/bristolPolish.units.test.ts
- src/pages/__tests__/venuesLondon.bytes.test.tsx
- src/pages/__tests__/__fixtures__/venues-london.golden.html
- src/pages/__tests__/bristolPolish.matrix.test.tsx

## What to build
1. In venuePublicService.ts add a pure exported `londonVenueRows<T extends { city_name?: string | null }>(rows)`: keep a row when city_name is null/undefined/empty OR `city_name.trim().toLowerCase() === 'london'`. Do NOT cut inside fetchPublicVenuesList (CityMap.tsx and the organiser venue picker also read it and stay unchanged).
2. EmptyCityNote.tsx rowsForCity: London branch returns londonVenueRows(rows) instead of rows. Update the doc comment. Non-London branch unchanged. Do not add a new module or chunk (see the header comment there).
3. app/lib/peopleListRows.places.ts loadVenueRows: apply londonVenueRows before slice. Update the comment. Heading in app/routes/list.venues.tsx stays.
4. Venues.tsx: remove the 'Elsewhere' key. A London venue whose postcode gives no area goes in a group labelled "Other London" (same visual row as other groups, dot colour MUTED); keep it last in the order and in the default-open fallback. No other layout, text or style change; the intro sentence stays.
5. Tests: add a table test for londonVenueRows and rowsForCity (shapes: 'London', ' london ', 'LONDON', 'Birmingham', null, undefined, '' ) and for loadVenueRows. Update bristolPolish.units.test.ts line ~55 (London now drops off-city rows, keeps null). Check bristolPolish.matrix.test.tsx still passes. In venuesLondon.bytes.test.tsx the Budapest venue must now be absent for London; update its comment at ~line 73, regenerate the golden with UPDATE_VENUES_GOLDEN=1, and say in the PR body why the golden changed (owner override of the byte-identical rule). Also check siteStructureS4b2/S4b4b tests still pass.
6. No switch: look-only data cut. Run the CI steps that apply, including check:integrity/check:images if the workflow runs them, and npm run test:unit for the touched tests. Check perf-budgets.json for /venues: no new chunk expected.
Prod shape survey already done 2026-12-11: London 61, Birmingham 1, Budapest 1, Istanbul 1, Gammarth 1, Nottingham 1, null 0. Expect 61 rows on London.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
