# pause-until W2 handover

Done: PauseUntilSheet (flag pauseUntil), useEventStatus pauseUntil() sending ONE `series.set_lifecycle {to:'paused', back_on}`, model words/picks/pauseFailure, raw error plumbing (SaveBar.tsx, saveNow.ts), css, 2 test files (14 tests). Flag OFF = old PauseSheet path untouched.
Files beyond the brief list: SaveBar.tsx and saveNow.ts (raw refusal needed; both in p3/v2).

## Verified
- vitest p3/v2: 113 files / 1489 tests pass. tsc run on HEAD: 0 errors. check:mojibake clean.
## Not verified
- No prod shape survey, no 390x844 browser walk, no preview, no /code-review, no pre-ship, no CI.
- Real refusal text for blocked/retry/version_conflict assumed from pauseError.ts, not seen live.
- Visual match to the spec (dark mockup vs light sheet).
