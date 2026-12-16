# Handover: years-dancing W2

## Done
- `YearsLadder.tsx` + `YearsLadder.css` (spec/ladder.md px values, radiogroup, roving tabindex, arrow keys/Home/End, no clear on re-tap, scroll selected into view on mount, error under list, "Your profile shows" strip).
- EditScreen: `flags.yearsLadder` ON renders the ladder instead of the "Dancing since" chips; flag OFF unchanged. Field id and FOCUS_IDS kept.
- Tests: YearsLadder.test.tsx (14), EditScreenYears.test.tsx (5); whole edit folder 206 pass.

## Left / next
- Browser walk at 390x844 and the screenshot beside the spec.
- W3+: onboarding, wizard, public printers, retire YEAR_BANDS.

## Verified
- vitest on src/modules/dancer-app/screens/edit: 206 pass.

## Not verified
- tsc: 0 errors (run on pre-commit tree).
- No 390x844 browser walk or screenshot (not done in this run). No real-data shape survey. January-rollover test not written (year, not N, is stored by design). Save-bar/Back-with-unsaved-pick not separately tested for the ladder (same draft path as other fields). No PR opened (gh unavailable).
