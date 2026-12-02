# BRIEF: raffle winner copy trim 2b (keep the tick nudge when the lock hint is gone)

Brief-version: 2

Repo: Website. Branch: claude/raffle-win-copy-2 (EXISTING, PR #2738 is open on it). Add ONE commit on top and push to the same branch. No new PR. No rebase, no force-push.
Size: 2 files, 30 lines max. Rides raffleWinCopyV2 (off).
Design: owner journey page https://claude.ai/artifact/3cp8oS1BPTCPEG2cLKsVnU (lock hint removed; the tick check must still tell people to tick).
Worker rule: NEVER run `gh api`. Read this brief with `git fetch origin brief/raffle-win-copy-2b && git show FETCH_HEAD:docs/briefs/BRIEF-raffle-win-copy-2b.md`.
Start: `git fetch origin claude/raffle-win-copy-2 && git checkout -B claude/raffle-win-copy-2 origin/claude/raffle-win-copy-2`.

## Files
- src/modules/raffle-win/screens/HonestySheet.tsx
- src/modules/raffle-win/__tests__/copyV2Pick.test.tsx (new)

## What main lacks
- With raffleWinCopyV2 on and raffleWinFixes off, tapping Confirm unticked shows no message at all, because the red hint was the only nudge and it is now hidden. -- grep: (fixes || v2)

## Change
In HonestySheet.tsx change `const warn = fixes && nudge && !ticked;` to `const warn = (fixes || v2) && nudge && !ticked;` (move the `const v2` line above it if needed). Everything else unchanged; flag off stays byte-identical.
Test: in copyV2Pick.test.tsx the test "v2 ON keeps the nudge when confirm is attempted unticked" must now expect `honesty-nudge` to be present for BOTH values of raffleWinFixes (replace `toBe(fixes)` with `toBe(true)`), and assert its text is "Tick the box to confirm.". No other test edits.

## Done when
`npm run test:unit -- src/modules/raffle-win` and typecheck green. Put "Verified on real data" and "Not verified (flag off in prod, no browser walk yet)" in the commit message; no PR body edit.
