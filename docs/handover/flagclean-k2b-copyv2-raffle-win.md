# Handover: flag cleanup K2b, raffleWinCopyV2 ON-only in the raffle-win honesty, won and share screens

Branch: `claude/flagclean-k2b-copyv2-raffle-win` (from origin/main `ecc59cf`).
Brief: `docs/briefs/BRIEF-flagclean-k2b-copyv2-raffle-win.md` (on brief branch `brief/flagclean-k2b-copyv2-raffle-win`).

## Done
- `screens/HonestySheet.tsx`: removed `const v2`, the `honesty-hint` paragraph, and `aria-describedby`. The ON path has no hint and no describedby. `flags` import kept (still used by `raffleBeenHereWinner`).
- `screens/WonScreen.tsx`: removed `const v2` and the `flags` import. Ticket is `kicker={false}` with no stub. Removed the OFF bold photo line. Bottom note is the ON text only.
- `share/ShareStep.tsx`: removed `const v2` and the `flags` import. Heading and friends note are ON only. Canvas is always `w-[272px]`. Footer is the ON footer only (WhatsApp, Share, Save image, Show my QR).
- Tests flipped to ON-only: `share/__tests__/shareStepV2.test.tsx` (Proxy toggle and OFF cases removed), `share/__tests__/ShareStep.test.tsx`, `share/__tests__/shareStepFixes.test.tsx`, `__tests__/screens.test.tsx`, `__tests__/winFixesA.test.tsx`, `__tests__/winPolish.test.tsx` (WonScreen/HonestySheet cases only), `__tests__/copyV2Pick.test.tsx` (the HonestySheet lines of `v2 OFF`; Pick and Photo lines left for K2a).
- `tests/e2e/raffle-v3-walk.spec.ts`: share-step assertions ON-only (the spec's other `V2` branches are for Gate and Pick, left for K2a).

## Checks run (tree of this commit, before it was committed)
- `npx vitest run src/modules/raffle-win`: 22 files, 224 tests passed (was 226; the 2 removed were OFF-only share cases).
- `npx tsc --noEmit -p .`: 0 errors.
- `node scripts/check-flag-expiry.mjs`: passed (123 flags).
- `node scripts/check-mojibake.mjs`: no cp1252 corruption.
- `scripts/prepush-check.mjs` does not exist in this repo, so it was not run.

## Not verified
- No browser walk at 390x844 (no dev server or prod-shaped raffle data in this worker). No Supabase shape survey: this change reads no data.
- No Vercel preview URL (the PR preview is built by Vercel after push; not checked here).
- knip not run.
- `npm run lint` not run.

## Left / next steps
- Flag-cleanup K2a (Gate, Pick, Photo: `GateScreen.tsx`, `PickScreen.tsx`, `PhotoStep.tsx` and their tests) is separate. Flag-expiry list and `lib/featureFlags` are untouched here.
- Brief hard rule: file count is above 8 (11 changed files: 3 source, 7 unit tests, 1 e2e spec; plus this handover). Test files had to change because they asserted OFF wording. Flagged in the PR body.
