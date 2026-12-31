# Brief: Count delete-account screen steps
Brief-version: 2
Branch: claude/delete-counter
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 6 files, 110 lines
Design: none (no visible change; plan is counts only)

## Goal
Count how far people get on /account/settings/delete. Counts only. No visible change at all: same words, same taps.

## What main lacks
- Delete view in AccountSettings.tsx sends delete_view, delete_blocked, delete_hide_instead, delete_tap, delete_done, delete_unknown through trackAuthStep -- grep: delete_hide_instead

## Files
- src/lib/trackAuthStep.ts
- src/pages/AccountSettings.tsx
- tests/fixtures/auth-funnel-contract.sql
- src/lib/__tests__/trackAuthStep.contract.test.ts

## What to build
1. src/lib/trackAuthStep.ts: add steps delete_view, delete_blocked, delete_hide_instead, delete_tap, delete_done, delete_unknown; outcome 'ok'. Update tests/fixtures/auth-funnel-contract.sql and the contract test step count (53 to 59).
2. Delete view in src/pages/AccountSettings.tsx, each at most once per visit: delete_view when the view opens with a signed-in user; delete_blocked when the check or a late answer refuses; delete_hide_instead on "Hide my profile instead"; delete_tap when an enabled confirm runs erase(); delete_done when the outcome is hidden, sent BEFORE sign-out; delete_unknown when no clear answer comes back (B59 path, read src/lib/accountSettings.ts).
3. Never await the send. Test that delete still works when the counter rejects, throws or never settles, and that a signed-out render sends nothing.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: the view sends nothing.
- No signal: the count is dropped; delete behaves as today.
- Reload or Back: a new visit counts again; a re-render does not.
- Second save: once per visit per step.
- Account type: all counted the same.
- Off or not loaded: the database part may not be applied yet; the send is silently ignored and delete works.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
