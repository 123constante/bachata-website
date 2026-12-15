# Handover: flag cleanup E2 — remove `raffleWinnerHeadsup` switch

Branch: `claude/flagclean-e2-raffle-headsup` (from origin/main a7c770a)
Code commit: 6697f85

## Files changed (5)
- `src/modules/event-page/bento/modals/RaffleEntryDialog.tsx` — the five
  `flags.raffleWinnerHeadsup` guards removed; the heads-up line now always
  renders. The done-screen guard is now `!flags.raffleRoleTap` (other switch kept).
- `src/lib/featureFlags.ts` — `raffleWinnerHeadsup` key removed.
- `scripts/flag-expiry.json` — `"raffleWinnerHeadsup"` entry removed.
- `.../__tests__/RaffleEntryDialog.headsup.test.tsx` — `describe.each([true,false])`
  collapsed to the ON case; flag mock/reset removed.
- `.../__tests__/RaffleEntryDialog.roletap.test.tsx` — flag set/reset removed
  from three tests (behaviour asserted unchanged).

Not touched: `.env.example` (no entry for this flag). Vercel env var
`VITE_ENABLE_RAFFLE_WINNER_HEADSUP` is NOT removed here — orchestrator does that after merge.

## Checks
- `npx vitest run src/modules/event-page/bento/modals`: 6 files, 50 tests passed.
- `npx tsc --noEmit -p .`: 0 errors (run on the code commit 6697f85).
- `node scripts/check-flag-expiry.mjs`: passed (135 flags).
- `npm run check:mojibake`: passed.
- `npm run lint`: FAILS, but on checks unrelated to these files:
  `unknown-write-rpc` (organiser raffle/guest-list RPC names), `check:no-social-word`,
  `lint:architecture`, `check:rpc-typing` (organiser raffle/test files),
  `check:wallclock-brand`, `check:journey-grid` (`dp.legacy-account-link`).
  None of the five touched files is named in the failures. I did NOT confirm they
  also fail on origin/main (no worktree run).
- `scripts/prepush-check.mjs` does not exist in this repo; not run.

## Not verified
- Browser walk at 390x844 and prod-data shape survey: not done (ON path is unchanged
  rendering; the flag is ON in prod per the brief).
- `npm run pre-ship`: not run.
- Lint chain above: failing checks not proven pre-existing on main.

## Next steps (orchestrator)
- Review and merge the PR.
- Remove `VITE_ENABLE_RAFFLE_WINNER_HEADSUP` from Vercel env after merge.
