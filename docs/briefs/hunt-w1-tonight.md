# Brief: fix(tonight): cards open, the right city and the right night (B1 B2 B3 B6 B7 B8 B11)
Brief-version: 2
Branch: claude/hunt-w1-tonight
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 6 files, 450 lines
Design: existing designs only (skeleton, RetryNotice, existing card)

## Goal
The Tonight page opens events, shows the city it names, and never says "no events" unless the server said so.

## What main lacks
- Tonight has no shared day-window logic for festivals or parties that run past midnight -- grep: tonightRows

## Files
- src/pages/Tonight.tsx
- src/lib/pageCity.ts
- src/lib/__tests__/bristolPolish.units.test.ts
- src/lib/tonightRows.ts (new)
- src/lib/__tests__/tonightRows.test.ts (new)
- src/pages/__tests__/Tonight.test.tsx (new)

## What to build
1. Inventory first: re-read each bug below against current main before changing anything. Write each new test and see it fail on unfixed code.
2. Decision on B6: festivals in other cities are LEFT OFF Tonight (they stay on the home page). Cards are still `<Link>`s with today's look: no visible change to a card.

### Bugs (proved on main f6467ca1f)
- B1 present: src/pages/Tonight.tsx:381 and :385 call navigate(eventHref(...)). src/lib/seo/eventHref.ts:18-31 returns https://<slug>.bachatacalendar.co.uk/ for any clean slug. Prod read (London feed, next 120 days): 421 of 421 rows have a clean slug, so every card is hit. These are the only two navigate(eventHref()) calls in src and app. MyAttendance.tsx:79 is safe: nightsModel.ts:52 always gives /event/<id>.
- B2 present: Tonight.tsx:130 reads the raw citySlug. It is null on a first visit because CityContext only reads the /city/ path or localStorage. Lines 165 and 230 then disable the query, while line 131 resolvePageCity(null) says London, so line 344 shows 'No events tonight'. pageCity.ts returns slug:null for no city, so city.slug cannot be used as it stands. The query also ignores urlSlug. B98 is the same bug.
- B3 present: Tonight.tsx:157 takes only `data: rawEvents = []`. There is no isPending, isError or refetch anywhere in the file. Lines 337 and 344 show the empty state whenever length is 0, so loading, offline and failed all read as an empty night. getCalendarEvents does throw on failure (eventRpcs.ts readRpcWithSchemaCacheRetry), so the error is available but ignored.
- B6 present: The WHERE clause of get_calendar_events_v2 (admin 20261124192311_no_event_start_time_d4b1_v1.sql, last lines of the function) ends with OR type = 'festival', which bypasses the city filter. The Tonight.tsx:183-228 mapping drops city_slug and shows only the venue name. Prod read, next 120 days: 23 festival rows, 19 of them outside London (Birmingham 6, Istanbul 6, Barcelona 4, Budapest 3).
- B7 present: Tonight.tsx:98-115 uses occurrence_starts_at/_ends_at with no timezone. The RPC returns d.wall_start/d.wall_end (the whole run) on every expanded festival day. Prod: 17 of 23 festival rows are day two or later and 13 are in a non-London zone. The per-day times are already correct in the feed (Birmingham 1 Jan: class 12:00-18:00, party 21:00-06:00, while the run is 31 Dec 20:00 to 2 Jan 18:00), so no SQL fix is needed.
- B8 present: Tonight.tsx:175 asks only for londonDayRangeUtc(todayKey), and useLondonToday flips at 00:00. The RPC requires expanded_date >= the range_start date, and a normal night's expanded_date is its start date only. Prod: 60 London non-festival nights in 120 days have an end stamp on the next date (14 of them at exactly 00:00; the latest ends 05:00). The RPC keeps a night until 6 hours after its end, so asking from yesterday does return it.
- B11 present: Tonight.tsx:273-282 picks the first row that has a distance and never checks isCancelled, although line 219 sets it. Prod: 3 cancelled London rows in the next 120 days, so the shape is real.

### Fix
No usePageCity hook exists. Do not add one: vite.chunks.ts (comment above the pageCity.ts entry) records that a hook module cost an extra first-load request on /parties and /classes. Extend the shared resolvePageCity instead.

B2 (and B98): add `querySlug: string` to PageCity: 'london-gb' whenever isLondon, else the slug. Leave `slug` nullable, because other pages use that. Tonight uses city.querySlug in both the query key and the RPC call, and drops `enabled`. The words and the data then always name the same city, including on a client-side move to another /city/ URL.

B1: replace Card onClick/onKeyDown/navigate with a real `<Link to={eventHref(...)}>` around the card, as LiveEventsSection.tsx:159 already does. Long-press and new tab then work too.

B3: four separate states.
- Pending: skeleton.
- Paused or offline: "No signal" with retry.
- Error with no data: RetryNotice, following the CityMap.tsx:135-146 pattern.
- Empty: only after a successful, non-placeholder reply.
If a refetch fails but rows exist, keep the rows.

B8: query from addDaysToKey(todayKey,-1) for 2 days. Keep today's rows as now. Keep yesterday's rows only while not cancelled and now < their end. This needs no cut-off hour. Use placeholderData for the same city only, so the running party stays on screen while the midnight refetch loads.

B7: carry instance_date, city_timezone, format and city_slug in the mapping. One function, nightWindow(row), returns start and end instants:
- Non-festival: the stored occurrence start and end. Do not use party_end: 16 prod rows say 23:59 when the night ends 00:30.
- Festival: instance_date plus that day's class/party times, each end wrapped against its own start, as home-map endMinutes does (mapTypes.ts:364).
Convert with wallClockToInstant(wc, city_timezone). Countdown, sort and B8 all use this window.

B6: split rows on isFestivalByFormat and city_slug !== city.querySlug, the same rule as isOffCityFestival (mapListDerivations.ts:232 area).

B11: build one `stillOn` list (local, not cancelled, not finished) and take "Nearest tonight" from it.

After B8 the same event can appear twice (yesterday and today). Key React rows and distances by occurrence id plus instance_date, not event.id.

Outside this job:
- The home map live badge also assumes London time, and MapEvent has no timezone field.
- The home Tonight tab (isTodayRow) and the Venues tonight rail also drop nights at midnight.
- EventCalendar is owner-protected.

### Tests
All must be red on unfixed code first.

Render tests (Tonight.test.tsx, mocked getCalendarEvents):
- B1: clean slug, dirty slug and id-only rows each render an anchor with the right href, on /tonight and on /city/:slug/tonight.
- B2: {URL city, stored city, neither, URL differs from stored} x the slug sent to the RPC. "Neither" must send london-gb.
- B3: pending, paused and rejected never show 'No events tonight'. Rejected shows Try again, and tapping it refetches. A successful [] shows the empty state. A failed refetch keeps the rows.
- B6: a local party and a London festival are listed; a Birmingham festival is not in the London list.
- B11: with Near Me on and the closest night cancelled, the line names the next one. If all are cancelled there is no line.

Table tests (tonightRows.test.ts), using prod shapes:
- B7: Birmingham day two at 03:00, 09:00, 12:00, 22:00. By its own window it is not on at 03:00 or 09:00; the day-one row (party 20:00-06:00) is still on at 03:00. Budapest 26 Feb 13:00 local is 'On now' at 12:00 London. A festival day with class only, and one ending 01:00.
- B8: a 21:00-03:00 party at 23:59, 00:01, 02:59, 03:01; one ending exactly 00:00; one with a 00:30 end but party_end 23:59; a cancelled one from yesterday; a clock-change night. The same event on both days gives two unique keys.

Guard: a test that no source file contains navigate(eventHref(. Also re-run the /tonight chunk and request budgets.

### What can go wrong (test each)
No saves on this page, so no stored data can be harmed. Main risks:
- Two days are fetched instead of one, so the reply is larger. The RPC drops nights 6 hours after they end.
- Showing the previous day's rows as a placeholder must not trigger the empty state, and must never carry one city's rows into another.
- instance_date missing or a bad timezone: wallClockToInstant already falls back to London. A row with no usable time must stay listed, just without a badge.
- During a gap between a festival day's classes and its party the badge still says 'On now' (same as the home map).
- Importing RetryNotice from home-map/cards may add a chunk to /tonight. CityMap already does this; measure it.
- Not verified by me: Link with an absolute address in the installed react-router. I rely on the live LiveEventsSection and ClassesTwoDoors usage plus the new href test. I did not tap the live page or run any tests.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: the page is public and works the same
- No signal: show "No signal" with Try again, never the empty state
- Reload or Back: the city comes from the URL or storage, default London; a test covers each
- Second save: n/a because nothing is saved
- Account type: n/a because every visitor sees the same list
- Off or not loaded: loading skeleton while pending; failed read shows Try again

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
