Branch: claude/dancer-fields-s5c2-show
Size: 5 files, 250 lines
Brief-version: 2

## What main lacks
- extends: public readers still show achievements as plain text with no year; the column `dancing_role_details.achievements_dated` ([{text, year|null}]) now holds every dancer's list. -- grep: highlights: view.achievements

## Files
- src/modules/profile/dancerPublicProfile.ts
- src/modules/dancer-app/public-page/model.ts
- src/modules/dancer-app/public-page/DancerPageM1.tsx
- src/modules/person-page/template/model.ts
- src/modules/person-page/hub/model.ts

## Goal
Dancer fields S5c part 2: show the year next to each achievement on the public dancer page (M1 list look, design mockup M1, canvas https://claude.ai/artifact/HuZq8dc1RKUwbstWvj42wd), the person template dancer card and the hub. Switch: reuse the existing flags only (dancerPageFieldsFlag for the page, existing template/hub switches); flag OFF = nothing changes.

## Checklist
1. First CHECK that the public read (DANCER_PUBLIC_COLS select in dancerPublicProfile.ts) may select `achievements_dated` (column grants: grep the admin repo migrations, or run `node ~/.claude/bin/prod-sql.mjs --read` on information_schema column grants for anon). If anon cannot read it, STOP and say so in the PR body; do not guess.
2. dancerPublicProfile.ts: add the column to the select, `achievementsDated: {text, year|null}[]` on the view (normalised: trimmed text, integer year or null, max 4). Keep `achievements: string[]`; when dated is empty fall back to the legacy texts (overlap release).
3. One shared formatter `achievementLine({text, year})` -> "Text (2023)" or "Text"; used by page model `highlights`, template card and hub (first 2). Never two copies.
4. Order: as stored. Empty list = row hidden as today.
5. Tests table-driven: shapes = dated with years, dated mixed null years, dated empty + legacy only, both empty, 4 items, text with HTML-looking characters (rendered as text).
6. Run unit tests on touched files, `npm run lint`, `npm run check:bundle-budget`.

## Verified on real data (PR body)
Shapes: 6 dancers with achievements, all year null today (so output equals plain text), after owner edits some have years. Not verified: browser walk (owner-click walk; switches off).

## Rules
Push once. One PR. Bot-authored PR. Stopping rule: one independent review, one fix round. Do not touch the edit screen (part 1).
