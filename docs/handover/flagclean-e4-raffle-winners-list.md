# Handover: flag cleanup E4 (raffle winners switches)

Branch: `claude/flagclean-e4-raffle-winners-list` (from origin/main d147750).
Brief: `docs/briefs/BRIEF-flagclean-e4-raffle-winners-list.md` (on `brief/flagclean-e4-raffle-winners-list`).

## Switches removed (all three were ON in production)

- `raffleWinnersWallPage` (`VITE_ENABLE_RAFFLE_WINNERS_WALL_PAGE`)
- `raffleWinnersOneList` (`VITE_ENABLE_RAFFLE_WINNERS_ONE_LIST`)
- `raffleWinnersStrip` (`VITE_ENABLE_RAFFLE_WINNERS_STRIP`)

No other switch was touched. Vercel env vars were not changed (orchestrator removes them after merge).

## Files changed

- `src/lib/featureFlags.ts`: three flag definitions and their comments removed.
- `scripts/flag-expiry.json`: three entries removed.
- `src/components/raffles/RaffleRedesignA.tsx`: `oneList` const removed; the old "This week's winners" block (only shown when `!oneList`, i.e. the OFF path) removed; the wall is always mounted with `medals={{ Item: WinnerItem, Medal: WinnerMedal }}`.
- `src/components/raffles/RaffleWinnersWall.tsx`: header comment only. The `medals`-less card branch is still in the component (not in the brief's named deletions, so left alone; it is now unreachable from the app). Candidate for a follow-up.
- `src/lib/raffleWinnersWall.ts`: header comment only.
- `src/modules/event-page/bento/blocks/RaffleBlock.tsx`: `<WinnersStrip fallback={oldWall} />` always rendered; `oldWall` stays as the fallback. Comment updated.
- Tests: OFF-only cases removed (`flag off` in RaffleWinnersWall.test, `flag off` in RaffleWinnersOneList.test, `flag off` in RaffleBlock.winnersStrip.test); flag setup removed from those files. RaffleRedesignA.test: the top-block and winner-photo tests asserted the removed OFF block and were deleted; the wall is mocked there (no RPC). RaffleBlock.board / .tileSheet / .winnersWall tests: `useWinnersStrip` mocked to no data so they keep testing the fallback wall they were written for.

## Verified

- `npx tsc --noEmit -p .` on the final tree: 0 errors (exit 0).
- `vitest run` on 40 raffle-related test files (tests/ and src/): 709 passed.
- `vitest run` on src/modules/event-page, src/lib, src/components/raffles: 146 files, 2555 passed, 2 skipped.
- `node scripts/check-flag-expiry.mjs`: passed (130 flags).
- `npm run check:mojibake`: no cp1252 corruption.
- `npm run lint`: 6 of 38 links red, all in files this branch does not touch (organiser raffleApi / guestListApi `unknown-write-rpc`, `BachataWeekend.tsx` WallClock String, `organiser-legacy-redirects` e2e list, `check:no-social-word`, `lint:architecture`, `check:rpc-typing`, `check:wallclock-brand`, `check:journey-grid`). `check:flag-expiry` passes. Not re-run on origin/main, so treat as pre-existing until proven otherwise.
- eslint on touched files: 2 `react-hooks/set-state-in-effect` errors in RaffleBlock.tsx (lines ~204 and ~477); the same errors exist on origin/main's copy (untouched code).

## Not verified

- Browser walk at 390x844: not done (look-only change, but the ON path now renders through the same components; no screen walk was run).
- `npm run test:unit` full suite: timed out at the 10-minute tool limit; the affected areas were run file-by-file as listed above.
- `/code-review`: not run.
- PR checks in GitHub: not checked (no PR created by the worker; the bot opens it on push).
- Lint red links on main: not re-run on main to prove they pre-date this branch.
