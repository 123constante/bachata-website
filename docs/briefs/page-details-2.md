# Brief: organiser "details missing" prompt, release 1, job 2 of 2 (review fixes, then dashboard row)
Brief-version: 2
Branch: claude/page-details-build
Lane: careful, Opus. Repo 123constante/bachata-website. Same branch and same PR #3559 (job 1 is on it, head 8faf23a2e).
Size: 9 files, 450 lines
Design: https://claude.ai/artifact/DhYyziN7KhtMcZxvw2XcEs (owner said "Build this" 2026-12-22). Source and spec: branch claude/page-details, folder prototype/page-details/.

## Inventory first
Read prototype/page-details/INVENTORY.md and CHECKLIST.md. Update the coverage count in the PR body ("Done when" out of 10, rules 12-25).

## Goal
Fix what the independent review blocked on, then add the dashboard row "N details missing" and make the event name on the dashboard open that event.

## What main lacks
- extends: a failed one-tap Save that keeps both the old unsaved draft and the typed text. -- src/modules/organiser/edit-in-place/EditInPlaceLayer.tsx
- extends: a way out of a save that never answers. -- src/modules/organiser/edit-in-place/FieldSheet.tsx
- extends: the dashboard row for missing page details. -- src/modules/organiser/p3/r4/DetailsRow.tsx
- extends: an event name on the home that opens the event. -- src/modules/organiser/p3/r4/R4HomeMatch.tsx

## Files
- src/modules/organiser/edit-in-place/EditInPlaceLayer.tsx
- src/modules/organiser/edit-in-place/FieldSheet.tsx
- src/modules/organiser/edit-in-place/draftModel.ts
- src/modules/organiser/p3/r4/R4Home.tsx
- src/modules/organiser/p3/r4/R4HomeV2.tsx
- src/modules/organiser/p3/r4/R4HomeMatch.tsx
- src/modules/organiser/p3/r4/DetailsRow.tsx (new)
Tests next to these are allowed. Another file is allowed only if the work cannot be done without it; say why in the PR body.

## Part A: review fixes (first commit)
A1 HIGH (checked in code). saveOne in EditInPlaceLayer deletes the field's unsaved bar draft (and its localStorage copy) BEFORE the server call and never restores it, so a refused or offline save destroys what was typed earlier. Delete the draft only after outcome 'saved' or 'nothing', or restore it on failure. Keep the rule that a one-tap Save never makes the screen jump to "Saved". Test: failed save over an existing draft keeps the draft (field, localStorage, save bar).
A2 MEDIUM (reported, confirm first). While saving, Cancel, Escape and the overlay are off and neither the save RPC nor the socials read has a timeout, so a stalled request leaves "Saving..." for ever. Add a timeout that returns the existing network message with the typed text kept. Test with a promise that never settles.
A3 MEDIUM. Text typed in a card sheet lives only in memory (typedRef). Keep it across reload and Back the same way drafts are kept, and clear it after a successful save. It must not appear on the save bar. Test.
A4 LOW (reported, confirm first). Outcome 'nothing' sends no request but shows "Saved at HH:MM". Do not claim a save that did not happen. Test.
If you find A2 or A4 is not real, say so in the PR body with the code line that proves it.

## Part B: dashboard row
    git fetch origin claude/page-details
    git show origin/claude/page-details:prototype/page-details/DetailsRow.tsx
Move it to p3/r4/DetailsRow.tsx (keep markup, sizes, colours, words; import Meter and pageDetails from edit-in-place). Build from prototype/page-details/spec/dashboard-row.json and .png. The garbled characters in that PNG are a fault of the spec tool, not the design.
- Place: directly below the hero card, outside "More", on all three homes (R4Home classic, R4HomeV2, R4HomeMatch). Classic home has no hero card: below the main button.
- One prompt at a time: the row shows only when neither the "N things left" banner nor "N answers left" shows.
- Data: organiser_home_v1 has no year, website or about. Read the organiser the dashboard is showing with fetchOwnOrganiserEntity under ownOrganiserEntityQueryKey (one-tap Save already refreshes that key; the query function must return the same shape useOwnPage expects under it, else use your own key and refresh it too).
- Draw nothing while loading, on a failed read, for door or viewer roles, for a page that is not public (draft, pending, archived, rejected), when nothing is missing, or when only Website is missing.
- Tap: go to /organisers/(slug or id the app already uses)#complete-your-page. Job 1 put that anchor and the late scroll in EditInPlaceLayer.
- Keep every control the three homes have today.

## Part C: the event name opens the event
Owner pick 2026-12-22: the next-event name on the dashboard is tappable, with a small arrow, and opens that event (P3_PATHS.event(seriesId), the path "Open this event" already uses). In R4HomeMatch the name is inside the kicker line or is the big title, depending on the hero; in R4HomeV2 it is in the kicker; the classic home already has an "Open this event" row, so change nothing there unless the name is shown without it. Tap height at least 44 px. No other restyle.

## Tests required
- Part A tests above; all job 1 tests stay green.
- Row: shows with 0, 1 and many events; count and names; hidden for each case in Part B; a save lowers the count without reload; tap goes to the anchor.
- Event name opens the right event on each home that shows it.
- Walk at 390x844 and 320 wide with no sideways spill.

## Prototype checklist
- [ ] Dashboard row "N details missing" with names and the bar: opens the card
- [ ] Row with one missing: "1 detail missing"
- [ ] Row hidden: all filled, only Website missing, things or answers left, door or viewer
- [ ] Event name with arrow: opens that event
- [ ] Failed Save: error box, typed text kept, old draft kept
End the PR body with a tap table (button | destination | prototype/OLD). Any OLD row = not done.

## Do NOT touch
EventCalendar.tsx, calendar/**, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, workflows, scripts/**, .env*. No feature flag, no database change. Do not restyle shared parts in edit-in-place.

## Done when
One push; PR #3559 body updated (handover section) with "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run, including lint chain, integrity and e2e, and the per-job table is in the handover; last commit subject ends with the [worker-done ...] marker.
