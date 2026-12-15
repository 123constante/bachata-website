# Handover: flag cleanup H1a (raffleWinPolish in EventCard and GateScreen)

Brief: docs/briefs/BRIEF-flagclean-h1a-raffle-polish-cards.md (branch brief/flagclean-h1a-raffle-polish-cards).

## Files changed
Source (2):
- src/modules/raffle-win/pick/EventCard.tsx: polish path is the only path. Removed the `flags` import and the `polish` const, the non-polish flyer fallback and the `CalendarDays` import it used. Image `onError` always sets `broken`.
- src/modules/raffle-win/screens/GateScreen.tsx: GateScreen always renders `GatePolished`. Removed the old gate body. `flags` import kept (GatePolished reads raffleWinCopyV2).

Tests:
- src/modules/raffle-win/__tests__/winPolish.test.tsx: flag mock is `raffleWinPolish: true` (constant). OFF cases removed. ON assertions kept.
- src/modules/raffle-win/__tests__/screens.test.tsx: one assertion updated to the polished gate sign-in line (the test reads the real flags object, where the gate now always renders the polished copy).
- src/modules/raffle-win/__tests__/copyV2Pick.test.tsx, winFixesA.test.tsx, src/modules/dancer-app/screens/home/__tests__/raffleWinFixes2.test.tsx: removed the stale `raffleWinPolish: false` mock key. Behaviour is unchanged for WonScreen/StatusScreen, since an absent key is falsy like false.

## Skipped (deliberately)
- StatusScreen.tsx, WonScreen.tsx, featureFlags.ts, scripts/flag-expiry.json: untouched (H1b scope).
- src/modules/raffle-win/__tests__/winFixesB.test.tsx: still sets `raffleWinPolish` because it exercises WonScreen/StatusScreen polish-off cases, which are out of this brief's scope. Left unchanged.
- Vercel env vars: not touched.

## Checks run
- npx vitest run src/modules/raffle-win src/modules/dancer-app/screens/home/__tests__/raffleWinFixes2.test.tsx: 23 files, 248 tests passed.
- node scripts/check-flag-expiry.mjs: passed (126 flags).
- npx tsc --noEmit -p .: 0 errors.
- npm run check:mojibake: clean.
- eslint on the touched source and winPolish test: clean.

## Verified on real data
Not verified. This is a look-only change with no data-shape dependency; the screens are covered by the unit tests above.

## Not verified
- 390x844 browser walk: not run. The ON path is the shipped path and its rendering is unchanged, but no screenshot was taken.
- /code-review round: not run. The diff is in the normal lane (no migrations, RPC, money, saves, routing or cache).
- scripts/prepush-check.mjs: does not exist on this branch, so the by-hand PR body label check applies (PR body is filled by the orchestrator).
