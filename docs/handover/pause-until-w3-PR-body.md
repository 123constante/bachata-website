## Verified on real data
- Shapes surveyed: NOT surveyed (read-only prod survey not run); fixtures cover back_on set, back_on null, one-off/live ignoring the param.
- Checks run: vitest src/modules/organiser/p3 (12912 pass), tsc 0 errors, check:mojibake.
- NOT verified: prod data shapes, CI jobs, pre-ship, /code-review.
## Phone QA
- Sizes checked: none yet (390x844 walk not done).
- Walked: nothing in a browser.
- Not verified: look on a phone, email link end to end.
