# BRIEF dancer-restore W3: dancer cards + dancer page wiring

Size: 5 files, 400 lines. Branch: claude/dancer-restore-w3. Needs W2b merged. Behind `flags.dancerRestore && flags.personTemplate`; switch off = exactly today.

## Do
1. `restore/DancerCards.tsx` (new): Dancer, Styles (Bachata / Salsa / Other, S5), Achievements, About me, partner, Details (WhatsApp, Facebook, Instagram, Website; new tab) in the mockup order; "No dancing details added yet." when empty (S4). Contacts come from `buildPublicDancerPage` (`dancer-app/public-page/model.ts`), no second copy. Never email or phone (S3). Long website cut with "..." (S9).
2. `restore/RestoreDancerPage.tsx` (new): TopRow, Header, Tabs, cards, About, JoinBox; loading, not-found ("Dancer not found." thrown) and failed (any other error, with retry) states from W2b. Team tab as live (S6). A failed side read hides only its part (S16, S17).
3. About / WhatsApp / languages: B3 is binding. The meaning of `publicPage` in `DancerProfile.tsx` and `loadPublicPage.ts` must not change; the restore page reads `get_public_dancer_extras_v1` itself when the loader did not.
4. `src/pages/DancerProfile.tsx`: choose the restore page when both flags are on, before the current template branch, including its error cases.
5. Tests (one new file): the FEATURE "Done when" 1-5, 8, 10 for the dancer page, with real shapes (no photo, no roots, no About, hidden WhatsApp, nameless).

6. CI rule: only seam files may import from `@/modules/dancer-app/` (tests exempt). Add the new files that import `dancer-app/public-page/model` to `seams` in `scripts/dancer-area-isolation-allowlist.json`, with a `seamNotes` reason each. That is the 5th file.

## Rules (all dancer-restore briefs)
- `Row` in `restore/Card.tsx` gets only cleaned `https:`, `http:` or `wa.me` hrefs; anything else is shown as plain text or not at all. Read the merged W2a/W2b parts before writing; do not rebuild them. The copy box heading is "Copy this link" (mockup wins over plan wording).
- New branch from origin/main. Read files from the brief branch with `git fetch origin brief/dancer-restore && git show FETCH_HEAD:<path>`. Never run `gh api` (it hangs on a permission prompt).
- Plan: `docs/plans/FEATURE-dancer-restore.md` (journeys, grid, decisions S1-S17, build rules B1-B5). Mockup (FROZEN): `docs/design/dancer-restore-mockup.html.md`. Exact CSS per case: `docs/design/dancer-restore/SPEC.md`. Build from the SPEC numbers, not from a description. If a screen cannot match, say so in the PR; do not invent.
- Max 5 files / 400 lines. PR body from the template with "## Verified" and "## Not verified". Never merge.
- Done when: `npx vitest run` for touched areas, `npm run typecheck` (NOT `tsc -p .`, which checks nothing here), `npm run check:dancer-area-isolation`, `node scripts/check-knip.mjs`, `npm run lint` chain pass. HTML entities in JSX, explicit px sizes.

Design: https://claude.ai/artifact/JMCMkgHDDAxwSPNDPNw3VH (frozen; source on this branch)

## Inventory first
Before building: list every field, state and option these screens or words have today (Website and admin app, file:line), mark GAPs, and end with a coverage count (items covered / items found). Put it in the PR body under "## INVENTORY.md"; do not commit a file.
