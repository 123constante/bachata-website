# Handover: flag cleanup H1b, remove `raffleWinPolish` from StatusScreen and WonScreen

Brief: `docs/briefs/BRIEF-flagclean-h1b-raffle-polish-screens.md` (branch `brief/flagclean-h1b-raffle-polish-screens`).
Base: `origin/main` @ e01227e (after #3295, which removed the key from EventCard and GateScreen).

## Files changed (8, within the 8-file cap; about 26 changed lines)

Source (4):
- `src/modules/raffle-win/screens/StatusScreen.tsx`: dropped `&& flags.raffleWinPolish` from the "Message the organiser" mailto condition. The condition is now `!fix && (kind === 'other' || kind === 'cancel')`. `flags` stays imported (still used for `raffleWinFixes` and `raffleWinFixes2`).
- `src/modules/raffle-win/screens/WonScreen.tsx`: removed `const polish`. The polished branch is now the only one: the photo line renders when `!v2`, and the copy is "Winners' photo and first name are shown on the site." when not v2. The `flags` import stays (still used for `raffleWinCopyV2` and `raffleWinFixes`).
- `src/lib/featureFlags.ts`: deleted the `raffleWinPolish` key and its comment.
- `scripts/flag-expiry.json`: deleted the `"raffleWinPolish"` entry.

Tests (4):
- `src/modules/raffle-win/__tests__/winPolish.test.tsx`: removed `raffleWinPolish: true` from the flags mock, and reworded the header comment (it no longer names the key).
- `src/modules/raffle-win/__tests__/winFixesB.test.tsx`: removed the `raffleWinPolish` getter and the `polish` flag state. Removed the `flagState.polish` assignments. The "cancel/other keep mailto" test now has a name without "polish on". The "other keeps Already claimed..." test keeps its assertions (it still passes, since `!fix` gates the mailto).
- `src/modules/raffle-win/__tests__/screens.test.tsx`: NOT in the brief's list. It failed once the key was gone. It runs against the real env flags, where polish was OFF by default, so it asserted the removed copy "By claiming this prize you agree to your photo..." I updated that one assertion to the ON copy "Winners’ photo and first name are shown on the site."
- Not touched: `src/modules/dancer-app/screens/home/__tests__/raffleWinFixes2.test.tsx` (dead `raffleWinPolish: false` mock key, left as the brief requires, because of the dancer-area-isolation rule).

## Skipped / not done
- Vercel env var `VITE_ENABLE_RAFFLE_WIN_POLISH` untouched (the orchestrator removes it after merge).
- No other switch touched. No density-exempt file touched. No migration or DB access.

## Checks run locally
- `npx vitest run src/modules/raffle-win`: 236 passed, 0 failed (22 files).
- `npx tsc --noEmit -p .`: 0 errors, run on the tree this commit contains.
- `node scripts/check-flag-expiry.mjs`: passed (125 flags).
- `node scripts/check-dancer-area-isolation.mjs`: OK (not a dancer-area PR).
- `npm run check:mojibake`: no cp1252 corruption.
- `npx eslint src/modules/raffle-win src/lib/featureFlags.ts`: 1 error and 2 warnings, identical to origin/main. The error is in `src/modules/raffle-win/profile/PhotoStep.tsx:34` ("Cannot access refs during render"), a file this PR does not touch. Pre-existing.
- `scripts/prepush-check.mjs` does not exist in this repo, so the PR-body and guard-list checks were done by hand. No new scripts were added, so no guard TARGETS list changed.

## Not verified
- Browser walk at 390x844: not run. The change is flag removal only, with the ON path left rendering as before, but no browser check was done.
- Real-data shape survey (Supabase SELECT): not run. The change has no data dependency.
- CI on the pushed branch: not observed from this session. The PR body is filled in by the orchestrator.
