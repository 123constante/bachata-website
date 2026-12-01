# Brief: Person template S3-3a: dancer card view (flag off)
Brief-version: 2
Branch: claude/person-template-s3-3a-dancer-view
Size: 2 files, ~230 lines
Model: sonnet (view only behind a flag that is OFF; no I/O, no saves)
Design: owner-approved mockup canvas https://claude.ai/artifact/KjwRuYpoby1CdCnhbkdLPN ("Person page template", boards J-dj / J-dancer, K-dancer, Main); look source https://claude.ai/artifact/HuZq8dc1RKUwbstWvj42wd board M1-list; spec docs/person-page/ARC.md.

## Goal
Person page template (spec: `docs/person-page/ARC.md`, switch `VITE_ENABLE_PERSON_TEMPLATE`, OFF in prod). S3-1 (#2674) made the dancer card real in the MODEL; S3-2a added the shared `CardHead` in `TeacherCard.tsx`. This slice draws the dancer card (view only; page wiring is S3-3b). Starts AFTER S3-2a is merged (it imports `CardHead`). No page file, no model change, no RPC.

## What main lacks
- No dancer card view: `RoleCard` kind `dancer` has no component -- grep: DancerRoleCard

## Files
Only these 2:
1. `src/modules/person-page/template/DancerRoleCard.tsx` (new)
2. `src/modules/person-page/template/__tests__/dancerRoleCard.test.tsx` (new)

## What to build
0. Inventory first: the dancer card's field list is the ARC Sources row "Dancer card" (`docs/person-page/ARC.md:93`) plus the `dancer` RoleCard type in `template/model.ts` (headline, rows, styles, songs, achievements, partner { title, lines, note }, emptyNote). That list is the INVENTORY.md for this slice (no new file); report coverage (covered / total) in the PR body.
1. `DancerRoleCard({ card }: { card: Extract<RoleCard, { kind: 'dancer' }> })`, same card frame as `TeacherCard` (`cardStyle`, `labelStyle`, tokens), in this order:
   - `CardHead` with 'Dancer' + headline ("6 years dancing").
   - `emptyNote` set: one muted line `pt-empty-note`, nothing else.
   - rows ("Dances as"): label then value, `pt-dancer-rows`.
   - "Styles" chips (wrap, no "+N"), `pt-styles`.
   - "Favourite songs": a plain list, one per line, full text (wraps, never truncated), `pt-songs`.
   - "Achievements": a plain list, one per line, full text, `pt-achievements`.
   - Partner block `pt-partner` only when `card.partner`: title as a small heading, then each line label then value, then the note as a paragraph. N3 (review 2674-r1): a block with no lines and no note is the title line only, with no empty box, no divider and no extra padding below it.
   - A divider (`1px solid t.rowLine`) between sections that are both shown, never above the first one.
   - Section labels sentence case; HTML entities in JSX; no hex (tokens only); text sizes px.
2. Tests (`dancerRoleCard.test.tsx`, built from `personTemplateModel` with `role: 'dancer'`, never hand-made cards):
   - full shape (years, role, 3 styles, 2 songs, 2 achievements, partner looking 2 to 5 years, levels, goals, note): every section in order; partner shows 'Partner experience' '2 to 5 years'.
   - Kike & Nahir shape: long About is NOT this card; card has years + 1 achievement only: only head + achievements, no empty sections, no stray dividers.
   - looking with no other partner fields: `pt-partner` holds only 'Looking for a partner' (N3).
   - not looking but partner fields filled: no `pt-partner`.
   - `dancer: null`: only 'No dancing details added yet.'.
   - a 200-character song and achievement render in full (no ellipsis, no `truncate` class).
   - no hex colour and no raw non-ASCII in `DancerRoleCard.tsx` (read the file, same check as `views.test.tsx` "no hex colour").

Prod facts (2026-12-01, counts only): 196 dancers; songs 4, looking for partner 4 (2 with no years range), achievements 6, bio 9.

## Rules
- Do not edit `TeacherCard.tsx`, `views.test.tsx` or `model.ts` (S3-2a owns them); import only.
- Files over 2 KB go through `scripts/safe-write.py` / `safe-edit.py` (the pre-write hook prints the call). Read this brief with git, never `gh api`.
- No other file. If a 3rd file is needed, stop and explain in the PR.

## Checklist
- [ ] `npx vitest run src/modules/person-page` green
- [ ] `npx tsc -p tsconfig.app.json --noEmit` 0 errors in branch files
- [ ] PR body from the template; Risk line: `look-only, flag off (view, not wired)`; Verified block lists the prod counts; "Not verified: page wiring (S3-3b), 390x844 walk".
- [ ] Open ONE PR, do not merge.
