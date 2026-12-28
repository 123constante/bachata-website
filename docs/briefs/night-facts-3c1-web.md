Brief-version: 2
Branch: claude/night-facts-3c1-web
Lane: careful
Size: 14 files, 300 lines

# Night facts 3c job 1, website: every organiser venue writer sends acknowledge_people

Read this brief with `git fetch origin brief/night-facts-3c1 && git show FETCH_HEAD:docs/briefs/night-facts-3c1-web.md`. Never run `gh api`.

## Goal
The venue-change sheets already exist (website#3832). Make EVERY organiser venue writer go through them and send acknowledge_people: true. Nothing changes on screen except a sheet where a writer changed a venue without asking. No new wording, no new design.

Inventory first: before editing, write docs/design/night-facts-3c1/INVENTORY.md listing every venue writer and its screen, and report coverage (asks+sends / sends only / not a writer) in the PR body.

## What main lacks
- extends: only move_date sends acknowledge_people (shared/seriesCommands.ts); no venue write does. -- src/modules/organiser/shared/seriesCommands.ts

## Files
- src/modules/organiser/p3/v2/VenueChange.tsx
- src/modules/organiser/p3/v2/EveryBody.tsx
- src/modules/organiser/p3/v2/NightBody.tsx
- src/modules/organiser/p3/v2/NightChanged.tsx
- src/modules/organiser/p3/v2/NightCard.tsx
- src/modules/organiser/p3/v2/editorModel.ts
- src/modules/organiser/p3/screens/DateSheet.tsx
- src/modules/organiser/p3/data/details.ts
- src/modules/organiser/p3/data/scopeAsk.ts
- src/modules/organiser/p3/data/dates.ts
- src/modules/organiser/events/eventModel.ts
- src/modules/organiser/shared/seriesCommands.ts
- tests for the above, docs/design/night-facts-3c1/INVENTORY.md

## What to build
1. In shared/seriesCommands.ts, one place that adds acknowledge_people: true to any command that changes a venue: set_override (override has venue_id), set_override with null payload (reset all / match to rule: send it envelope level, `command.acknowledge_people`), series.upsert with default_venue_id, series.apply_forward_from, occurrence.save_date with override.venue_id, series_scoped_change_p5 with a venue in changes, and Undo (editorModel inverseOf). Follow exactly the shape the server takes: read the admin migration named *night_ack_writers* (admin PR from brief night-facts-3c1-admin) and 20270328100535.
2. Each writer that can change the effective venue asks first with useVenueChange (ask, then offerFlyer), unless it already does: EveryBody, NightBody (series, date, revert), NightChanged reset, NightCard where step, DateSheet, details/useFormVenue (DetailsScreen, r4/R4EditNight), scopeAsk, events/eventModel venueCommand (trace its users). Count fails: nothing saved.
3. A test per writer: the sent command carries the ack; holders > 0 shows the sheet; Keep sends nothing.
Probably no holders, leave: AddDateForm, p3/new drafts, shared/addDate.ts.
Base on main at or after 2c5b4b9e8 (website#3837 changed NightBody and selfServeApi). MUST NOT merge before the admin PR's migration is live: say so in the PR body.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: server refuses; existing error words, typed fields kept.
- No signal: count failed state, nothing saved, Try again.
- Reload or Back: sheet closes, nothing saved.
- Second save: existing in-flight guard; retry reuses idempotency keys.
- Account type: organiser and admin acting as organiser both ask and send.
- Off or not loaded: no switch; while counting the confirm button is disabled.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx, workflows, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with [worker-done night-facts-3c1-web].

## Verified on real data
- Shapes surveyed:
