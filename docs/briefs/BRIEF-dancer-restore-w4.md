# BRIEF dancer-restore W4: teacher + DJ pages, same look

Size: 5 files, 400 lines. Branch: claude/dancer-restore-w4. Needs W3 merged. Same switches as W3; switch off = exactly today.

## Do
1. `restore/TeacherDjCards.tsx` (new): today's `template/TeacherCard.tsx` and `DjCard.tsx` content in the new look, using `restore/Card.tsx`. Flag sticker on both. About me ABOVE Next classes / events. DJ page never says "gigs" (says "events") and has no "DJ name" row (S14). Teacher contacts: whatsapp/phone are returned by the read but NOT shown.
2. `restore/RestoreRolePage.tsx` (new, or extend RestoreDancerPage if smaller): TopRow, Header, Tabs, card, list, JoinBox, loading / empty / "Classes could not load." / "Events could not load." / not-found / failed states per SPEC teacher-* and dj-* cases. Class and event lists: same read as today, future dates only.
3. `src/pages/TeacherProfile.tsx` and `src/pages/DJProfile.tsx`: choose the restore page when both flags are on.
4. Tests (one new file): FEATURE "Done when" 6, 8, 10.

## Rules (all dancer-restore briefs)
- `Row` in `restore/Card.tsx` gets only cleaned `https:`, `http:` or `wa.me` hrefs; anything else is shown as plain text or not at all. Read the merged W2a/W2b parts before writing; do not rebuild them. The copy box heading is "Copy this link" (mockup wins over plan wording).
- Only seam files may import from `@/modules/dancer-app/` (CI rule; `scripts/dancer-area-isolation-allowlist.json`). Do not import it here without a seam entry and `seamNotes` reason.
- New branch from origin/main. Read files from the brief branch with `git fetch origin brief/dancer-restore && git show FETCH_HEAD:<path>`. Never run `gh api` (it hangs on a permission prompt).
- Plan: `docs/plans/FEATURE-dancer-restore.md` (journeys, grid, decisions S1-S17, build rules B1-B5). Mockup (FROZEN): `docs/design/dancer-restore-mockup.html.md`. Exact CSS per case: `docs/design/dancer-restore/SPEC.md`. Build from the SPEC numbers, not from a description. If a screen cannot match, say so in the PR; do not invent.
- Max 5 files / 400 lines. PR body from the template with "## Verified" and "## Not verified". Never merge.
- Done when: `npx vitest run` for touched areas, `npm run typecheck` (NOT `tsc -p .`, which checks nothing here), `npm run check:dancer-area-isolation`, `node scripts/check-knip.mjs`, `npm run lint` chain pass. HTML entities in JSX, explicit px sizes.

Design: https://claude.ai/artifact/JMCMkgHDDAxwSPNDPNw3VH (frozen; source on this branch)

## Inventory first
Before building: list every field, state and option these screens or words have today (Website and admin app, file:line), mark GAPs, and end with a coverage count (items covered / items found). Put it in the PR body under "## INVENTORY.md"; do not commit a file.

## Carried from W3 (merged, main c152a7bb0) - do the same here
- Tabs: pass roles through `visibleRoles(roles, flags.teacherDetail)` (`@/lib/searchEntities`), so no Teacher tab while teacher pages are closed. See `restore/RestoreDancerPage.tsx`.
- Tabs keep the live Team tab (last) when the person has a team, as `RestoreDancerPage` does (`RoleAndTeamTabs`); move it to a shared file only if that fits the file limit. Order comes from `TAB_DRAW` in `restore/Header.tsx`.
- Not found: keep the Back link, hide Share (`TopRow showShare={false}`).
- No `JoinBox` while loading, failed or not-found.
- Do not add files under `docs/handovers/`.
