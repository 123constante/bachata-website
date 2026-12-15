# Handover: flag cleanup I2 (raffleWinFixes + raffleWinFixes2, dancer-app home card)

Branch: `claude/flagclean-i2-raffle-fixes-dancer-app` (from `origin/main` 5472fd9).
Brief: `docs/briefs/BRIEF-flagclean-i2-raffle-fixes-dancer-app.md` (on `brief/flagclean-i2-raffle-fixes-dancer-app`).

## What changed (4 files, all under `src/modules/dancer-app/`)

- `screens/home/homeRaffleWin.tsx`
  - `fx` (`flags.raffleWinFixes2`) removed from both components; every `fx ? a : b` is now `a`, `fx && x` is now `x`. The `fx` effect dependency is gone.
  - `parseMyWins` call site is now `parseMyWins(data, true, londonTodayKey())`. `raffleWinModel.ts` is untouched, as the brief requires.
  - The `flags.raffleWinFixes &&` gate on the load-failed block dropped its flag part.
  - **Deleted (beyond the brief's wording):** the fresh-gated load-failed block ("Your dashboard" / "Your QR didn't load"). It was only reachable when `raffleWinFixes2` was OFF, because the block above it (`signedIn && !card && loadFailed`) matches first for every load failure. With the switch always on it was unreachable. `linkBtn` was used only there, so it was removed too.
  - `flags` import kept (`homeGoldenLook`, `raffleWinCopyV2` still read).
- `screens/home/__tests__/raffleWinFixes2.test.tsx`: deleted OFF cases `parseMyWins scanned win > off: skipped`, the `flag.fx = false` halves of the flyer and load-failed cases, `status pages > off: today`, `status page look > off: classes unchanged, no inline look`. Renamed two titles that mentioned "switch off". The `flag.fx` mock stays: `StatusScreen` (raffle-win, out of scope) still reads it.
- `screens/home/__tests__/homeRaffleWin.test.tsx`:
  - Deleted `flag OFF: RPC error + fresh renders nothing`.
  - The former "flag ON ... failure card" cases now assert the live ON copy ("Your free night didn't load, if you have one.", `role="alert"`, `raffle-win-retry`). The old "Your QR didn't load" / "Your dashboard" assertions belonged to the deleted block.
  - "RPC error + not fresh" now asserts the failure box is shown (production ON behaviour; before, it expected nothing).
  - `ff.fixes` setters removed. The `raffleWinFixes` key stays in the Proxy mock, as the brief allows.
  - Removed the now-unused `waitFor` import.
- `screens/home/__tests__/goldenTicket.test.tsx` (**not in the brief's file list**; it is in the same folder and failed once the switch was forced on): the "gradient even with a poster" case asserted the switch-OFF look. Rewritten to the ON whole-flyer look (`raffle-win-flyer` shown, `gt-flyer-title` absent).

Not changed, per the brief: `src/lib/featureFlags.ts`, `scripts/flag-expiry.json`, `src/modules/raffle-win/**`, `src/pages/**`, other switches, Vercel env.

## Verification (run on this branch)

- `npx vitest run src/modules/dancer-app/screens/home`: 18 files, 495 tests passed.
- `npx tsc --noEmit -p .`: exit 0 (zero errors, whole project).
- `node scripts/check-flag-expiry.mjs`: passed (125 flags).
- `npm run check:mojibake`: no cp1252 corruption.
- `eslint` on the 4 touched files: 1 error and 2 warnings, **all pre-existing** on `origin/main` (`setState` in effect at the `!signedIn` branch; bare `lazy()`; fast-refresh export). Not introduced here.
- `scripts/prepush-check.mjs` does not exist in this repo, so the pre-push checks above were run by hand.
- Scope: `git diff --name-only origin/main` is entirely inside `src/modules/dancer-app/`.

## Not verified

- Browser walk at 390x844 with prod-shaped data: not done. The change is look-only; the ON rendering is covered by the unit tests above.
- Supabase shape survey: not done (no DB read was needed for a flag-only change).
- Live CI on the PR: pending the bot-opened PR.

## Follow-ups (not in this PR)

- Removing `raffleWinFixes` / `raffleWinFixes2` from `src/lib/featureFlags.ts` and `scripts/flag-expiry.json` is a later PR (brief hard rule).
- `StatusScreen.tsx` (raffle-win, out of scope) still reads both switches; the OFF branches there are for the raffle-win owner to remove.
- `homeRaffleWin.tsx` carries a pre-existing `useRef` unused import and the `setState`-in-effect lint error; unrelated to this change.
