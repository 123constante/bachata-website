# Brief: raffle role tap, Minimal copy (Website, copy-only change, flag stays off)

Size: 2 files, 60 lines

Repo: 123constante/bachata-website. Base: origin/main (role tap merged in #2868, flag `raffleRoleTap` = VITE_ENABLE_RAFFLE_ROLE_TAP, off). Mockup: https://claude.ai/artifact/BAMGyeSsKNns1BvR2Xm9Pp (Minimal screen 2; copy below is exact).

## Do
File `src/modules/event-page/bento/modals/RaffleEntryDialog.tsx`, the `redesignDone` block, the `flags.raffleRoleTap` section (the `raffle-role-tap` div). Owner chose "Minimal". Result when the flag is ON:
- Heading "You're in!" (unchanged) and the line "We'll WhatsApp you if you win." (the existing sheetOn description; unchanged).
- Role title: `Leader, Follower or Both?` (replaces "One tap: do you dance as a…").
- The same 3 buttons (Leader / Follower / Both) with the same styles and the same `tapRole` behaviour.
- After a tap and a successful save the title reads `Saved: <role>` with the green "Done" chip as now.
- REMOVE: the help line under the buttons in its normal and saved states ("Some nights are for Leaders or Followers..." and "Tapped the wrong one?..."). KEEP the error line `Could not save that. Tap again.` (role="alert") shown only when `roleError`.
- REMOVE the Skip button (`raffle-role-skip`) and the now-unused `roleSkipped` state and its condition in `flags.raffleRoleTap && !(roleSkipped && !roleTapped)`.
- REMOVE the `raffleWinnerHeadsup` paragraph ONLY inside the redesignDone block when `flags.raffleRoleTap` is on (it repeats "We'll WhatsApp you"). With the role tap flag off, behaviour is byte-identical to today.
- Taps still change the role (other button re-taps): keep.
Update the existing tests in the same area for the new copy; add one asserting no skip button and no explainer text with the flag on, and one asserting flag-off output is unchanged.

## Rules
Copy and removal only: no new state, no style changes. No flag switched on. Do not touch `.env` files. Max 5 files. Push, add `[worker-done <ticket>]` to the final commit subject, stop after the push and report. PR body: "Verified" block (Shapes surveyed / Checks run / NOT verified).
