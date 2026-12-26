# Brief: Old event subdomain forwards to the current one
Brief-version: 2
Branch: claude/event-old-subdomain
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 2 files, 60 lines
Design: none (db/docs/ci)

## Goal
After an event is renamed, <old label>.bachatacalendar.co.uk/ (and its night paths such as /23-dec) answers 200 and names itself as canonical. Every shared old link stays on the old address. Make it answer 301 to the current subdomain in one hop. Affects all events.

## What main lacks
- an event subdomain whose label is an old slug is not forwarded; it serves a duplicate page -- grep: oldSubdomainRedirect

## Files
- app/routes/event.tsx
- app/routes/event.loader.test.ts

## What to build
1. In the loader of app/routes/event.tsx, after the slug resolves: on an event host (hostInfo.kind "event"), if the resolved slug differs from the host label and isSubdomainLabel(slug), throw a 301 to eventSubdomainOrigin(slug), keeping the night path (params.night / ?night=) and only occurrenceId and ref (reuse subdomainRedirectQuery). Name the helper or test `oldSubdomainRedirect`.
2. Compare labels case-insensitively. Never redirect when the slug is unchanged, is not a valid subdomain label, or the event does not resolve (keep today's 302 to home / 410 behaviour). No redirect loop.
3. Tests in app/routes/event.loader.test.ts: old label root, old label night path, with occurrenceId and ref, current label (no redirect), non-label slug (no redirect).

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: same redirect, the server loader reads no session
- No signal: n/a because a server redirect saves nothing
- Reload or Back: 301 lands on the current address; Back does not loop
- Second save: n/a because nothing is saved
- Account type: same for every visitor
- Off or not loaded: a transient lookup error keeps today's retryable 500, never a redirect

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
