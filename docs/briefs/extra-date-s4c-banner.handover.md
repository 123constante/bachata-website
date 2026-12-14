# Handover: extra date S4c (removed-date banner)

## Done
- `bento/RemovedExtraDateScreen.tsx`: screen (frame 39 values, px) + `useRemovedExtraDate` hook (calls `removed_extra_date_v1` via `supabase.rpc(... as never)`; types.ts untouched).
- `BentoPage.tsx`: hook after `useEventPage`; pending folds into `isLoading` (existing shimmer); date returned renders the screen inside `GlobalLayout` (breadcrumbs kept) instead of tiles and sticky bar. Null or error: page as today. Flag off or id matches snapshot: query disabled, no request.
- Button only when the resolved night is today or later, not cancelled, series not paused/ended; links via `buildNightHref` (client navigation).
- Tests: `bento/__tests__/removedExtraDate.test.tsx` (12, all pass). `npx vitest run src/modules/event-page` run too.
- tsc: 0 errors on this branch.

## Unknown id path
Not proven from code: `useEventPageQuery` passes `occurrence_id` to `event_view_p5`; whether an unknown id resolves to the next night (as the brief says) or errors is decided in the DB. If it errors the page shows the error screen and this feature never runs (the error path is not handled here).

## Not verified
- No 390x844 browser walk and no real-data shape survey (no prod access/flag env in this run).
- While pending, the sticky action bar still renders (tiles shimmer) for the other night.
- Flag `VITE_ENABLE_ORGANISER_EXTRA_DATE` is off by default.
