# BRIEF: fix1 on Website PR #3030, pill threshold and pick-screen pill
Lane: normal (UI only, behind winExpiryOn(), default off). Repo: bachata-website. Branch: `claude/raffle-expiry-web-c` (existing PR #3030 branch; push to it, no new PR). Model: sonnet.
Size: 4 files, 120 lines
Design: mockup docs/design/raffle-reminders-mockup-2026-12-11.md ("Last 7 days the pill turns orange").

## Problems (independent review of #3030)
1. `src/modules/raffle-win/model.ts:56`: `const warn = n <= 3` -> `n <= 7`. Update tests in `__tests__/expiry.test.tsx` (7 warn, 8 normal; adjust the existing 3/1 cases only if they break).
2. `src/pages/RaffleWin.tsx` ~260: PickScreen gets no pill, but a winner back from sign-in goes straight to pick. Pass `daysLeft` to `PickScreen` (`src/modules/raffle-win/pick/PickScreen.tsx`), render `DaysLeftPill` (from screens/StatusScreen) above the nights list when daysLeft is not null and winExpiryOn(). Add a page test: fromAuth + days_left set shows the pill; days_left absent shows none.
3. `screens/StatusScreen.tsx` ~60: when kind==='none' and daysLeft===0 show plain "Last day", not "pick a night today".

Targeted vitest only. Push once. Report new head SHA and test names. Do not merge/approve. Stop after the push.

## Inventory first
Write INVENTORY.md first: every finding above with its file:line and the current admin/Website/public behaviour, GAPs listed. End the report with a coverage count (findings fixed of total).
