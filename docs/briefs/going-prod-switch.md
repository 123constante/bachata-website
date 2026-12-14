# going-prod-switch: let one env value turn "I'm going" on in production

Branch: `claude/going-prod-switch` from main. Model: Sonnet. One PR.
Size: 4 files, 80 lines
Design: none (db/docs/ci)

## Why
Owner decision 2026-12-13: going check-in is switched on at the next release. Today `src/lib/goingCheckin.ts` can never be
on in production. This PR only adds the switch. It stays OFF: no env value is set by this PR.

## Change
1. `src/lib/goingCheckin.ts`: `goingSwitchOn` is true when (vercelEnv === 'production' and `VITE_ENABLE_GOING` === 'true')
   OR (the existing preview rule). Everything else stays off, including development, local and missing env.
   Update the header comment to match.
2. `vite.config.ts`: `define` the new key the same way as `VITE_ENABLE_GOING_PREVIEW`, so the build still folds to a constant.
3. `tests/client/goingSwitch.test.ts` and `tests/client/goingSwitchFold.test.ts`: cover production on, production off
   (unset, 'false', 'TRUE', only the preview flag set), preview unchanged. Keep every other existing assertion.

## Report
In the PR body: anything left out and why. Also list any other place that reads the preview flag on its own.
