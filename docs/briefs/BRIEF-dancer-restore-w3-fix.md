# BRIEF dancer-restore W3 fix: review 3246-r1

Size: 4 files, 90 lines. Branch: claude/dancer-restore-w3 (PR website#3246 exists; add a commit, no new PR, no rebase).

## Fix (paths under `src/modules/person-page/`)
1. `restore/RestoreDancerPage.tsx`: no Teacher tab when `flags.teacherDetail` is off. The live template passes `teacherPagesOpen: flags.teacherDetail` (`src/pages/DancerProfile.tsx`, `roleSwitch.ts`); `heldRoles` here ignores it, so the tab lands on a not-found page.
2. Same file, `RoleAndTeamTabs`: with a team the order must still be Dancer, Teacher, DJ, then Team (today Teacher, DJ, Dancer, Team). Use one shared order with `restore/Header.tsx` `Tabs`; a second copy of the order is not wanted (importing or exporting it from Header.tsx counts as your 5th file, allowed).
3. Same file: failed state ("This page did not load") shows NO sign-up box (frozen mockup `joinBox` is off for load, loaderr and missing).
4. `restore/TopRow.tsx` + page: not-found keeps the Back row and hides only Share (mockup `[data-f=share]` hidden on missing).
5. `restore/DancerCards.tsx`: Styles card body padding `10px 0 12px` as in SPEC (check the exact element in `docs/design/dancer-restore/SPEC.md`; do not double the h2 padding).
6. Same file: a dancer who only ticked "looking for a partner", with no partner detail to show, gets the "No dancing details added yet." box.
7. `__tests__/restoreDancerPage.test.tsx`: one test each for 1, 2, 3, 4 and 6; run them against the unfixed code first.

Review text: branch claude/review-3246-r1, docs/review/3246-r1.md (only the items listed here are in scope).

## PR body
The PR body is still the unfilled bot template. Replace each "TO FILL" line in place with what you ran and what you did not verify (include "## INVENTORY.md" content). If you cannot edit the PR body without `gh api`, put the full text in your final report.

## Rules
- Never run `gh api`. Never merge. Read files from the brief branch with `git fetch origin brief/dancer-restore && git show FETCH_HEAD:<path>`.
- Run `npx vitest run src/modules/person-page`, `npm run typecheck` (NOT `tsc -p .`), `npm run check:dancer-area-isolation`, `node scripts/check-knip.mjs`, `npm run lint`. Do not add files under `docs/handovers/`.

## Inventory first
Before changing: list every state, tab and card this fix touches in SPEC and mockup (file:line), mark GAPs, end with a coverage count.
