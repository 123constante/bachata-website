# Brief: Raffle: old winner link shows the newer win
Brief-version: 2
Branch: claude/raffle-won-draw
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 4 files, 150 lines
Design: https://claude.ai/artifact/F2dzNw6z1sDC285ocPEucv (screen file on branch claude/raffle-won-draw)

## Goal
An old winner link shows the drawn "you have a new free night" screen. Owner said "build this" 2027-01-02. Server part ships first.

## What main lacks
- old winner link never shows the newer win screen -- grep: newer_win

## Files
- src/pages/RaffleWin.tsx
- src/modules/raffle-win/screens/NewerWinScreen.tsx (new)
- src/pages/__tests__/RaffleWin.newerWin.test.tsx (new)

## What to build
1. Move `prototype/raffle-won/screens/NewerWinScreen.tsx` into `src/modules/raffle-win/screens/NewerWinScreen.tsx` UNCHANGED (git mv; that file is the spec: a script refuses a rewrite). Delete nothing else of the prototype.
2. Reply contract for BOTH raffle_win_claim_link_v1 and raffle_win_keep_in_state_v1 (the website is built against exactly this):
- `{"ok": false, "reason": "newer_win", "newer_token": "<link token of the newer win>"}`
- `{"ok": false, "reason": "newer_win_kept"}` (newer win exists but no night is open; no token)
3. In `src/pages/RaffleWin.tsx`: `newer_win` shows `<NewerWinScreen kind="new">`, its button navigates to `/raffle/win/<newer_token>?again=1` (straight to the night list, no second "You won!"). `newer_win_kept` shows `kind="kept"`, its button "Check again" re-fetches.
4. Order: ask for the newer win BEFORE the keep-in branch. A failed call shows the existing error screen with Retry, never the keep-in or dead screen.
5. Key the page by token so nothing carries over between two links in one tab (a keyed wrapper inside RaffleWin.tsx).
6. Every other reply keeps today's screen. The layout matches the drawing at 390 and 1280: keep the same real header/footer frame the other raffle-win screens use.
7. Tests: both new replies, button target, Check again re-fetch, failed call, token change resets state. The server ships first, so an unknown-reason path is not needed for old servers.

## Prototype checklist
- [ ] Gold star circle, heading "You have a new free night", line "That link was for an earlier win. You have a new one."
- [ ] Button "Pick your night" goes to the newer win link with ?again=1.
- [ ] Moon circle, heading "No nights open right now", line "That link was for an earlier win. Check back soon. Your new prize is kept."
- [ ] Button "Check again" re-fetches.
Rule: end with a tap table (button | destination | prototype/OLD); any OLD row = not done.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: today's sign-in ticket first, then the new screen once signed in.
- No signal: existing error screen with Retry.
- Reload or Back: same screen again from the same link; no state carried between tokens.
- Second save: n/a because the screen saves nothing.
- Account type: another account or never-signed-in winner sees today's screens unchanged.
- Off or not loaded: existing claim loader; no switch.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
