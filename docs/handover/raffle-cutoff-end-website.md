# Handover: raffle cutoff = end of night (website)

Done: `cutoffTime` ('HH:MM') read in `parseNight`; `closesAt(n)` formats it (client "start minus 2h" rule deleted); story/confirm copy says "until the night ends" fallback; RaffleInfoBands body updated; useEventRaffleConfig comment updated; tests replaced/added.
Left: nothing. DB side (admin PR #2892) must be live; code is safe if keys are missing.

## Verified
- tsc --noEmit: 0 errors (run on branch head).
- vitest: organiser p3 events/raffle, r4, nightHub: 39 files / 647 tests pass.
- check:mojibake run.

## Not verified
- Real-data shape survey and 390x844 browser walk (copy-only change, no layout change).
- Full vitest suite and other CI jobs (left to CI).
