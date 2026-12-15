# pause-until W2 fix2 handover
Done: dark mockup look for the Pause-until sheet (B, C, L, X, N) from the spec JSON values, month-calendar "Pick a date" (PauseCalendar.tsx, Mon first, tomorrow..today+365), skeleton loading, red card + target box on blocked/error, toast on no signal. Flag off keeps the old sheet. See pause-until-w2-fix2-INVENTORY.md.
Cannot match: blocked-card ticket/guest counts and "Example numbers" (the refusal carries date + id only; no invented numbers).
Calendar offers any day in the window, not only event nights (the server still refuses blocked days).
Loading keeps a disabled "Pausing..." button (not drawn in L; the no-signal annotation says it shows).
tsc run on this branch: 0 errors. vitest src/modules/organiser/p3/v2: 113 files, 1494 tests pass.
Not verified: browser walk at 390x844, real-data shape survey, full CI steps, pre-push script, /code-review.
