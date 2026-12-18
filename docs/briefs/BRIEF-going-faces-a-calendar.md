# BRIEF: remove the going number from the calendar (job A of 3, who's-going faces)

Brief-version: 2
Repo: 123constante/bachata-website
Branch: claude/going-faces-a-calendar from main
Lane: normal, Sonnet. Look-only removal, no switch, no database change.
Design: none (removal only; no new screen)
Size: 5 files, 150 lines

Owner decision 2026-12-18: the calendar (/parties, /classes) no longer asks for or shows how many people are going.

## What main lacks
- changes: the calendar stops asking for and showing going numbers -- grep: calendarNoGoing

## Files
src/components/EventCalendar.tsx
src/components/calendar/CalendarListView.tsx
src/modules/going/CalendarGoingFeed.tsx (delete)
src/components/calendar/__tests__/goingCountSwitch.test.tsx (delete or rewrite)
src/components/calendar/__tests__/ (new no-going-chip test)

## Inventory first
Write INVENTORY.md in your handover notes: every place the calendar shows or requests a going number (list, grid, day, cancelled, past), file:line cited, GAPs listed. End with a coverage count.

## What to do
- src/components/EventCalendar.tsx: delete the `<CalendarGoingFeed .../>` mount (~line 237, inside `GOING_CHECKIN_ENABLED && occurrenceIds.length > 0`), the `goingCounts` state and the `events` merge (~168-177) and `occurrenceIds` if nothing else uses them. `events` becomes `baseEvents`.
- src/components/calendar/CalendarListView.tsx (~108-167): remove the going chip (`goingCount`, `goingCountText` import, `GOING_CHECKIN_ENABLED` import if unused). Check other calendar views (grep `goingCount` in src/components/calendar) and remove the same chip there.
- Delete src/modules/going/CalendarGoingFeed.tsx and its tests (goingCountSwitch.test.tsx) only if nothing else imports them; keep goingRpc.ts and everything the event page uses.
- Do NOT flip or edit GOING_CHECKIN_ENABLED in src/lib/goingCheckin.ts: it also runs the event-page button and faces.
- Do not touch FestivalHubGoing, DancerDashboard, the dancer app or the event page.
- Run `node scripts/check-knip.mjs`; remove any export that became unused.

## What can go wrong: one test each
1. Calendar month still renders every night (list + grid) with no going chip and no request to get_nights_going_v1 (assert the rpc is not called).
2. Cancelled and past nights render exactly as before.
3. The event page still shows its going button (GOING_CHECKIN_ENABLED untouched; existing event-page tests pass).
4. Layout: the card row that held the chip does not leave a gap at 390x844.

## Done when
`npx tsc --noEmit`, the tests you touched and `node scripts/check-knip.mjs` pass. PR body: ## Phone QA with a 390x844 measure of one calendar card, or NOT RUN with the reason.
Do not open outside a merge window ask; the orchestrator batches. Stop after the push and report.
