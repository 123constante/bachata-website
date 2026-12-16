# years-dancing W3 handover (W3a: dancer onboarding only)

The organiser wizard is W3c; its diff is saved in `docs/handover/years-dancing-w3c-organiser-wizard.patch.md`. This PR touches only `src/modules/dancer-app/**` and docs.

Done (all behind `flags.yearsLadder`, OFF = old paths byte-for-byte):
- OnboardingV3 + YearsNeon + YearsCardV3 show `<YearsLadder>`; state is the start year; untouched answer sends nothing; Continue disabled until a row is picked; `stepIsSatisfied('years')` uses `year`.
- onboarding/optional.tsx YearsCard: same ladder, Skip kept.
- YEAR_BANDS / YEAR_BANDS_V3 / EXPERIENCE_BANDS NOT deleted (sweep PR).

## Verified
- vitest: onboarding + organiser/wizard dirs, 281 tests pass, incl. new yearsLadderV3, optionalYearsLadder, ProfileWizardYears (pick saves now-N, Back reopens on stored row, untouched sends nothing, skip, no old band ids, wizard save).
- Flag-off behaviour: existing onboarding/wizard suites unchanged and green.

## Not verified
- Browser walk at 390x844 and a prod-shape survey (no browser/Supabase walk in this run).
- Full CI chain and /code-review round not run in this worker.
- tsc --noEmit: 0 errors; check:mojibake clean (run on the pre-commit tree).
- Neon step shows the Head question and the ladder's own label together (duplicate wording).

## Review fixes (W3a)
- Organiser files restored to main (split); `check-dancer-area-isolation` run.
- YearsNeon: ladder in its own scroll box (`.yl-scroll`), `NeonFrame bottom` prop so Continue is on screen at 390x844 with and without a pick (walked: Continue y=754..808).
- `YearsLadder hideLabel`: Neon omits the dark-on-dark label/hint and the duplicate heading; light callers unchanged.
- Tests: failed save keeps pick; junk stored year 0/1949/2027; flag-OFF onboarding shows old bands; no label/duplicate h2.

## Left
- W3c organiser wizard (patch saved), W4d non-dancer-app printers, band-table sweep.
- Not verified: prod-shape Supabase survey; full CI chain; /code-review round.
