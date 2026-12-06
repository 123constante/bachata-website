# Brief: been-here-before worker 3b, winner question screen (Website, switch off)

Repo: bachata-website. Branch: claude/been-here-w3b-winner-question (from origin/main; the local checkout is stale and detached, `git fetch origin` first and verify every filename on origin/main). Design: the winner prototype https://claude.ai/artifact/7ky5yc253mLcUDkqPPDawG , clone it literally (copy, sizes, colours, motion). If a value cannot be built as drawn, stop and say so.
Size: 5 files, about 300 lines: src/modules/raffle-win/model.ts, src/modules/raffle-win/screens/HonestySheet.tsx (plus a new BeenBeforeTickList.tsx beside it), src/pages/RaffleWin.tsx, src/lib/featureFlags.ts, and tests (extend src/pages/__tests__/RaffleWin.beenTo.test.tsx; add a model test). Handover doc docs/handover/been-here-w3b-winner-question.md.

Depends on admin PR (3a) which adds RPC `raffle_win_been_before_v1(p_win_id uuid, p_occurrence_id uuid, p_organiser_ids uuid[] default null) -> jsonb`. Contract (call it through the same `rpcLoose` as `raffle_win_lock_v2`):
- ok: `{ok:true, win_id, marked:[{organiser_id,name}], added:[uuid]}`.
- refused: `{ok:false, reason}` with reason one of not_found, not_claimable, no_organisers, organisers_required (this one also carries `organisers:[{organiser_id,name}]`), bad_organisers, night_not_open, no_phone.
The RPC may not be applied when you test: mock it. Never call it when the switch is off.

## Switch
New flag `raffleBeenHereWinner` in featureFlags.ts, env `VITE_ENABLE_RAFFLE_BEEN_HERE_WINNER === 'true'`, default off, with a comment like its neighbours. Switch OFF: both the sheet and the page behave EXACTLY as today (existing tests must pass untouched; add one test that proves the off path renders the old tick sheet).

## Switch ON, when the night needs the honesty answer (needsTick !== false)
HonestySheet becomes the question screen: heading "Is this your first time at a {organiserName} event?" (no organiser name: the heading is exactly "Been to this event before?", the owner's decided wording), one line "This night is only for new people.", two buttons "Yes, first time" and "No, I've been before": same colour and size, neither pre-selected, no tick box, no small print. "Back to dates" is a text link (returns to the pick step with her chosen night kept; saves nothing).
- "Yes, first time": exactly today's confirm path with p_never_been true (lock RPC, QR, share step). Today the tick is required; here the tap IS the answer. Keep the refusal handling (honesty_required then re-show the sheet, spot_taken, etc.) unchanged.
- "No, I've been before": call the new RPC with the night. Result:
  - ok: nothing is locked, no QR. Remove that night from her list (reuse `applyRefusal` / the `already_been_to_event` silent path), show a one-line "Thanks, pick another night." on the pick step (use the banner text slot), go to 'pick', or to 'none' if no nights are left. Her win stays contacted.
  - organisers_required: show the tick list "Which have you been to?" built from `organisers`, none pre-ticked, "Done" disabled until one is ticked, "Back to dates" saves nothing. Done calls the RPC again with the ticked ids.
  - not_claimable / not_found: existing 'cancel' screen path (win released meanwhile). night_not_open / bad_organisers: drop the night, back to pick with the existing night-not-open banner.
  - error / thrown: stay on the sheet, line "Couldn't save, try again", both buttons stay usable (her tap is never lost).
- Both buttons show a busy state while a call runs; ignore taps while busy (one call only).
- Sign-in detour: the existing raffle_win_from_auth return must reopen this sheet with her night kept (check what it does today; do not regress it).
- A night with needsTick === false still goes straight to lock, no question (as today).

## Checks
Tests for: switch off old sheet; first time -> lock called with p_never_been true, no mark RPC; been before, one organiser -> mark RPC called with null ids, night removed, pick step with the thanks line, win not locked; two organisers -> tick list, Done disabled until a tick, Done sends only ticked ids; Back from the tick list sends nothing; RPC error keeps both buttons and shows the retry line; double tap sends one call; no nights left -> none step. `npx tsc --noEmit`, `npx vitest run src/pages src/modules/raffle-win`, `npm run lint` if it exists; report counts. Screens at 390x844: describe what you could not check. Push once. End the final commit subject with the worker-done ticket marker you are given. Stop after the push and report.
