# Brief: extra date S3a: add-date logic and flag, no screen (flag organiserExtraDate)
Brief-version: 2
Branch: claude/extra-date-s3a
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 4 files, 330 lines
Design: none, this slice has no screen.

## Goal
Organiser will add one extra date to a repeating event (next slices draw the button and form). This slice adds the flag, the read fields and every rule as pure, tested code. Server side is already live on prod.

## What main lacks
- no client call of the new add-date server function -- grep: owner_add_date_v1
- no flag for the extra date screens, off by default -- grep: organiserExtraDate

## Files
- src/lib/featureFlags.ts
- src/modules/organiser/shared/seriesModel.ts
- src/modules/organiser/shared/addDate.ts (new)
- src/modules/organiser/shared/__tests__/addDate.test.ts (new)

## What to build
1. featureFlags.ts: `organiserExtraDate: import.meta.env.VITE_ENABLE_ORGANISER_EXTRA_DATE === 'true'`. Default off.
2. seriesModel.ts `parseWorkspace` (RPC admin_event_workspace_p5): per date, optional `added_by_hand`, `removable` (booleans) and `tickets_sold`, `going`, `guest_list` (numbers), from `occurrences[]`; top level optional `extra_coming`, `extra_cap` (numbers) from the root object. Missing keys stay undefined, so old fixtures still type-check.
3. shared/addDate.ts (new, pure except the one send function):
   a. `addDateButton(ws, today)` returns `{show:false}` or `{show:true, blocked: string|null}`. Show only for a repeating series (recurrence_rule set, format not 'festival' or 'course', no festival_id). Draft or removed: not shown. Ended or cancelled: blocked "This event has finished, so its dates can&rsquo;t change here. Ask the Bachata Calendar team." Paused: "Make the event live again to add a date." extra_coming >= extra_cap: "You have 10 extra dates coming up. Remove one or wait until one has passed." Check the real lifecycle_status values in the repo and use those. Strings are TS strings, so use the real characters via \u escapes, not HTML entities.
   b. `addDateRequest({seriesId, date, version, key, time, override})` returns the two RPC arguments:
      `p_envelope = {command:{kind:'series.add_date', payload:{date}}, target_id: seriesId, expected_version: version (omit if null), idempotency_key: key}`,
      `p_date_commands = [ {kind:'occurrence.set_time', payload:{new_local_start, new_local_end}} only if time changed, {kind:'occurrence.set_override', payload:{venue_id, city_id, passes, cover_image_url, description}} only with the changed keys ]`. Use the same payload builders and local time format the existing set_time / set_override callers use. Every pass entry is `{id: uuid, name, price: number}` (server refuses anything else).
   c. `addDateProblem(error, date)` maps a server or network error to `{line, action}`, action one of 'open' | 'bring_back' | 'retry' | 'sign_in' | 'add', plus `occurrenceId` for the first two. Errors carry these prefixes:
      `date_taken: <uuid> scheduled` -> "<Friday 1 January> already has a date." action open
      `date_taken: <uuid> cancelled` -> "<Friday 18 December> is cancelled." action bring_back
      `past_date` -> "That day has passed. Pick today or later." action add
      contains `date_cap_extra` -> "Not added. You already have 10 extra dates coming up. Your changes are kept." action add
      contains `date_too_far` -> "Not added. Pick a day within the next 12 months. Your changes are kept." action add
      `version_conflict` -> "Not added. Someone else just changed this event. Your changes are kept. Check them, then tap Add again." action add
      signed out (no session / JWT / 401) -> "Not added. You were signed out. Your changes are kept." action sign_in
      network failure -> "Not added. No signal. Your changes are kept." action retry
      anything else -> "Not added. Something went wrong. Your changes are kept." action retry
      The date words are weekday, day, month, no year (reuse shared/dateWords).
   d. `sendAddDate(args)`: `supabase.rpc('owner_add_date_v1', args)`, throws the error, returns `{ok, occurrence_id, new_version, occurrence_version, idempotent_replay}`. If the generated types lack the RPC, cast at this one call the way other calls in the repo do; do not edit generated types.
4. Tests: table-driven, every row of 3a and 3c, the request shape with and without changes, parser with and without the new keys. The caller keeps the idempotency key for a retry and makes a new one when the form changes: document that in one comment.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
