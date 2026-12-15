# BRIEF dancer-restore W5a: styles grouped by family (teacher + dancer)

Size: 4 files, 250 lines. Branch: claude/dancer-restore-w5a. Switch: `dancerRestore && personTemplate` (same as W3/W4); switch off = exactly today.

Design: https://claude.ai/artifact/JMCMkgHDDAxwSPNDPNw3VH (frozen; source on this branch)

Owner decision 2026-12-15 (picture page https://claude.ai/artifact/YANYvMQsF1wWidBNbs9o4v, option C): the teacher page shows a Styles box grouped like the dancer page, but EVERY bachata style sits under Bachata, never under "Other".

## Do
1. `restore/DancerCards.tsx`: replace `styleFamilies` with one shared grouping used by BOTH the dancer Styles box and the teacher Styles box (never two copies). Groups, drawn in this order, empty ones skipped: **Bachata, Salsa, Other dances, Skills**. Rules, on the lower-cased, trimmed, space-collapsed name:
   - Starts with `bachata ` or `bachata`: Bachata. Rest is the name ("Bachata Sensual" -> Sensual; bare "Bachata" -> General).
   - Bare bachata styles: `sensual`, `dominican`, `dominican bachata` (-> Dominican), `moderna`, `traditional`, `tradicional` (-> Traditional), `fusion`, `influence` -> Bachata.
   - Starts with `salsa`: Salsa ("Salsa On1" -> On1; bare Salsa -> General).
   - Skills: `musicality`, `footwork`, `body movement`, anything containing `styling`, `shines`, `technique`.
   - Everything else (Zouk, Kizomba, Tarraxo, Urban kiz, Cha cha cha, typed junk): Other dances.
   - Show names with a capital first letter, keep the rest as saved. No repeats within a group.
2. `restore/TeacherDjCards.tsx`: teacher page = Teacher box (Years teaching only) + a SEPARATE "Styles" box using the shared grouping, same markup and CSS as the dancer Styles box (SPEC.md `.fam`). No styles: no Styles box. Teacher box with neither years nor styles keeps today's one-line empty note. Also fix the month label: add `letterSpacing: '.5px'` (SPEC.md month label).
3. Update `restore/DancerCards.tsx` tests: `__tests__/restoreDancerPage.test.tsx` (the existing styleFamilies case now expects the new groups) and `__tests__/restoreRolePages.test.tsx` (teacher cases). Table-driven over these REAL prod shapes: all bare ("Moderna", "Fusion", "Dominican bachata", "Traditional", "Sensual"), mixed ("Bachata Sensual", "Moderna", "Salsa On1", "Zouk"), all prefixed, with skills ("Musicality", "Footwork", "Ladies styling"), one with no styles, junk ("ghghg").

## Rules
Read `docs/briefs/BRIEF-dancer-restore-w4.md` "Rules (all dancer-restore briefs)" and obey them (cleaned hrefs, isolation, no `gh api`, no docs/handovers, entities in JSX, px sizes). Group names are plain words; no "gigs". Max 5 files / 400 lines. Never merge. PR body from the template with "## Verified" and "## Not verified".
Mockup is FROZEN; group label "Other" on the dancer Styles box becomes "Other dances" by owner click above. Anything else that differs from SPEC: say so in the PR.
Done when: `npx vitest run` for touched areas, `npm run typecheck`, `npm run check:dancer-area-isolation`, `node scripts/check-knip.mjs`, `npm run lint` chain.
