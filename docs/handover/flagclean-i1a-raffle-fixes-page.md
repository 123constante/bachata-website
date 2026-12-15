# Handover: flag cleanup I1a (raffleWinFixes ON path)

Branch: `claude/flagclean-i1a-raffle-fixes-page` (from origin/main e01227e)
Brief: `docs/briefs/BRIEF-flagclean-i1a-raffle-fixes-page.md` on `brief/flagclean-i1a-raffle-fixes-page`

## Source files (ON path kept, OFF branches deleted)
- `src/pages/RaffleWin.tsx`: photo-notice effect, `night` banner branch in `reloadAfterProfile`, and `honesty_required` nudge in `confirm` no longer check `flags.raffleWinFixes`.
- `src/modules/raffle-win/profile/PhotoStep.tsx`: door note now gated only by `!featureFlags.raffleWinCopyV2`. `featureFlags` import still used.
- `src/modules/raffle-win/screens/HonestySheet.tsx`: `fixes` const removed; `warn = nudge && !ticked`; `#honesty-hint` has no `role` and always muted styling. `v2` branch kept.

## Test files edited
- `src/modules/raffle-win/__tests__/screens.test.tsx`: flipped "nudge highlights the hint as an alert" to the ON behaviour (alert is the tick line).
- `src/modules/raffle-win/__tests__/winFixesA.test.tsx`: deleted 2 "flag OFF" cases (old hint alert; honesty_required back-to-pick banner). ON cases kept.
- `src/modules/raffle-win/__tests__/winFixesB.test.tsx`: deleted "photo step has no note" (OFF case). ON case kept.
- Flag keys in test mocks and `src/lib/featureFlags.ts` / `scripts/flag-expiry.json` NOT touched.

## Checks run
- `npx vitest run src/modules/raffle-win src/pages`: 83 files, 1362 tests passed.
- `npx tsc --noEmit -p .`: 0 errors (run on the pushed tree).
- `node scripts/check-flag-expiry.mjs`: passed (126 flags).
- `npm run check:mojibake`: no corruption.
- `npx eslint` on touched source files: same 4 findings before and after the change (pre-existing, none on changed lines).
- No file under `src/modules/dancer-app/` in the diff.
- `scripts/prepush-check.mjs` does not exist on this branch; not run.

## Not verified
- Browser walk at 390x844 on prod-shaped data: not done (flag cleanup, look-only; ON rendering unchanged by construction).
- Supabase real-data shape survey: not needed (no data path changed).
- `/code-review` pass: not run.
- PR not opened by this worker (bot opens it with a TO FILL body).

## Next steps
- Confirm the PR's CI checks are green.
- Later PR removes the `raffleWinFixes` / `raffleWinFixes2` keys (not in this change).
