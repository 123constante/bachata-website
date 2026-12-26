# Brief: fix(venue): See all opens the events; a failed read is not "not found" (P737, B12 B14 B15)
Brief-version: 2
Branch: claude/hunt-w1-venue
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 8 files, 300 lines
Design: existing designs only (retry markup from src/pages/Venues.tsx)

## Goal
Every upcoming event at a venue can be opened, and a failed read says so with Try again (server answers 500, not 404).

## What main lacks
- The venue page has no tests for failed reads; a failed read shows as not found -- grep: VenueEntity.loadStates

## Files
- src/services/venuePublicService.ts
- src/pages/VenueEntity.tsx
- src/components/venue/VenueWhatsOnList.tsx
- src/lib/__tests__/listImpressions.surfaces.test.tsx
- src/pages/__tests__/VenueEntity.loadStates.test.tsx (new)
- src/components/venue/__tests__/VenueWhatsOnList.test.tsx (new)
- app/routes/venue-entity.loader.test.ts (new)
- src/services/__tests__/venuePublicService.test.ts (new)

## What to build
1. Inventory first: re-read each bug below against current main before changing anything. Write each new test and see it fail on unfixed code.
2. B64 (useEntitySlugOrId) is NOT in this job. Name it in the PR as the remaining gap.

### Bugs (proved on main f6467ca1f)
- B12 present: src/pages/VenueEntity.tsx:648 onSeeAll only calls toast.message(...). VenueWhatsOnList.tsx:70 renders events.slice(0, 3) with no expanded state; the button shows when events.length > 3 && onSeeAll. VenueEntity.tsx:419 also cuts to 12 before the list sees the rows. Source: calendar_events_dto (live prod definition read) has no limit, so both cuts are on the site. Prod counts, next 60 days: 28 venues with dates, 19 have more than 3, 4 have more than 12, max 26, none over 100. VenueEntity is the only page that renders the list.
- B14 present: VenueEntity.tsx:407 destructures only `data`; :413 turns null into []. That is cached as a success, so React Query's retry never runs. :464 `whatsOn = events ?? []` and :548 showHoursFallback then print 'No upcoming events listed' (:657) on failure, while loading, and in the server HTML (the query waits for `mounted`, :421). If ?from= or ?occ= removes the only event, the sentence also appears although the venue has one (:414-419). Prod: 12 venues with upcoming dates have opening hours, so can show the false sentence.
- B15 present: src/services/venuePublicService.ts:53 `if (error || !data) return null`. Loader app/routes/venue-entity.tsx:34-38 turns that null into throwDetailNotFound (404), although its comment (:32) promises a 500. VenueEntity.tsx:379 ignores isError; :512 shows 'Venue not found'. The RPC get_public_venue_by_venues_id (live definition read) returns no row for a missing or non-public venue, so null data without an error is the true miss. The bad 404 is no-store plus noindex (app/lib/documentCacheHeaders.ts), so it is not edge-cached. Second route to the same wrong screen: src/lib/seo/useEntitySlugOrId.ts:80 swallows a failed slug lookup to null, so id is lost, the venue query is disabled and 'Venue not found' shows. That is B64. The server twin app/detailLoader.ts already throws.

### Fix
B15: in fetchPublicVenue, `if (error) throw error; return data ? ... : null`, matching fetchPublicVenuesList in the same file. The loader then gives a 500 by itself. In VenueEntity read isError, isPending and refetch. Order: loading, then failed (no venue data and isError) with 'Couldn't load this venue' and Try again, then not found only for a successful null. If a refetch fails while a venue is already held, keep showing it.

B14: in the events queryFn read `error` and throw it. Use three states: (a) no data yet: small skeleton in the What's on section; (b) isError with no data: 'Couldn't load what's on' plus Try again (refetch); (c) loaded: list or empty. The hours sentence shows only when the load succeeded and the unfiltered `all` is empty. If only the filtered list is empty, do not claim there are no events. Treat fetchStatus 'paused' (offline) as failed, or the skeleton never ends. Keep the `mounted` gate: it prevents the hydration error described at :391-396, and server and first client render must both show the skeleton.

B12: VenueWhatsOnList owns a showAll state; the button sets it and then goes away. Delete the onSeeAll prop, the toast call and slice(0, 12). `toast` is still used by copyAddress. Max is 26 rows today, so no paging is needed. Reset showAll when the venue changes (key the list by venue id). Also change track(ev.event_id) to track(ev.event_id, ev.occurrence_id): a weekly night repeats one event_id, and without the slot a second row's ref detaches the first (src/lib/listImpressions.ts).

Reuse the retry markup from src/pages/Venues.tsx:589-601, with a tap target in explicit px.

Shared-cause search: `error || !data) return null` has only one other hit in src and app, src/modules/ambassador/link/linkApi.ts:25 (not a venue file; not assessed). The remaining venue-page gap is B64 in useEntitySlugOrId; name it in the PR if that job is separate.

### Tests
Not run; expected red on current code unless marked.
1. Service: RPC error rejects (red); null data with no error returns null (green guard); a row returns the row (green guard).
2. Loader, faking only supabase.rpc and resolveEntityInLoader (pattern: app/routes/organiser.loader.test.ts): RPC error rejects with something that is not a 404 Response (red); null data still gives 404 (green guard).
3. Page: venue read fails: 'Venue not found' absent, Try again present, and tapping it loads the venue (red). Successful null still says not found (green guard). Failed refetch with a venue held keeps the venue (red with the real service; do not mock fetchPublicVenue here).
4. Page with opening hours: events RPC fails: 'No upcoming events listed' absent, Try again present, tap loads rows (red). Events pending: sentence absent (red). Server render: sentence absent (red). Success with 0 rows: sentence present (green guard). ?from= the only event: sentence absent (red).
5. List with 0, 3, 4, 12, 13 and 40 events: no button at 0 and 3; after the tap rows equal events (red from 4 up). Repeat 13 and 40 through the page so the 12 cut is covered. Include one weekly event with the same event_id on many dates.
6. Update listImpressions.surfaces.test.tsx and re-run VenueEntity.address and VenueEntity.flyerFallback; their mocks already return error: null.
Then walk at 390x844 and 320 wide on a venue with more than 12 dates, with the events call blocked and then restored.

### What can go wrong (test each)
No saves are involved; all three are reads.
- After B15 a real fault gives a 500 page. The root ErrorBoundary (app/root.tsx) auto-reloads once only for 502/503/504 and offers only 'Back to the calendar', so the new Try again covers client refetches, not a failed first load. Adding a button there affects every route; keep it out of this job.
- Throwing turns on the browser's one retry (src/App.tsx, retry: 1), so the failed state appears after the second attempt. Loaders have no retry.
- Showing a skeleton where the server used to print the hours sentence can shift the layout; reserve roughly the list's height. Venues with neither events nor hours will show a skeleton that then disappears.
- Showing all dates raises recorded list impressions only for events now actually seen; each event still counts once per page view.
- VenueEntity.tsx and VenueWhatsOnList.tsx are over 2 KB, so edits must go through scripts/safe-edit.py.
- A shared lint rule for `const { data } = await supabase` would be a new guard: a rough grep finds 11 non-test sites in src, and METHOD needs an old guard removed first. Not included.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: the page is public and works the same
- No signal: skeleton never hangs: paused or offline shows Try again
- Reload or Back: the list reopens collapsed; nothing is lost
- Second save: n/a because nothing is saved
- Account type: n/a because every visitor sees the same page
- Off or not loaded: three states each for venue and events: loading, failed with retry, loaded

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
