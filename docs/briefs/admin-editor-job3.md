JOB 3: raffle box, History, Copy this event (Website only).

Brief-version: 2

## What main lacks
- One raffle box in the whole-event view -- grep: RaffleBox
- Admin-only group with History and Copy this event -- grep: setRaffleLock

## Files
- src/modules/organiser/p3/events/raffle/raffleApi.ts
- src/modules/organiser/p3/events/raffle/RaffleParts.tsx
- src/modules/organiser/p3/events/raffle/RaffleBox.tsx (new)
- src/modules/organiser/p3/v2/EditorV2.tsx
- tests beside them
Size: 8 files, 500 lines

GOAL: Admin and owners get one raffle box, an admin-only History read, and a save bar that says 'Saved' (Undo only where an exact inverse exists). Every control calls its real command and shows the server's answer. Plain words. No new features, no new switch.

BRANCH: Website only. A NEW branch from origin/main (never rebase origin/feat/admin-editor; copy named files with git show). Jobs 2A and 2B are merged. Another job is changing v2/DateTools.tsx, DatesSheet.tsx, DateCard.tsx and NightBody.tsx right now: do not touch them. One branch, one PR. No admin-repo change.

FILES:
- EDIT src/modules/organiser/p3/events/raffle/raffleApi.ts: add setRaffleLock(seriesId, locked), calling admin_raffle_series_lock_set_v1 with {p_series_id, p_locked}. Admin only.
- EDIT events/raffle/RaffleParts.tsx: greyed audience text reads 'Set in the raffle list'. Keep the drawn hint line.
- Leave events/raffle/RaffleSheet.tsx as on main (the drawing's whole-event sheet mode is not used).
- NEW events/raffle/RaffleBox.tsx: the one raffle box. WHOLE EVENT ONLY: reuse SeriesSwitchCard, its confirm and raffleModel wording. Lock inside, admin only. A picked date keeps RaffleSheet (NightHub already shows its raffle row): add nothing there. raffle/__tests__/raffleHardStop.test.ts allows setRaffleNight only in RaffleSheet.tsx and raffleApi.ts: it must stay green. Winners = stepper, no typed field. Who-can-win by role and winners count = admin/owner only.
- EDIT v2/EditorV2.tsx: mount RaffleBox in the whole-event view only. EveryBody.tsx is not edited, so name the insertion point in EditorV2 around the EveryBody mount; in the PR say what one-off events get. Gate with existing flags.organiserRaffleLive. The save bar is already correct on main (v2/saveNow.ts, useEventStatus noUndo): change nothing, keep a regression test.
- NEW admin-only group at the end of the editor: History: link the existing chip (EveryBody.tsx around line 110) and the existing read (data/history.ts, screens/useP3History.ts). organiser_series_history_v1 is a change log (last edited); past nights come from workspace dates. Admin reads already work (selfServeApi retries as admin): build nothing for that.
- DO NOT TOUCH: v2/EveryBody.tsx and v2/OneOffBody.tsx (must equal origin/main; check with git diff --quiet against the job base). Jobs 1-2 own TypeTools.tsx, DateTools.tsx, MusicSheet.tsx, DatesSheet.tsx, WhenIsItSheet.tsx, whenModel.ts, datesSheet.css, whenIsIt.css, EventShell.tsx, EventStatusSheets.tsx, useEventStatus.tsx. prototype/ never ships. Festival screens untouched.

SERVER (RPC names; no dispatch kinds in this job; all admit admin):
- organiser_raffle_nights_v1 {p_series_id}: read.
- organiser_raffle_series_set_v1 {p_series_id, p_enabled}: refusal holds_locked_win.
- organiser_raffle_audience_set_v1 {p_series_id, p_audience}: refused for everyone once admin set it. Show greyed text, no control.
- admin_raffle_series_lock_set_v1 {p_series_id, p_locked}: admin only; returns {ok, raffle_locked}.
- organiser_raffle_night_set_v1 {p_occurrence_id, p_enabled}: refusal raffle_locked.
- organiser_raffle_night_role_set_v1 {p_occurrence_id, p_role}: admin or owner.
- organiser_raffle_night_winners_set_v1 {p_occurrence_id, p_count}: RAISES invalid_count, raffle_locked, night_past, below_locked, permission_denied.
- organiser_series_history_v1 {p_series_id, p_limit, p_before}: read.

MESSAGES: raffle_locked = 'Bachata Calendar has locked this raffle. Message us to change it. Nothing was changed.' night_past = 'This event has passed. Nothing was changed.' Admin-locked = 'Unlock the raffle first'. Raised error = show the text after the colon. Network error = 'Not saved. Your choices are still here.'

## Six situations
- Signed out: sign-in prompt; no box data
- No signal: each control shows the network message; chosen winners count kept
- Reload or Back: box re-reads the server; Back returns to the same event
- Second save: control disabled while saving; second tap does nothing
- Account type: admin sees Lock and History; owner sees switches; manager only what the server allows; non-member sees no box
- Off or not loaded: 'Loading the raffle...'; flag off = no box; empty history = 'No history yet.'

TESTS (each must fail if its behaviour breaks):
1. Each setter called once with exact args.
2. Each refusal text shows (raffle_locked, holds_locked_win, below_locked, night_past, invalid_count, view_only, not_authorised).
3. Chosen winners count kept after a raised error.
4. Lock toggle calls setRaffleLock and invalidates raffleNightsQueryKey.
5. Save bar: no Undo when undoPlan is null; no Undo on status moves.
6. Every RaffleBox control maps to a wrapper.
7. Walk, journey 9: signed-out and non-member at a live editor address see sign-in or 'not yours', no box, no admin group.

NOT BUILT (hide, never a button): Featured, Stop advertising, Posts log, Group chat link, Set by hand / Follow the default, Priority, See page link, Put live anyway, Delete for ever, Back to draft, Bring back archived, a new Old editor link (keep job 1's in screens/EventPage.tsx).

COPY THIS EVENT (owner click 2026-12-28, in the admin-only group): makes a new draft copying EVERYTHING promised (venue, times, classes, price, flyer, description, ticket link), using existing commands only; if a field has no command, stop and report. Test: every field sent; second tap makes one copy.

LEDGER: update rows 'Raffle box' and 'Admin only group, History'.

PRE-PUSH: npm run typecheck; npm run lint; npm run check:rpc-typing; npm run check:p3-refusal-reasons; vitest on events/raffle and v2; walk at 390x844 and 320 wide.
Record minutes and redos on this job.
stop after the push and report