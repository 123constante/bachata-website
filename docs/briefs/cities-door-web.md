# Brief: the door screens use the event's own time zone (cities S2, job 1 website)
Brief-version: 2
Branch: claude/cities-door-web
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 8 files, 300 lines
Design: none (same screens and words; only which clock decides)

## Goal
On the door screen and the /t ticket page, "not open yet", "night is over" and scan times follow the event's local time. London events look and behave exactly as today.

## What main lacks
- src/lib/doorNight.ts reads every night on the London clock. -- grep: wallClockToInstant(

## Facts
- materialised_start_utc is the LOCAL wall clock stored with a Z (ADR-002).
- The read both screens already use (admin_event_workspace_p5, useEventWorkspace) returns the series row, including series.timezone. No new request.
- The server side is changed separately (admin branch claude/cities-door-zone): zone = series zone, else city, else London; 'UTC' counts as none. Either merge order is safe.

## Files
- src/lib/doorNight.ts, src/lib/time/wallClock.ts (only if something is missing)
- src/modules/organiser/events/eventModel.ts (series.timezone, if not already typed)
- src/modules/organiser/p3/door/DoorScreen.tsx, src/modules/organiser/p3/door/model.ts
- src/modules/ticket-link/TicketLinkPage.tsx
- existing door and ticket-link tests

## What to build
1. REUSE src/lib/time/wallClock.ts (wallClockToInstant(wc, tz) and its parsers); add only what is missing (a date key for "today" in a zone). The London functions keep their behaviour and callers. A missing, blank, 'UTC' or unknown zone means Europe/London; never throw.
2. doorNight.ts functions take the zone; every caller passes ws.series.timezone. Find all callers.
3. Scan times ("21:42", "on 27 October") in model.ts show the event's local clock. Where a screen has no zone to hand (door invite access end, doorJoinModel), leave it and say so in the PR body.
4. Tests: London results unchanged either side of both 2027 clock changes; Mumbai and New York not-open-yet, over, and time text.

## Do NOT touch
workflows (.github/**), .env*, visible words or layout, any file not listed under Files.

## Six situations (the reviewer ticks each)
- Signed out: unchanged; the screens' sign-in handling is not touched
- No signal: a failed or missing event read behaves as today (door as ever, London clock)
- Reload or Back: unchanged, no new state
- Second save: n/a because nothing new saves
- Account type: door staff who may not read the event workspace behave as today
- Off or not loaded: no zone loaded means London

## Done when
One push; PR body follows the template with the checks run and what was NOT verified; lint, unit tests and every applicable CI step run locally; last commit subject ends with the [worker-done ...] marker.
