# Handover: going-faces-a calendar (remove the going number)

## INVENTORY (calendarNoGoing)
- EventCalendar.tsx: lazy CalendarGoingFeed mount, goingCounts state, events merge, occurrenceIds -- removed.
- CalendarListView.tsx EventRow: goingCount chip + goingCountText import -- removed (list view; the chip row now shows only the distance pill).
- calendarUtils.ts: CalendarEventItem.goingCount field -- removed.
- CalendarGrid, DayDetailModal: no going reads (grep goingCount src/components = 0 hits). GAPs: none.
- Cancelled and past nights: same render path, chip was the only difference.
Coverage: 4 of 4 sites removed, 0 GAPs.

## Done
Deleted CalendarGoingFeed.tsx, goingCountSwitch.test.tsx; dropped its two entries from scripts/dancer-area-isolation-allowlist.json; new test calendarNoGoing.test.tsx (live/cancelled/past, no "going" text, rpc never called). GOING_CHECKIN_ENABLED, goingRpc.ts, event page untouched.

## Verified
tsc --noEmit: 0 errors. vitest src/components/calendar: 16 pass. check-knip: 565 = baseline.

## Not verified
390x844 browser walk (no prod data in sandbox); full CI/pre-ship; PR not opened (gh forbidden in this run) -- orchestrator to open.
