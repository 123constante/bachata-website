# BRIEF dancer-restore W1a: "Where are your roots?" (dancer edit + onboarding)

Size: 5 files, 60 lines. Branch: claude/dancer-restore-w1a. Copy only, no switch, no data or logic change. Saved answers, flags, buttons unchanged. Mockup: `docs/design/dancer-restore-roots.html.md`.

## Change
1. `src/modules/dancer-app/screens/edit/EditScreen.tsx` field label `Nationality` -> `Where are your roots?`
2. `src/modules/organiser/p3/onboarding/personModel.ts` nat step: title `Where are your roots?`, reason `Pick a country to continue.`
3. `src/modules/organiser/p3/onboarding/pageModel.ts` review row label `Nationality` -> `Where are your roots?`
4. `src/modules/organiser/p3/onboarding/PersonFlow.tsx` radiogroup aria-label (about line 566), and the All countries sheet title if it shows the old word.
5. Test(s) that assert the old words (one file; if more need changing, change them and say so).

Also `git grep -in "nationality" -- src` for other words a person can SEE in these screens; list any you did not change in the PR body. Field names, ids, error keys stay.

## Rules (all dancer-restore briefs)
- New branch from origin/main. Read files from the brief branch with `git fetch origin brief/dancer-restore && git show FETCH_HEAD:<path>`. Never run `gh api` (it hangs on a permission prompt).
- Plan: `docs/plans/FEATURE-dancer-restore.md` (journeys, grid, decisions S1-S17, build rules B1-B5). Mockup (FROZEN): `docs/design/dancer-restore-mockup.html.md`. Exact CSS per case: `docs/design/dancer-restore/SPEC.md`. Build from the SPEC numbers, not from a description. If a screen cannot match, say so in the PR; do not invent.
- Max 5 files / 400 lines. PR body from the template with "## Verified" and "## Not verified". Never merge.
- Done when: `npx vitest run` for touched areas, `npx tsc --noEmit`, `npm run lint` chain pass. HTML entities in JSX, explicit px sizes.

Design: https://claude.ai/artifact/JMCMkgHDDAxwSPNDPNw3VH (frozen; source on this branch)

## Inventory first
Before building: list every field, state and option these screens or words have today (Website and admin app, file:line), mark GAPs, and end with a coverage count (items covered / items found). Put it in the PR body under "## INVENTORY.md"; do not commit a file.
