# Brief: cleanup sweep, person template (no behaviour change)

Repo: Website. Branch: claude/sweep-person-template. One PR, behaviour must NOT change. Files only under `src/modules/person-page/template/`.

## Changes (exact)
1. `model.ts:14` `export const MAX_NEXT_CLASSES = 3;` -> drop `export` (only used in model.ts).
2. `model.ts:88-90` `export type TemplateTab`, `TemplateLink`, `TemplateClassRow` -> drop `export` on each (proved: used only inside model.ts). Before dropping each, run `git grep -n "<Name>" -- src` and keep `export` if any other file imports it.
3. `tokens.ts:26` delete `export type Tokens = typeof tokens;` (zero importers; grep `\bTokens\b` in src first, confirm no import of it from this file).
4. `TeacherCard.tsx:75` inline `const settled = classesState === 'loaded';` into its single use at line ~80 (`card.emptyNote && classesState === 'loaded'`).

## Not in scope
Do NOT touch DjCard loading skeleton, month-name arrays, or the repeated chip `<li>` (owner left these). No new features.

## Check
`npm run test:unit -- person-page`, `npx tsc --noEmit`, `npm run lint`. Source files over 2 KB: edit with `scripts/safe-edit.py` (see CLAUDE.md "File-write safety"). PR body: "Removed: 4 exports, 1 type, 1 variable. Grep proved each." Max 5 files, 400 lines.

Size: 2 files, 10 lines.
Design: none, no visual change (removes unused exports only; design mockup not applicable).
