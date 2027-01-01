## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: same links, public page.
- No signal: unchanged. Existing failed-read and offline screens still show when the loader had no events.
- Reload or Back: no hydration error on reload; Back from an event keeps the list.
- Second save: n/a because nothing saves.
- Account type: n/a because the page is the same for every account.
- Off or not loaded: loader events read fails or times out, page renders as today and the browser fetches.

# Brief: Venue page: server HTML carries links to its events (P835)
Brief-version: 2
Branch: claude/venue-event-links
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 6 files, about 150 lines
Design: no new look (no screen: none (db/docs/ci)); the page must look the same as today.

## Goal
Open problem P835: /venue-entity/:id server HTML has no links to the venue's events (they load in the browser only), so search engines may miss them. Put the links in the server HTML. The screen looks the same as today.

## What main lacks
- Loader prefetches the venue's upcoming events and dehydrates them, via one shared query function used by loader and page, same queryKey ['venue-upcoming-events', id, fromEventId, fromOccurrenceId] -- grep: fetchVenueUpcomingEvents
- extends: VenueWhatsOnList renders every event row as a link in the HTML; rows after the third carry the hidden attribute until show all is tapped -- src/components/venue/VenueWhatsOnList.tsx
- extends: server HTML and first client render are identical: text that depends on today's date appears only after mount -- src/pages/VenueEntity.tsx
- extends: a failed events read in the loader never fails the page; tests prove it -- app/routes/venue-entity.loader.test.ts

## Files
- app/routes/venue-entity.tsx
- app/routes/venue-entity.loader.test.ts
- src/pages/VenueEntity.tsx
- src/components/venue/VenueWhatsOnList.tsx
- src/components/venue/__tests__/VenueWhatsOnList.test.tsx
- src/services/venueUpcomingService.ts (new)

## What to build
1. New src/services/venueUpcomingService.ts: fetchVenueUpcomingEvents(venueId) = the calendar_events_dto call now inline in VenueEntity.tsx (now to now+60 days, throws on error). Filtering by fromEventId / fromOccurrenceId stays in the page's query, so the returned shape {all, list} does not change.
2. Loader: after the venue resolves, prefetch with the exact key the page uses when there is no from-event (read how the page derives the two from values and match exactly; null and undefined differ in a key). Use prefetchQuery inside the existing withSsrLoaderTimeout budget. A slow or failed events read must not turn the page into a 500: give the events read its own shorter limit (about 3 s) and carry on without it.
3. VenueEntity.tsx: read the comment above the `mounted` state. With the data dehydrated, the server render and first client render both have events. Every value that calls new Date() or useLondonToday (tonightEvent, relative day labels in VenueWhatsOnList, today tags, anything else you find) must be neutral until mounted, or React error #418 returns: cached server HTML can be a day old. Events that have already started before now must not show after mount, as today (refetch on mount or filter after mount).
4. VenueWhatsOnList: render all rows; rows after the third get `hidden` until show all. Same look. Hidden rows must not fetch their posters.
5. Report in the PR body the HTML size of one busy venue page before and after. If rows carry large unused fields, trim only in a way that keeps the page's own read identical.
6. Tests: loader test (events present in the dehydrated data; events read rejects and the loader still returns); list test (all links in the markup, 4th onwards hidden); a hydration test if cheap (server render with yesterday's clock, hydrate today, no recoverable error).

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

Never run `gh api`: it waits on a permission prompt forever. Read files with git.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
