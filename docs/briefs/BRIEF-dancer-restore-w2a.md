# BRIEF dancer-restore W2a: switch, tokens, Back/Share row, copy box

Size: 5 files, 300 lines. Branch: claude/dancer-restore-w2a. Nothing renders differently yet; switch off must stay byte-for-byte today's page.

## Files
1. `src/lib/featureFlags.ts`: `dancerRestore: import.meta.env.VITE_ENABLE_DANCER_RESTORE === 'true'` with a comment like its neighbours. Default off.
2. `src/modules/person-page/restore/tokens.ts` (new): colours, radii, sizes and fonts copied from the SPEC. The live `template/tokens.ts` differs: do not edit it, do not reuse its values where the SPEC differs.
3. `src/modules/person-page/restore/TopRow.tsx` (new): exports `TopRow({ backHref, shareUrl, shareTitle })`: Back (same history rule as `PersonTemplate` BackRow via `frame/backRule.ts`) and Share, plus the "Link copied" line and the "Copy this link to share the page:" box (SPEC cases share-tap, share-cannot-copy, copy-box-leaves-with-its-state; behaviour: FEATURE J2, S2). Share URL is the name address.
4. `src/modules/person-page/frame/share.ts`: extend, do not copy: let a caller learn the outcome (shared / copied / closed / failed) instead of the toast. Existing callers behave exactly as today.
5. `src/modules/person-page/__tests__/restoreTopRow.test.tsx` (new): sheet works; sheet closed shows nothing; no sheet -> copied line; both fail -> drawn box with the link; Back falls to backHref with no history.

## Rules (all dancer-restore briefs)
- New branch from origin/main. Read files from the brief branch with `git fetch origin brief/dancer-restore && git show FETCH_HEAD:<path>`. Never run `gh api` (it hangs on a permission prompt).
- Plan: `docs/plans/FEATURE-dancer-restore.md` (journeys, grid, decisions S1-S17, build rules B1-B5). Mockup (FROZEN): `docs/design/dancer-restore-mockup.html.md`. Exact CSS per case: `docs/design/dancer-restore/SPEC.md`. Build from the SPEC numbers, not from a description. If a screen cannot match, say so in the PR; do not invent.
- Max 5 files / 400 lines. PR body from the template with "## Verified" and "## Not verified". Never merge.
- Done when: `npx vitest run` for touched areas, `npx tsc --noEmit`, `npm run lint` chain pass. HTML entities in JSX, explicit px sizes.

Design: https://claude.ai/artifact/JMCMkgHDDAxwSPNDPNw3VH (frozen; source on this branch)

## Inventory first
Before building: list every field, state and option these screens or words have today (Website and admin app, file:line), mark GAPs, and end with a coverage count (items covered / items found). Put it in the PR body under "## INVENTORY.md"; do not commit a file.
