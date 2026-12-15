# Handover: flag cleanup E1 — remove the `raffleRedesign` switch

Branch: `claude/flagclean-e1-raffle-redesign` (brief: `docs/briefs/BRIEF-flagclean-e1-raffle-redesign.md` on `brief/flagclean-e1-raffle-redesign`).

## Done
- `src/lib/featureFlags.ts`: removed the `raffleRedesign` key (`VITE_ENABLE_RAFFLE_REDESIGN`).
- `src/pages/Raffles.tsx`: `Raffles` is now `flags.raffleV2 ? <RaffleRedesignA /> : <RafflesLegacy />`. Deleted `RafflesBoard` (its only importer was the OFF branch) and the imports only it used.
- `src/components/AppChrome.tsx`: footer suppression on `/raffles` is now `flags.raffleV2 && /^\/raffles\/?$/`.
- `src/hooks/__tests__/useRaffleBoard.test.ts`: pinned regex updated to the new ternary; `Raffles.tsx` removed from the hook consumer list (it no longer imports the hook).
- `scripts/flag-expiry.json`: removed `"raffleRedesign"` from the grandfathered list.
- `src/pages/__tests__/Raffles.board.test.tsx`: deleted (every test in it covered the OFF board).

## Skipped / left over (deliberately)
- `src/pages/Raffles.css`: the `.rp-board`, `.rp-bh1`, `.rp-bh`, `.rp-bc*`, `.rp-bsec`, `.rp-brow`, `.rp-benter*` rules are now unused by TS. Left in place to keep the diff inside the brief's size cap. Follow-up candidate.
- `src/components/raffles/RaffleRedesignA.tsx` line 3: header comment still names `flags.raffleRedesign`. Comment only; left to avoid a 7th file.
- `src/lib/__tests__/raffleBoardFixtures` (`BOARD_SHAPES`): only the deleted board test imported it, check whether anything else still does before removing.
- Vercel env var `VITE_ENABLE_RAFFLE_REDESIGN`: NOT touched (orchestrator removes it after merge).

## Checks
- `npm run typecheck`: no errors reported (tsc output empty). Run on the commit before the test-fix commit and after it.
- `npx vitest run` on raffle/pages/navV3 areas: before the test-fix, 1 failure (hook consumer list, now fixed); `useRaffleBoard.test.ts` re-run: 3/3 pass.
- `node scripts/check-flag-expiry.mjs`: passed (136 flags).
- `npm run check:mojibake`: clean.
- `npm run lint`: fails on 6 check groups (unknown-write-rpc x3 in organiser p3, journey-grid dp.legacy-account-link, WallClock/Instant, and a dangling e2e ref). An identical set fails on `origin/main` (checked in a clean worktree), so these are pre-existing and not caused by this change.

## Not verified
- Browser walk at 390x844 not done (ON path renders from unchanged code; OFF path is removed).
- Full `npm run pre-ship` not run.
- `scripts/prepush-check.mjs` does not exist in this repo; PR body label lines not checked by script.
- The hook-blocked `npx tsc --noEmit -p .` was not used (its tsconfig has `files: []`); the project typecheck script was used instead.
- Production flag value `VITE_ENABLE_RAFFLE_REDESIGN=true` taken from the brief, not re-read from Vercel.
