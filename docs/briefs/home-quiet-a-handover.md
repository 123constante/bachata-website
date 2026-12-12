# Home quiet A: handover

## Built
- `home/homeQuiet.ts`: `HOME_QUIET_ENABLED()`, on only when `VITE_ENABLE_HOME_QUIET === 'true'`.
- `RateInvite.tsx`: flag on renders the one-row `rq-*` look (new `home/rateQuiet.css`); flag off is the old markup unchanged.
- `home/__tests__/RateInviteQuiet.test.tsx`: 3 tests (off, non-"true" off, on). `dancerRateHome.test.tsx` still green.
- `home-quiet-a-INVENTORY.md`: 6 of 6.
- `rateList.css` / `RateList.tsx` untouched. Chat card untouched.

## Not built / not verified
- No 390x844 browser walk, no preview URL checked, no PR opened (no gh porcelain here).
- Spec match (row 73px, button 36px) from CSS values only, not measured.
- No prod data check (no prod access; flag off by default).
- tsc run on branch head: 0 errors. check:mojibake clean.
