# BRIEF dancer-restore W1b: "Where are your roots?" (wizard, raffle win, go-live)

Size: 5 files, 50 lines. Branch: claude/dancer-restore-w1b. Copy only, no switch, no logic change. Mockup: `docs/design/dancer-restore-roots.html.md`. Independent of W1a.

## Change
1. `src/modules/organiser/wizard/registry.tsx` (about line 132): question and field `label` -> `Where are your roots?`. Keep the help text unless it names "nationality": then `Type your country, for example United Kingdom, then tap the right one.`
2. `src/modules/raffle-win/profile/NationalityStep.tsx`: heading and aria-label -> `Where are your roots?`
3. `src/modules/organiser/shared/goLiveKeys.ts` (about line 133): `Add your roots to your dancer profile`
4. Test(s) that assert the old words (up to 2 files).

## Rules (all dancer-restore briefs)
- New branch from origin/main. Read files from the brief branch with `git fetch origin brief/dancer-restore && git show FETCH_HEAD:<path>`. Never run `gh api` (it hangs on a permission prompt).
- Plan: `docs/plans/FEATURE-dancer-restore.md` (journeys, grid, decisions S1-S17, build rules B1-B5). Mockup (FROZEN): `docs/design/dancer-restore-mockup.html.md`. Exact CSS per case: `docs/design/dancer-restore/SPEC.md`. Build from the SPEC numbers, not from a description. If a screen cannot match, say so in the PR; do not invent.
- Max 5 files / 400 lines. PR body from the template with "## Verified" and "## Not verified". Never merge.
- Done when: `npx vitest run` for touched areas, `npx tsc --noEmit`, `npm run lint` chain pass. HTML entities in JSX, explicit px sizes.

Design: https://claude.ai/artifact/JMCMkgHDDAxwSPNDPNw3VH (frozen; source on this branch)

## Inventory first
Before building: list every field, state and option these screens or words have today (Website and admin app, file:line), mark GAPs, and end with a coverage count (items covered / items found). Put it in the PR body under "## INVENTORY.md"; do not commit a file.
