# Handover: flag cleanup I1b (raffleWinFixes / raffleWinFixes2 in ShareStep, StatusScreen, WonScreen)

Brief: `docs/briefs/BRIEF-flagclean-i1b-raffle-fixes-screens.md` (on `brief/flagclean-i1b-raffle-fixes-screens`).

## Source files (ON path only, OFF branches deleted)
- `src/modules/raffle-win/share/ShareStep.tsx`: `fixes` const removed (always true). The "Skip, show my QR" footer (the old `fixes ? ... : ...` fallback) is deleted; the Show-my-QR footer is now the non-v2 footer. Share-failed line, the saved-in-dashboard note are unconditional. v2 branches unchanged.
- `src/modules/raffle-win/screens/StatusScreen.tsx`: `fix`/`fx` treated as true. Removed the `!fix && raffleWinPolish` mailto block, `quiet` const, `flags` and `ACCOUNT_CONTACT_EMAIL` imports. Comments that named the flags reworded. Rendered ON output unchanged.
- `src/modules/raffle-win/screens/WonScreen.tsx`: removed the "You are signed in, so no WhatsApp needed." paragraph (OFF-only). `flags` import kept (`raffleWinPolish`, `raffleWinCopyV2` still read).

Not touched: `src/lib/featureFlags.ts`, `scripts/flag-expiry.json`, anything under `src/modules/dancer-app/`, Vercel env.

## Test files edited (OFF-output cases deleted or flipped to ON output; ON assertions kept)
- `src/modules/raffle-win/__tests__/expiry.test.tsx`: ended-screen link name now "Message us".
- `src/modules/raffle-win/__tests__/screens.test.tsx`: WonScreen signed-in line now asserted absent; StatusScreen table: cancel row removed (ON = dead end), other copy "Message us".
- `src/modules/raffle-win/__tests__/winFixesB.test.tsx`: deleted the three OFF cases (mailto, old cancel copy, won pill); kept photo-step OFF case (PhotoStep not in scope).
- `src/modules/raffle-win/__tests__/winPolish.test.tsx`: won/v2 signed-in line flipped to absent; status other uses WhatsApp; cancel removed from it.each; mailto test became WhatsApp test.
- `src/modules/raffle-win/share/__tests__/shareStepFixes.test.tsx`: deleted two flag-OFF cases (ON cases kept).
- `src/modules/raffle-win/share/__tests__/shareStepV2.test.tsx`: OFF labels expectation now the fixes footer.
- `src/modules/raffle-win/share/__tests__/ShareStep.test.tsx`: "Skip" case now "Show my QR".
- `src/pages/__tests__/RaffleWin.test.tsx`: cancel status row copy is the dead-end heading (`’` escape).
- `tests/e2e/raffle-v3-walk.spec.ts`: share-show-qr always; signed-in line asserted absent; cancel and other copy updated.

## Results (commit on branch head)
- `npx vitest run src/modules/raffle-win src/pages/__tests__/RaffleWin.test.tsx`: 23 files, 246 tests, all pass.
- `node scripts/check-flag-expiry.mjs`: passed (126 flags).
- `npx tsc --noEmit -p .`: exit 0, 0 errors.
- `npx eslint` on the three source files: exit 0.
- `npm run check:mojibake`: no corruption.
- No file under `src/modules/dancer-app/` in the diff.

## Not verified / needs owner
- **Red test in dancer-app (cannot edit under the brief):** `src/modules/dancer-app/screens/home/__tests__/raffleWinFixes2.test.tsx` has two OFF cases that now fail by design: `status pages > off: today` and `status page look > off: classes unchanged, no inline look`. The brief forbids touching `src/modules/dancer-app/`, so these need a follow-up dancer-app PR (delete them) or an owner decision. Also `status pages > on` passes.
- Scope count: 12 files changed (3 source + 9 test/e2e). The brief's cap is 8 files / 400 lines; the tests were edited on top of the 3 source files as the brief allows. Shortstat: see PR body.
- Browser walk at 390x844 not run (brief is look-only; the ON render was kept by construction, not walked).
- Full `npm run test:unit` not run; only the raffle-win and raffle-page/home suites above.
