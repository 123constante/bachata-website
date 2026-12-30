# Brief: Untimed festivals: show the right days everywhere
Brief-version: 2
Branch: claude/festival-untimed-surfaces
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 7 files, 150 lines
Design: plans/FEATURE-festival-times.md (no new screen: text on existing screens only)

## Goal
Festivals now have only a first and last day, no start or end time. Show their days correctly in search results, share cards, live event lists and on the /t door page. Never show 00:00, a blank time or a made-up time.

## What main lacks
- extends: src/lib/searchEventSubtitle.ts: a festival with no start_time shows its date (search_public_v8 sends occurrence_date), date only, no time; same rule as dayStampOf in src/components/search/explore/exploreFilters.ts; test it. -- grep: untimedSubtitleDay
- extends: app/lib/ogCardRender.ts (fetchFestivalCardData): prove with a test that an untimed festival share card shows its date and no 00:00; show first to last day only if the data there has both and the card has room, else keep first day. If already right, change no code and say so. -- grep: untimedFestivalCard
- extends: src/components/seo/LiveEventsSection.tsx: an untimed festival row (occurrence_starts_at null, instance_date set) shows no 00:00, no blank time, no dangling separator, each day listed once; test it. -- grep: untimedLiveRow
- extends: src/lib/doorNight.ts and the /t page that reads it: the plan note says /t shows no night label from day 2 of an untimed festival. Trace it and fix it if real; if the cause is in a file not listed, edit nothing there and report it. -- grep: untimedDoorLabel

## Files
- src/lib/searchEventSubtitle.ts
- app/lib/ogCardRender.ts
- src/components/seo/LiveEventsSection.tsx
- src/lib/doorNight.ts
- src/lib/__tests__/doorNight.test.ts
- tests/searchEventSubtitle.test.ts
- src/components/seo/__tests__/LiveEventsSection.classesOnly.test.tsx

## What to build
1. Each bullet under What main lacks. Trace each fact from the server function to the screen first. Timed events must render exactly as today.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: same public screens, same date text signed out.
- No signal: n/a, no new request.
- Reload or Back: n/a, no stored state.
- Second save: n/a, nothing saves.
- Account type: n/a, same for every account.
- Off or not loaded: occurrence_date absent (older server answer) shows the line without a date, as today.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
