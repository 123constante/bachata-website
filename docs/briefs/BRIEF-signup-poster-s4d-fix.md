Sign-up redesign S4d fix: sign-out clears the poster drafts

Brief-version: 2
Branch: claude/signup-poster-s4d-drafts
Fix-of: #3443
Size: 4 files, ~40 lines
Model: sonnet (small, review findings spelled out)

## Goal
Fix the review findings on PR #3443. Nothing else. No visual change.

## What to build
1. `src/lib/personScopedStorage.ts`: add `'da-poster-draft:'` to `PERSON_SCOPED_SESSION_PREFIXES`, so sign-out removes every poster draft (shared phone: the next person must see nothing of the last one).
2. `src/lib/__tests__/personScopedStorage.test.tsx`: add a `da-poster-draft:` key; the test must fail without fix 1.
3. `OnboardingV3.tsx`: after a reload mid-flow, when a bio draft exists and the in-flow mark is set, resume on the bio step (today it opens photo or Done).
4. `tests/client/onboardingPosterDrafts.test.tsx`: test fix 3 (reload without `?step=bio`); it must fail without fix 3. Flag OFF unchanged.

## Files
Only the four above (large-file writes go through `scripts/safe-edit.py` or `scripts/safe-write.py`).

## Checks
Unit tests, `npm run typecheck`, `npm run lint`, knip, the dancer-area isolation guard. Read this brief with `git fetch origin <brief-branch>` then `git show FETCH_HEAD:<path>`; never run `gh api`. If you cannot stay inside these files, stop and say so on the issue.

## What main lacks
- changes: sign-out removes poster sign-up drafts -- grep: da-poster-draft
