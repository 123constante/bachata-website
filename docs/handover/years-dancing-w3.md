# years-dancing W3 handover

Done (all behind `flags.yearsLadder`, OFF = old paths byte-for-byte):
- OnboardingV3 + YearsNeon + YearsCardV3 show `<YearsLadder>`; state is the start year; untouched answer sends nothing; Continue disabled until a row is picked; `stepIsSatisfied('years')` uses `year`.
- onboarding/optional.tsx YearsCard: same ladder, Skip kept.
- Organiser wizard `dance_started_year` step: `makeYearsLadderStep` (stepKinds.tsx), same field and save.
- YEAR_BANDS / YEAR_BANDS_V3 / EXPERIENCE_BANDS NOT deleted (sweep PR).

## Verified
- vitest: onboarding + organiser/wizard dirs, 281 tests pass, incl. new yearsLadderV3, optionalYearsLadder, ProfileWizardYears (pick saves now-N, Back reopens on stored row, untouched sends nothing, skip, no old band ids, wizard save).
- Flag-off behaviour: existing onboarding/wizard suites unchanged and green.

## Not verified
- Browser walk at 390x844 and a prod-shape survey (no browser/Supabase walk in this run).
- Full CI chain and /code-review round not run in this worker.
- tsc --noEmit: 0 errors; check:mojibake clean (run on the pre-commit tree).
- Neon step shows the Head question and the ladder's own label together (duplicate wording).
