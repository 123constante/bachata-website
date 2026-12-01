# FIX: website PR #2667 r1 nits (person template Midnight colours)

Repo 123constante/bachata-website. Work ON the PR branch `feat/person-template-midnight` (PR #2667). Never merge or approve. Never run `gh api`.
Review to act on: file `2667-r1.md` in the review folder on branch `claude/review-2667-r1` (`git fetch origin claude/review-2667-r1 && git show FETCH_HEAD:docs/review/2667-r1.md`). Fix N1, N2, N3 only.

Size: max 5 files, under 80 changed lines. Flag VITE_ENABLE_PERSON_TEMPLATE stays OFF. Look-only.

## N1: page ground
- `src/modules/person-page/template/PersonTemplate.tsx`: DROP `minHeight: '100vh'` from the root div style.
- `src/components/layout/pageGrounds.ts`: add `'person'` to `GroundPalette` and a `person` entry `{ base: '#0B1426', wash: { background: '#0B1426' } }` with a one-line comment (= person-page template tokens.ground, pinned by a test). Do NOT import template tokens there (file is in every route's first load; keep the hex literal, same pattern as `teacher`/`wall`).
- PersonTemplateShell passes `gradientPalette="person"` to GlobalLayout.
- Test in `src/modules/person-page/template/__tests__/model.test.ts`: `PAGE_GROUNDS.person.base === tokens.ground` (case-insensitive).
- Check no switch/exhaustive map over GroundPalette breaks (`git grep -n GroundPalette -- src`); tsc 0 errors.

## N2: stale text
- PersonTemplate.tsx `LINK_UNDERLINE` comment: ratio now accentText on card.bg 9.43:1.
- `docs/person-page/ARC.md` prose (around lines 21, 25, 39, 44, 45) that still says light ground / white cards / green accent / white ring / initials on green: rewrite to Midnight (navy ground #0B1426, navy cards #13203A, amber accent #FFA600, accentText #FFB84D). Tokens table already right.

## N3: test
- Add `#FFFFFF`, `#D5DBE3`, `#E5E9EE`, `#111827`, `#4B5563`, `#374151`, `#6B7280` to the "holds none of the old green/grey values" list.

## Done when
`npx vitest run src/modules/person-page/template src/components/layout` green; `npx tsc --noEmit -p .` 0 errors in touched files; `npm run check:mojibake` green. Push to `feat/person-template-midnight`; final commit subject ends with the done marker from the prompt. Add to the PR body a line `r1 nits N1-N3 fixed at <sha>`.
