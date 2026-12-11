# Brief: Raffle win page: days left and ended screen
Brief-version: 2
Branch: claude/raffle-expiry-web-c
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 5 files, 280 lines

## Goal
Website half of "winner reminders + 60-day expiry + re-entry": the winner page shows how many days are left to pick a night, and an expired link shows a calm "This win has ended" screen (still in the draw) instead of "The organiser cancelled this prize". Everything sits behind one switch VITE_ENABLE_RAFFLE_WIN_EXPIRY, default OFF: switch off = today's page byte for byte. Read the plan first: docs/design/FEATURE-raffle-reminders-2026-12-11.md on branch brief/raffle-expiry-db-a1 (rules R8, R10, R16). The screens are FROZEN to the mockup docs/design/raffle-reminders-mockup-2026-12-11.md (an HTML page saved as .md: read the HTML inside) on branch brief/raffle-expiry-web-c (screens 1, 2 and the 'No nights open' pill): copy text, sizes and colours from it, never from this description. DB side lands in parallel (A1/A2 on bachata-admin, branches claude/raffle-expiry-db-a1 and -a2): lock/claim now answer reason 'link_expired'; a follow-up (A3) adds win.days_left to the claim. Until A3 lands the claim has NO days_left, so the page must show no pill then (never a wrong number).

## What main lacks
- no ended screen kind for an expired win on the win page -- grep: win-status-ended
- no days left pill on the win page -- grep: win-days-left
- no expiry switch for the win page -- grep: ENABLE_RAFFLE_WIN_EXPIRY

## Files
- src/modules/raffle-win/model.ts
- src/pages/RaffleWin.tsx
- src/modules/raffle-win/screens/StatusScreen.tsx
- src/modules/raffle-win/screens/WonScreen.tsx
- src/modules/raffle-win/__tests__/expiry.test.tsx (new)

## What to build
0. Write INVENTORY.md first: every field, state and option from the admin app, the current Website and the public page, each with file:line. Build only after it exists, and report the coverage count (inventory items covered / total) at the end.
1. Switch: in model.ts export const winExpiryOn = (): boolean => import.meta.env.VITE_ENABLE_RAFFLE_WIN_EXPIRY === 'true' (do NOT edit src/lib/featureFlags.ts: another open PR owns it). Every change below is gated on it.
2. model.ts: add WinScreen 'ended'. ClaimResult ok gains daysLeft: number | null (from win.days_left when a finite integer >= 0, else null). screenForClaim: refused reason 'link_expired' -> 'ended' when winExpiryOn(), else 'cancel' as today. parseLock: reason 'link_expired' -> { kind:'screen', screen:'ended' } when on, else 'cancel' as today. A locked win with qrToken still goes to 'qr' first (never ended). Pure helper daysLeftLabel(n): n===0 -> 'Last day: pick a night today'; n===1 -> '1 day left'... use mockup wording: '<n> days left to pick a night' on the won screen, 'N days left' elsewhere; tone 'warn' when n<=3 (mockup: orange at 3 days).
3. StatusScreen.tsx: kind 'ended' (only reachable when on): icon, heading, body, primary 'See open nights' (link to the normal join page, same target the mockup names: use the route the raffle join page uses today, grep Link to raffle in src), quiet 'Message the organiser' (reuse the existing dancerMessageUsUrl path as the cancel screen does). Exact copy from the mockup screen 2. Kind 'none' gains the days-left pill under the heading when daysLeft is passed (mockup 'No nights open right now').
4. WonScreen.tsx: optional prop daysLeft; when a number and winExpiryOn(), render the pill (data-testid="win-days-left") above the body, warn colour at <=3, text per helper. No prop = unchanged DOM.
5. RaffleWin.tsx: keep daysLeft from the claim in state; pass to WonScreen and StatusScreen none; step 'ended' renders <StatusScreen kind="ended" />; a lock that answers link_expired while picking moves to 'ended' and keeps nothing else (typed data is none on this page). Nothing typed is lost on errors: the existing pick selection stays on every error except ended.
6. Tests (expiry.test.tsx + extend nothing else): switch off: link_expired -> cancel screen, no pill; switch on: link_expired -> ended, lock link_expired -> ended, days_left 50/3/1/0 pill text and warn tone, days_left missing -> no pill, qr state never ended, none screen shows pill. Use vi.stubEnv. Run the existing raffle-win tests and report results.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/lib/featureFlags.ts, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section. Stop after the push and report. Never merge, approve or deploy.
