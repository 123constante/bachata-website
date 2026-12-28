# Brief: night facts 3b: the organiser editor asks before a venue change and handles the old flyer
Brief-version: 2
Branch: claude/night-facts-editor
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 12 files, about 700 lines
Design: https://claude.ai/artifact/UgKtGiw95vR93JrsJ8scqa (screens S6 and S7; source on branch claude/night-facts-draw at 3c5f6ccd6, folder prototype/night-facts)

## Inventory first
Before coding, write INVENTORY.md in the PR body area (not committed): every S6 and S7 case in prototype/night-facts/main.tsx, and every place in the app that writes a venue or a flyer for a date or series, with a coverage count (X of Y cases built, X of Y writers wired).

## Goal
An organiser cannot change a venue that people hold a place on without seeing the count, and an old flyer is hidden with a clear way to keep or replace it. The owner approved the drawing ("Build this").

## What main lacks
- no holder count or confirm sheet on a venue change -- grep: VenueConfirmSheet
- no "this flyer is right" control -- grep: event_flyer_is_right_v1

## Files
- src/modules/organiser/p3/v2/VenueSheets.tsx (new: the drawing's views/VenueSheets.tsx, moved as is; only the css import path may change)
- src/modules/organiser/p3/v2/venueSheets.css (new: moved byte for byte)
- one new data/hook file under src/modules/organiser/p3/data/ for the two RPCs
- src/modules/organiser/p3/v2/NightBody.tsx
- src/modules/organiser/p3/v2/EveryBody.tsx
- src/modules/organiser/p3/screens/DateSheet.tsx
- src/modules/organiser/p3/v2/AddDateForm.tsx
- src/modules/organiser/p3/r4/R4EditNight.tsx
- src/modules/organiser/p3/model/labels.ts
- src/integrations/supabase/types.ts (the two RPCs only)
- scripts/onboarding-write-doors.json (list event_flyer_is_right_v1 as gated)
- .claude/rules/data-contracts.md (replace retired table names; check the current tables in types.ts)
- the dancer Home going card and its model under src/modules/dancer-app/screens/home/
- tests

## Contract (the RPC is being built at the same time by the admin job; write types and mocks to this)
`organiser_venue_change_check_v1(p_series_id uuid?, p_occurrence_id uuid?, p_venue_id uuid?)` (exactly one of series/date) returns `{ok:true, holders, guest_list, holders_all, own_venue_dates, flyer_url: string|null, flyer_hidden: boolean}`. `p_venue_id` null = only the flyer fields matter. Call it lazily when a venue is picked, and for the flyer card when the date screen opens.
`event_flyer_is_right_v1(p_series_id uuid?, p_occurrence_id uuid?)` is already live (admin migration 20270328100455).

## What to build
1. Every venue writer above: after a venue is picked and before the save, call the check. `holders` + `guest_list` = 0: save as today, no sheet. Otherwise VenueConfirmSheet (states counting / known / failed). Failed or function missing: nothing is saved, the picked venue is kept, Try again. Never save on an unknown count. A draft series has no holders but still goes through the same step.
2. Every-week change (EveryBody, and any every-week scope in R4EditNight): EveryWeekSheet when `own_venue_dates` > 0 or people exist. Ticking "Move those N dates too" also clears the venue and city override on those dates, using the existing command path, with Undo restoring them. If no existing command can do that safely, stop and say so in the PR; do not invent a server write.
3. After a saved venue change, if the flyer was not changed with it and the check says `flyer_hidden`: OldFlyerSheet (add new flyer = the existing flyer picker; This flyer is right; Not now). Upload failure keeps the venue change and shows the failed state.
4. While hidden, FlyerHiddenCard on the organiser's date screen with both answers.
5. NightBody (about line 409): a repeating event with no usual flyer must not silently make one night's flyer the usual flyer. The night's flyer stays on the night. One-off events keep today's behaviour.
6. MOVE_PEOPLE_COPY in model/labels.ts: include raffle winners (`raffle_wins`, admin migration 20270328100535) in the date-move counts and words, following the existing wording pattern.
7. Home going card (P815): show the held date's venue address and, when the date has its own title, the usual event name small under it, the same way PR #3828 does on the nights list and ticket card. Reuse that code.

Compact layout, explicit px for tap targets, HTML entities for punctuation in JSX.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx, src/components/ui/dialog.tsx, src/modules/organiser/shared/VenueAddSheet.tsx, src/modules/organiser/p3/v2/VenueFind.tsx and VenueFlow.tsx (another job holds them), supabase/**, migrations, workflows, .env*.

## Six situations (build and test each; the reviewer ticks each)
- Signed out: the editor gate already covers it; the check RPC error shows the failed state.
- No signal: failed state, nothing saved, picked venue kept, Try again.
- Reload or Back: sheet closes, nothing saved.
- Second save: a double tap on "Change the venue" sends one save; one change = one mail (server job).
- Account type: organiser owner/manager and admin see the same step.
- Off or not loaded: no switch. Function missing on the server = failed state, never a blind save. No flyer card until the check has answered.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:), with S6 and S7 screenshots at 390x844 beside the drawing and no sideways spill at 320; tests green, run new tests for bug items against unfixed code first; new component test files call afterEach(cleanup); every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Do not run `gh api` (it hangs on a prompt); read this brief with git fetch + git show.
