# BRIEF: independent review of PR #2931 (dancer group box)

Brief-version: 2
Size: 1 files, 100 lines

Review `origin/claude/dancer-group-box-s2` at head 59bfcedd44dc9e6b2cb4538da7ad6a50dad0538e against main.
Spec: branch brief/dancer-group-box-s2, docs/briefs/BRIEF-dancer-group-box-s2.md. Do not trust the handover.

## What main lacks
- extends: no independent review of PR #2931 exists yet. -- #2931

## Files
docs/review/2931-r1.md on your own branch. Change no code.

## Check at least
- Switch off: the box renders and calls exactly as on main (including when the city list query runs).
- Every state in the spec: none / in / open / left / closed; joined 0, 4, 7, above 7, null; chatExists.
- One active city: no city name anywhere, join sends that city id. Cities loading or failed: no dead end, join still possible
  or a retry shown. Two or more cities: city buttons as today.
- Closing weekday words around midnight and clock changes (Europe/London).
- Confetti and timers cleaned up on unmount and day switch; reduced motion; no repeat on re-render.
- CSS rules scoped under the party box, values equal to the spec, no clash with existing classes (`.c`, `.sub`, `.tag`, `.big`).
- Tests really fail if the behaviour is removed. Run the touched tests and typecheck.
