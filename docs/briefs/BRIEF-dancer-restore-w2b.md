# BRIEF dancer-restore W2b: flag sticker, role tabs, join box, not-found / load-failed boxes

Size: 5 files, 350 lines. Branch: claude/dancer-restore-w2b. Needs W2a merged. New components only; no page uses them yet.

## Files (all new, in `src/modules/person-page/restore/`)
1. `Header.tsx`: exports `Header` (photo or initials circle, flag sticker, name, city) and `Tabs` (role tabs look). Flag artwork = existing `src/components/people/flagArt.ts`; draw no new flags (S8). No photo: initials. Nameless: heading "Dancer" (S7). Role tab targets and data come from the existing template model / `frame/RoleTabs.tsx`: restyle, do not re-derive.
2. `JoinBox.tsx`: exports `JoinBox()`. Signed-out or anonymous: "Do you dance, teach or DJ?" + "Create your profile" (link = `joinHref` in `dancer-app/public-page/model.ts`, returns to this page, no role pre-ticked). Signed in without both active teacher and dj rows (`my_roles_v1`): "Do you teach or DJ?" + "Add your profile" -> `/account/areas`. Both, loading, or roles failed: nothing. Reuse `showsJoinInvite` (`person-page/facts`), widened. Renders in the browser only (pages are edge-cached, B4).
3. `StateBoxes.tsx`: exports `NotFoundBox()` ("We could not find this dancer" + "See all dancers") and `LoadFailedBox({ onRetry })` ("This page did not load" + "Try again"). No raw error text or ID (S15).
4. `Card.tsx`: exports `Card`, `Row`, `Heading` used by the dancer, teacher and DJ cards (card / label / value rows per SPEC; an empty row is not rendered, an empty card is not rendered).
5. `../__tests__/restoreParts.test.tsx`: table test over signed-out, anonymous, loading, roles error, one role, both roles; empty rows hidden.

## Rules (all dancer-restore briefs)
- New branch from origin/main. Read files from the brief branch with `git fetch origin brief/dancer-restore && git show FETCH_HEAD:<path>`. Never run `gh api` (it hangs on a permission prompt).
- Plan: `docs/plans/FEATURE-dancer-restore.md` (journeys, grid, decisions S1-S17, build rules B1-B5). Mockup (FROZEN): `docs/design/dancer-restore-mockup.html.md`. Exact CSS per case: `docs/design/dancer-restore/SPEC.md`. Build from the SPEC numbers, not from a description. If a screen cannot match, say so in the PR; do not invent.
- Max 5 files / 400 lines. PR body from the template with "## Verified" and "## Not verified". Never merge.
- Done when: `npx vitest run` for touched areas, `npx tsc --noEmit`, `npm run lint` chain pass. HTML entities in JSX, explicit px sizes.

Design: https://claude.ai/artifact/JMCMkgHDDAxwSPNDPNw3VH (frozen; source on this branch)

## Inventory first
Before building: list every field, state and option these screens or words have today (Website and admin app, file:line), mark GAPs, and end with a coverage count (items covered / items found). Put it in the PR body under "## INVENTORY.md"; do not commit a file.
