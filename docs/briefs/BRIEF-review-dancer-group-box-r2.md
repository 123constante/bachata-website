# BRIEF: independent delta review r2 of PR #2931 (dancer group box)

Brief-version: 2
Size: 1 files, 60 lines

Review `origin/claude/dancer-group-box-s2` at head 2150d2a7d1350970908193c0a5a6defea4746f98.
Delta since review r1: `git diff 59bfcedd44dc9e6b2cb4538da7ad6a50dad0538e..2150d2a7d`.
r1: branch claude/review-2931-r1, docs/review/2931-r1.md. Spec: branch brief/dancer-group-box-s2,
docs/briefs/BRIEF-dancer-group-box-s2.md. Fix brief: branch brief/fix-dancer-group-box-r1.

## What main lacks
- extends: no review mark exists at the current PR head. -- #2931

## Files
docs/review/2931-r2.md on your own branch. Change no code.

## Check at least
- r1 nits 1 to 5 are really fixed, and each new test fails when its behaviour is removed.
- No new dead end: city list loading, failed, one city, two or more cities.
- Switch off renders and calls exactly as on main.
- Removing the `dancerRateAndGroup` entry from src/lib/featureFlags.ts breaks no reader.
- Touched tests green. Typecheck with `npm run typecheck`: no errors in files the branch touches.
