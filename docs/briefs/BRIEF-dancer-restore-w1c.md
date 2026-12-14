# BRIEF dancer-restore W1c: "Where are your roots?" on the dancer edit screen

Size: 4 files, 30 lines. Branch: claude/dancer-restore-w1c (new, from origin/main). Copy only, no switch, no logic change.

## Change
1. `src/modules/dancer-app/screens/edit/EditScreen.tsx` field label `Nationality` -> `Where are your roots?`
2. `src/components/ui/nationality-picker.tsx`: placeholder `Select nationality...` -> `Choose a country`; search placeholder `Search country...` stays.
3. `src/components/ui/__tests__/pickerAccessibleName.test.tsx` (about line 121): the edit screen combobox is now named "Where are your roots?". The raffle step row stays as it is (W1b changes it).
4. `scripts/dancer-area-isolation-allowlist.json`: add `src/components/ui/nationality-picker.tsx` and `src/components/ui/__tests__/pickerAccessibleName.test.tsx` to `seams`, each with a `seamNotes` line "dancer-restore W1c: roots wording on the edit screen (orchestrator decision 2026-12-14)". Add no other seam.

`git grep -n "Select nationality" -- src tests e2e`: fix any other assertion of the old placeholder (say so in the PR).

## Rules
- Read files from the brief branch with `git fetch origin brief/dancer-restore && git show FETCH_HEAD:<path>`. Never run `gh api`. Max 5 files. Never merge.
- PR body from the template, every line filled.

## Done
`node scripts/check-dancer-area-isolation.mjs` exit 0, `npx vitest run src/components/ui src/modules/dancer-app`, `npx tsc --noEmit`, `npm run lint`.

Design: https://claude.ai/artifact/JMCMkgHDDAxwSPNDPNw3VH (frozen; roots screen in docs/design/dancer-restore-roots.html.md)

## Inventory first
List each word changed or left, file:line, with a coverage count, in the PR body under "## INVENTORY.md"; do not commit a file.
