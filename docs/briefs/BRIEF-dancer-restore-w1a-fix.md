# BRIEF dancer-restore W1a fix round: PR #3230 (review BLOCK)

Size: 3 files, 20 lines. Branch: claude/dancer-restore-w1a (exists, head cfd0f89d9; add commits, do not rebase or force push). Copy only.

Why: review doc `docs/review/3230-r1.md` on claude/review-3230-r1. CI `dancer-area-isolation` is red because the PR mixes `src/modules/dancer-app/` with organiser files, and `src/components/ui/__tests__/pickerAccessibleName.test.tsx` still looks for "Nationality" on /app/me/edit.

## Change
1. Put `src/modules/dancer-app/screens/edit/EditScreen.tsx` back exactly as on origin/main (`git checkout origin/main -- <path>`). The edit screen moves to W1c. Do not touch any other dancer-app file.
2. `src/modules/organiser/p3/onboarding/PersonFlow.tsx` (about line 531): the screen reader words "Search nationality" -> `Search countries`. Update any test that asserts the old words.
3. PR title: drop "dancer edit" (`dancer-restore W1a: 'Where are your roots?' in onboarding`). PR body is the unfilled template: fill every line. Under NOT verified list what still says "nationality": edit screen label and picker placeholder (W1c), raffle step, wizard, go-live line (W1b), flag photo labels "Nationality: <country>" (left on purpose).

## Done
`node scripts/check-dancer-area-isolation.mjs` exit 0, `npx vitest run src/modules/organiser/p3/onboarding src/components/ui`, `npx tsc --noEmit`, both PR body checks exit 0. Never merge.

Design: https://claude.ai/artifact/JMCMkgHDDAxwSPNDPNw3VH (frozen; roots screen in docs/design/dancer-restore-roots.html.md)

## Inventory first
List each word changed or left, file:line, with a coverage count, in the PR body under "## INVENTORY.md"; do not commit a file.
