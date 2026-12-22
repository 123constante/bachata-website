# Brief: Make it live again: pick which events come back
Brief-version: 2
Branch: claude/cancelled-night
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 7 files, about 450 lines
Design: https://claude.ai/artifact/43kTouJuGX56rwjd78wrmo (approved and frozen; source and exact spec are on this branch under prototype/cancelled-night)

## Goal
Bug: "Make it live again" silently brings back a night the organiser had cancelled on its own earlier. The organiser must pick which events come back. No database change, no switch.

## What main lacks
- no pick list when bringing a cancelled run back -- grep: LiveAgainSheet

## Files
- src/modules/organiser/p3/v2/EveryBody.tsx
- src/modules/organiser/p3/v2/saveNow.ts
- src/modules/organiser/p3/v2/copy.ts
- src/modules/organiser/p3/v2/eventStatusModel.ts
- src/modules/organiser/p3/v2/LiveAgainSheet.tsx (new)
- src/modules/organiser/p3/v2/liveAgainSheet.css (new)
- src/modules/organiser/p3/v2/__tests__/liveAgain.test.tsx (new)

## What to build
0. No separate INVENTORY file: the inventory and its coverage are points 1-9 plus the 14 cases under prototype/cancelled-night/spec/page (png + json per case). Report cases covered / 14 at the end.
Read prototype/cancelled-night/page.html and every spec png first. Screen words, sizes, order and states match it exactly, built from the real P3 parts (Sheet from screens/Sheet.tsx, .p3-checks / .p3-check, p3 buttons, the existing toast). The case picker and fake data in the mockup are not part of the app.
1. Write the failing test first (an unticked date stays cancelled: no command is sent for it) and run it against the unfixed code.
2. Scope: only the path in EveryBody `liveAgain` that un-cancels coming nights. Ended run, paused, series cancelled, one-off and single-date paths are unchanged.
3. Exactly one coming cancelled date: no list, returns at once (as today). Two or more: the sheet "Which events?", all ticked, each row = date + that date's own cancel reason. Reasons come from fetchDateDetail per date with dateDetailQueryKey (up to 53). While any read is pending the button is disabled "Reading reasons…". A failed read shows "Reason could not be read", saving stays allowed. No reason: "No reason given". Tick all / Untick all. 0 ticked: disabled, "Tick at least one event." Close and scrim save nothing.
4. While saving: button "Saving…", ticks, Tick all, Close and scrim locked (Sheet `locked`), a double tap sends once. Also for the one-date path: one send only.
5. Undo re-cancels ONLY the returned dates, each with ITS OWN reason (today one reason is used for all). Offer NO Undo at all when any returned date had no reason or an unread / not yet loaded reason (server refuses a cancel without a current label), or when this save follows a part-way save.
6. Undo failure for this action shows "Could not undo. Check your dates." (option on saveNow; other callers keep their text).
7. Save stops part-way: the sheet stays open although the run now reads Live, lists only the dates still cancelled (refetched versions), and shows the mockup's words ("events", not "nights", for brought back only; cancel wording unchanged). Retry must send the correct versions: check how useV2Save keeps a failed run's idempotency keys and prove the retry of the rest works in a test on the real component. A save that fails with nothing landed keeps the sheet and ticks, error in the sheet ("Not saved. Try again." fallback). One-date failure shows the error under the card as today.
8. Rows come only from coming cancelled dates (today counts, past never). With 53 rows the button stays reachable at 390x844 (sticky foot) and nothing spills sideways at 320.
9. JSX text uses HTML entities, not raw Unicode. Tap targets in px (html font-size is small on phones). Bringing back sends no message to dancers.
10. Tests in liveAgain.test.tsx on the real EveryBody: every point 3-7, including one-date, mixed reasons Undo, no-reason no Undo, part-way then retry. Existing tests that cover "Make it live again" must stay green (grep __tests__ and tests/e2e/organiser-editor-v2.spec.ts); if one must change outside the Files list, say so in the PR body.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, prototype/**, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
Prod shapes (read 2026-12-22): 42 cancelled coming dates, 36 with no reason, 0 with a no longer offered reason, max 53 coming dates in one series.
