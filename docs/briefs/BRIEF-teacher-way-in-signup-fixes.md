# Brief: teacher way in: sign-up fixes P773, P774, P776, P777 (website)

Repo 123constante/bachata-website, branch `claude/teacher-way-in-signup-fixes`, from fresh origin/main. One branch = one PR.

Design: https://claude.ai/artifact/4hHY3mnJXjHGTEvdpXPmri (sign-up audit). Keep the live look; these are bug fixes, not a redraw.

Model: sonnet

## Why
The teacher way in (merged, #3809 and #3811) sends teachers through the live dancer sign-up steps. Its breakages hit them too. The files below could not change in #3811 because the dancer-area isolation check refuses them next to outside files.

## Inventory first
Before code, write `docs/design/teacher-way-in-signup-fixes/INVENTORY.md`: a coverage table of each problem below, the screen or state it is on, and where it is fixed.

## Build (change only files under `src/modules/dancer-app/`, plus docs)
- P773 city step: a town that is not in the list gets a plain way past (reuse the wording and behaviour in `src/modules/teacher-way-in/` from #3811; do not invent a second one). City rows and match-inside-name ship in the admin repo: not your job.
- P774: one line saying a face photo and a few questions are coming, and who sees name, city and photo. Reuse the #3811 wording.
- P776 (`OnboardingV3.tsx`): phone Back goes one step and never leaves sign-up; resume keeps the partner question; partner not asked again after No.
- P777: years list usable (not 77 rows), no second partner form, correct error advice, no old code wording, empty styles list has Retry.
If a fix needs a file outside `src/modules/dancer-app/`, leave it and say so in the PR.

## Tests
For each fix a test that fails on origin/main and passes here. Every error keeps typed input. Reload keeps answers. Partner answered No stays No.

## Gates
Every CI job green, unit tests, `tsc`, hook lint (`node scripts/check-hook-lint.mjs origin/main`), dancer-area isolation check, no sideways spill at 320 wide. PR body from the template with Verified / Not verified. Leave the PR unmerged.

Brief-version: 2
Size: 8 files, 600 lines

## Files
- src/modules/dancer-app/screens/onboarding/PosterSteps.tsx
- src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx
- docs/design/teacher-way-in-signup-fixes/INVENTORY.md

Test files and small helpers beside those two, under `src/modules/dancer-app/`, are allowed.

## Six situations
- Signed out: unchanged.
- No signal: stay on the step, plain message and Retry, typed input kept.
- Reload or Back: same step with answers kept; Back goes one step, never off the site.
- Second save: same answers again is a success with no duplicate.
- Account type: new and half-finished dancer both work; finished dancers are not asked again.
- Off or not loaded: empty styles or city list shows Retry, never a dead end.

## What main lacks
- Main's sign-up steps never say what is coming or who sees photo, name and city. -- grep: who sees your photo
