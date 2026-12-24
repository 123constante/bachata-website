# Brief: Raffle screens that say untrue things
Brief-version: 2
Branch: claude/raffle-true-screens
Lane: careful. Repo 123constante/Website. Base origin/main. One PR. Model: opus.
Never merge, approve or apply to production. Stop after the push and report.
Size: 15 files, 800 lines
Design: owner-approved picture (2026-12-24, "build this: with fixes"); exact words below

## Goal
Owner, 2026-12-24: screens must not say untrue things. The truth: a dancer enters once and is in for every night until they win. No night has its own entries. Winners are what a night has.

## What main lacks
- changes: the past night with no winner -- grep: No winner this night

## Files
src/modules/organiser/p3/r4/R4RaffleV2.tsx
src/modules/organiser/p3/r4/R4Raffle.tsx
src/modules/organiser/p3/r4/r4RaffleModel.ts
src/modules/organiser/p3/events/raffle/RaffleSheet.tsx
src/modules/organiser/p3/events/raffle/raffleModel.ts
src/modules/organiser/p3/v2/NightHub.tsx
src/modules/organiser/p3/v2/copy.ts
src/modules/organiser/p3/dash/pastNights.ts
src/modules/organiser/p3/data/eventPage.ts
up to 6 existing or new test files for the above

## What to build
A. Organisers see NO number of people or entries for a raffle night, anywhere. Files under src/modules/organiser/p3: r4/R4RaffleV2.tsx, r4/R4Raffle.tsx, r4/r4RaffleModel.ts (entered, lock title, privacy line, lockedBody), events/raffle/RaffleSheet.tsx (both layouts, including the big number), events/raffle/raffleModel.ts (chipWord, story, confirm, refused texts), v2/NightHub.tsx (pill and tile), v2/copy.ts, dash/pastNights.ts and whatever PastSheets / r4Compare read from it. `entries_count` may still drive logic; it is never shown.
   Coming night, raffle open, no winner: title "Raffle open"; body "Dancers enter once and are in for every night. We pick one winner for this night."; then "Winner: not picked yet"; then "You can close it until we pick a winner." and the existing "Close the raffle" button.
   Tile and pill: "On". Any "someone entered" wording about a lock or refusal becomes wording about a winner ("We have picked a winner, so ..."), keeping the rest of the sentence.
B. Past night: entries_count 0 -> title "No winner this night", body "We did not pick a winner for it. Nothing to do." Above 0 -> "Raffle closed" / "Nothing to do." (a no-show winner and old backfilled rows land here). A winner night keeps its winner screen. Past-list lines: "Raffle closed" where a count was shown; a past night must never say nobody entered or "No raffle ran".
C. Remove the greyed "Pick the winner" button and its help text.
D. Series switch refused with `holds_locked_win`: "A winner has a place on a coming night, so you cannot switch it off. Message us." Other refusals keep the current text.
I. src/modules/organiser/p3/data/eventPage.ts, the "There are raffle entries for DAY" message: "There is a raffle on DAY. You can remove the event after that date." Say in the PR how DAY is chosen by the server reply; change no logic.

Fix the cause in shared copy/model files, not per screen. Update existing tests that pin old words.

## Tests
Unit tests: holds_locked_win text; other refusals unchanged; past night 0 and above 0; no organiser model or screen output contains "entered" or an entry count.

## Do NOT touch
workflows (.github/**), .env*, any database file, any feature flag, supabase types beyond what compiles.

## Six situations
- Signed out: n/a because these are signed-in organiser screens.
- No signal: existing error states stay unchanged.
- Reload or Back: n/a because no state is saved by this change.
- Second save: the switch behaves as today.
- Account type: view-only role unchanged.
- Off or not loaded: loading and off states unchanged.

## Done when
One push; PR body has the checks run, sections "## Verified" and "## Not verified", the per-job CI table; tests green; `npm run typecheck` ratchet and lint pass; screens do not spill sideways at 320 wide; last commit subject ends with the [worker-done ...] marker.
