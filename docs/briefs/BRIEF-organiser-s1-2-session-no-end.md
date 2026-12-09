# BRIEF S1.2 (Website): public pages cope with a session that has no end time

Branch: claude/organiser-new-s1-2. Model: sonnet. Kind: ui (tolerant reading only).

Size: 5 files, 300 lines

## Why
Organiser flow is changing so a session (class, party, workshop) needs a START time only. Today the DB still requires an end, so nobody has saved a session without one yet. S1.3 (admin, later) will allow it. This PR must ship FIRST so public pages never show "20:00 – undefined", "20:00 – ", "NaN", or silently drop the session.

## Not switch-gated
Tolerant reading only: a session WITH an end shows exactly what it shows today. No flag, no new env var.

## Do
Audit every place the public site reads a session/program item end time, then make each treat a missing end (null, undefined, empty string) as "show start only".
Known places (verify each; there may be more, grep `endTime`, `end_time`, `occurrenceEndsAt`, `endsAt`):
1. `src/pages/Tonight.tsx` ~lines 178-179: `classItems` / `partyItems` filters require `p.start_time && p.end_time`, so a session with no end is DROPPED from tonight's cards. Change to require only `start_time`; where an end is computed (min/max of `end_time`), compute it only from items that have one; the card shows start only when no end exists.
2. `src/components/calendar/DayDetailModal.tsx` ~line 333: prints `{event.startTime} – {event.endTime}`. When no end: print the start only (no dash).
3. `src/components/calendar/calendarUtils.ts`: any code that needs an end (sorting, duration, overlap, ICS or calendar export). A missing end must not throw, produce NaN, or invent a duration shown to readers.
4. `src/pages/FestivalDetail.tsx` already handles a missing end in `sessionSpanMinutes` (`endPublished`). Check only that every OTHER use in that file (text labels, schedule rows) also hides the dash when there is no end. Do not rewrite `sessionSpanMinutes`.
5. `app/routes/tonight.tsx`: check it passes missing ends through unchanged.

Rule for all: no end = print start only, never print a made-up end, never drop the session.

## Tests
Add unit tests (vitest, next to existing tests for those files): a session with a start and NO end shows start only and is NOT dropped (Tonight mapping, DayDetailModal text, calendarUtils helper). A session with a start AND end renders exactly as before (keep one assertion per file for that).

## Do not
- Do not change any admin or DB file. Do not add a flag. Do not change how sessions WITH an end look. No new copy beyond the start-only time.
- Do not touch more than 5 files in total.

## Done
`npx tsc --noEmit -p .` 0 errors in touched files; the new tests pass with the existing suite for those files; PR body has `## Verified` and `## Not verified` (no 390x844 walk of a no-end session is possible until S1.3 lets one be saved: say so under Not verified).
