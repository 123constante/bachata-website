# Handover: flag cleanup K2a, raffleWinCopyV2 ON-only in raffle-win pick, photo and gate screens

Brief: `docs/briefs/BRIEF-flagclean-k2a-copyv2-raffle-win.md` (on branch `brief/flagclean-k2a-copyv2-raffle-win`).
Branch: `claude/flagclean-k2a-copyv2-raffle-win`, from `origin/main` at `ecc59cf`.

## Files changed
Source (all under `src/modules/raffle-win`):
- `pick/PickScreen.tsx`: removed the flag-off intro `<p>` (PICK_INTRO) and the flag-off `pick-photo-note` block. Removed the now-unused `flags` import, the `PICK_INTRO` import and the `photoNote` destructuring. The `photoNote?` prop type stays optional because the caller `src/pages/RaffleWin.tsx` is outside raffle-win.
- `pick/pickCopy.ts`: removed the `PICK_INTRO` export (only PickScreen and one test used it).
- `profile/PhotoStep.tsx`: removed the `photo-door-note` block (flag-off only). `featureFlags` import kept, it is still used by other flags.
- `screens/GateScreen.tsx`: `GatePolished` uses `kicker={false}` and no sign-in paragraph. Removed the `flags` import. The `Ticket` `kicker` prop stays, since WonScreen and others pass it.

Tests (all under `src/modules/raffle-win`):
- `__tests__/copyV2Pick.test.tsx`: Pick and Photo cases are ON-only. The `v2` toggle is kept only for the HonestySheet cases, which K2b owns.
- `__tests__/screens.test.tsx`: GateScreen test now asserts the V2 lines (no kicker, no sign-in line).
- `__tests__/winFixesA.test.tsx`: `pick-photo-note` now asserted absent.
- `__tests__/winFixesB.test.tsx`: `photo-door-note` now asserted absent.
- `__tests__/winPolish.test.tsx`: gate kicker now asserted absent.
- `pick/__tests__/pick.test.tsx`: intro line now asserted absent.

## Skipped (on purpose)
- HonestySheet.tsx, WonScreen.tsx, ShareStep.tsx and their tests: not touched (K2b).
- `src/pages/RaffleWin.tsx` (still passes `photoNote`): outside raffle-win, so the prop stays optional and unused.
- Flag-expiry list, featureFlags lib, Vercel env: not touched.

## Deleted or flipped test cases
- copyV2Pick: the v2 OFF pick/photo halves are gone. The HonestySheet OFF half is kept under the name "HonestySheet v2 OFF (K2b owns)".
- screens GateScreen: the kicker and "Sign in to claim it. Keep this link private." assertions flipped to absent.
- winFixesA "photo note shows only with avatar_url set" flipped to absent.
- winFixesB "photo note shows with and without a photo" flipped to absent.
- winPolish gate: kicker assertion flipped to absent.
- pick.test: "Once you lock a night..." assertion flipped to absent.

## Checks
- `npx vitest run src/modules/raffle-win`: 22 files, 226 tests, all pass.
- `npm run check:flag-expiry`: pass (123 flags).
- `npm run check:mojibake`: pass.
- `npx tsc --noEmit -p .`: 0 errors.
- `npx eslint src/modules/raffle-win`: 1 error and 2 warnings, all on main already. The error is `profile/PhotoStep.tsx:34` (`cutUrlRef.current` in render, untouched code). The warnings are in HonestySheet.tsx (untouched).
- knip: not in package.json, not run.

## Not done
- No browser walk at 390x844: no prod-shaped data read, no preview URL checked.
- No /code-review round (display-only copy removal, not a risky class).
- No Supabase read: no data shape involved.
- No PR opened from this session (see the report).
