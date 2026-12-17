# P491 W6: CI greens on PR #3472

Size: 5 files, 150 lines
Branch: `claude/p491-setup-web` (same branch and PR #3472 as all P491 slices; do not merge).
Never run `gh api`. Read this brief with `git fetch origin brief/p491-setup-web && git show FETCH_HEAD:docs/briefs/BRIEF-p491-w6.md`.

## Problem
Head 5f14741df fails 5 tests and `dancer-area-isolation`. All are test or guard follow-ups. Do not change app
code or screen copy (the mockup is approved and frozen). If a failure turns out to be a real app fault, stop and report it.

## Change
1. `tests/client/dancerAppMeEdit.test.tsx` "no profile: says what the person can do": the screen now shows the
   setup card (`setup-prompt-card`), not `load-error`. Assert the card, its button's destination and whatever way out it has.
2. `src/modules/organiser/p3/onboarding/__tests__/reviewRows.matrix.test.tsx`: same for the `no_profile` state
   (at least `'instagram' / 'no_profile'`; `city` with `no_profile` still goes to `/finish-profile`).
3. `src/modules/admin-organisers/join/__tests__/noProfileCard.test.tsx`: add `// @vitest-environment jsdom` as line 1.
4. `src/modules/admin-organisers/join/__tests__/joinModel.test.ts` copy rule: `noProfile` now offers a button
   ("Set up your profile, then join"). Keep the rule for the other keys; for `noProfile` assert its real next step.
5. `scripts/dancer-area-isolation-allowlist.json`: add every file the check names to `seams`, each with a
   `seamNotes` line "P491 setup profile (2026-12-17): <why>". Includes `docs/design/setup-profile/*`.
   Run `node scripts/check-dancer-area-isolation.mjs` until it passes.

## Proof
Run the five test files, `tests/testEnvPragma.test.ts`, `tests/client/dancerAppReviewFixes.test.ts`, the isolation
check and `npx tsc`. Report which of the PR's checks are still red. `gate` is red only because the review label is
missing: leave it. Do not commit the standalone `.snap` file unless a test you changed requires it.

Handover: `docs/handover/p491-w6.md`, 15 lines max, with "Not verified".
