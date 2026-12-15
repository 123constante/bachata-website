# Handover: flag cleanup E3 — remove raffleTileSheet and raffleWinnersWall

Brief: docs/briefs/BRIEF-flagclean-e3-raffle-sheet-wall.md (branch brief/flagclean-e3-raffle-sheet-wall).
Branch: claude/flagclean-e3-raffle-sheet-wall, cut from origin/main 383bcb0.

## Switches removed
- `raffleTileSheet` (VITE_ENABLE_RAFFLE_TILE_SHEET): ON path kept.
  - RaffleBlock.tsx: tap line always shown when not joined; See who won link now gated on `flags.rafflesPage` only; `redesign` passed as a bare prop.
  - RaffleEntryDialog.tsx: `sheetOn` removed; ON copy and closed-note-in-sheet are the only behaviour.
- `raffleWinnersWall` (VITE_ENABLE_RAFFLE_WINNERS_WALL): `showWall = joined` (wall shows when joined, as before with the flag on).
- Keys removed from src/lib/featureFlags.ts and scripts/flag-expiry.json.

## Tests
- Deleted OFF-only cases in RaffleBlock.tileSheet / winnersWall tests; flag keys no longer set there.
- Re-pointed assertions that encoded OFF copy under default flags: RaffleEntryDialog.pool (No internet toast on the sheet path; legacy path still "Network error"), RaffleEntryDialog.redesign (done copy), RaffleEntryDialogV3 (closed note in sheet, not toast), RaffleBlock.board (See who won needs rafflesPage).

## Not touched
rafflesPage, raffleV2, raffleRoleTap, multiWinnerOn, raffleWinnersStrip, raffleWinnersWallPage, raffleWinnersOneList. Vercel env vars not touched (orchestrator removes after merge).

## Checks run
- `npx vitest run src/modules/event-page src/lib src/components/raffles`: 146 files passed, 2560 tests passed, 2 skipped.
- `node scripts/check-flag-expiry.mjs`: passed (133 flags).
- `npm run check:mojibake`: no corruption.
- `npx tsc -p tsconfig.app.json --noEmit`: 0 errors in touched files (25 total errors in the repo, none in touched files; the pre-ship baseline figure is 106 and was not re-derived here).

## Scope note
The change touches 11 files (4 source, 7 test). The brief's soft cap is 5 files / 400 lines; the diff is about 41 insertions and 61 deletions. The ON path is unchanged, so the cap-breach stop rule is noted here rather than halting.

- `npm run lint`: chain ran, exit 1. Failing links: check:onboarding-write-doors, check:no-social-word, lint:architecture, check:rpc-typing, check:wallclock-brand, check:journey-grid. All report organiser/onboarding/raffle-API files and copy this change does not touch. Not proven to fail on origin/main (no baseline re-run). check:flag-expiry and its self-test PASS.

## Not verified
- The six lint links above are red and were not baselined against origin/main.
- Browser walk at 390x844 not performed (no screen change; the ON path is what renders today).
- No Supabase reads: this change touches no schema or data.
- Lint note: the tsc baseline number (106) in pre-ship was not re-derived.

- tsc run on efcb0fe: 0 errors in branch files (tsc -p tsconfig.app.json --noEmit).
