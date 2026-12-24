# Brief: Raffle entry: dancers are told the truth
Brief-version: 2
Branch: claude/raffle-true-dancer
Lane: careful. Repo 123constante/Website. Base origin/main. One PR. Model: opus.
Never merge, approve or apply to production. Stop after the push and report.
Size: 8 files, 400 lines
Design: owner-approved picture (2026-12-24, "build this: with fixes"); exact words below

## Goal
Owner, 2026-12-24: screens must not say untrue things. The truth: a dancer enters once and is in for every night until they win. No night has its own entries. Winners are what a night has.

## What main lacks
- changes: the dialog handling the per-number limit -- grep: rate_limited_number
- changes: the dialog handling a failed number that is already in -- grep: wa_failed

## Server replies (from the admin PR on branch claude/raffle-true-screens-db; that PR merges first)
`raffle_join_pool_v1`: already-in replies gain `wa_failed` (boolean). The per-number limit returns reason `rate_limited_number`; the address limit keeps `rate_limited`. Code must also work when `wa_failed` is absent (treat as false).

## Files
src/modules/event-page/bento/modals/RaffleEntryDialog.tsx
src/modules/event-page/bento/blocks/RaffleBlock.tsx
src/components/raffles/RaffleRedesignA.tsx
src/lib/raffleSession.ts
up to 4 existing or new test files for the above

## What to build
E. Entry dialog (src/modules/event-page/bento/modals/RaffleEntryDialog.tsx), pool path: `already_in` with `wa_failed` true shows the existing "cannot reach" form (setWaFailed), typed number kept, not "You're in". `wa_failed` false or absent keeps "You're in!".
F. src/components/raffles/RaffleRedesignA.tsx footer: "Free. Enter once and you're in every night until you win. We only use your number to message winners." Address limit (`rate_limited`): "Too many entries on this wifi. Use mobile data, or try again in an hour."
G. "Joined" is saved on the phone only once WhatsApp is verified, sent-unconfirmed or skipped, or for an already-in reply with `wa_failed` false. Never for failed. A failed reply also calls clearRafflePoolJoined (src/lib/raffleSession.ts). Cover every caller of markRafflePoolJoined: the dialog, RaffleBlock.tsx, RaffleRedesignA.tsx. Closing the dialog while confirming keeps today's behaviour.
H. `rate_limited_number`: "Too many tries with this number. Try again in 15 minutes."

Fix the cause in shared copy/model files, not per screen. Update existing tests that pin old words.

## Tests
Unit tests: failed number re-entered shows "cannot reach", leaves joined unsaved and input kept; working number re-entered shows "You're in"; absent wa_failed; both limit texts.

## Do NOT touch
workflows (.github/**), .env*, any database file, any feature flag, supabase types beyond what compiles.

## Six situations
- Signed out: dancers enter signed out; dialog tests run signed out.
- No signal: existing "No internet" message stays, number kept.
- Reload or Back: after a failed number and reload, the /raffles page and event page still offer Enter (test the joined flag).
- Second save: same number again is the already-in case (tested both ways).
- Account type: organiser view-only role unchanged; dancers same for all.
- Off or not loaded: the old server without `wa_failed` behaves as today (tested).

## Done when
One push; PR body has the checks run, sections "## Verified" and "## Not verified", the per-job CI table; tests green; `npm run typecheck` ratchet and lint pass; screens do not spill sideways at 320 wide; last commit subject ends with the [worker-done ...] marker.
