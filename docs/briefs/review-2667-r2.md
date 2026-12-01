# REVIEW: website PR #2667 r2 (QUICK re-check of r1 nit fixes, person template Midnight colours)

Repo 123constante/bachata-website. Review branch `claude/review-2667-r2` from origin/main. Docs only: write `docs/review/2667-r2.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, under 60 lines (the review doc).
r1 = `docs/review/2667-r1.md` on branch `claude/review-2667-r1` (PASS WITH NITS: N1 drop root minHeight + add PAGE_GROUNDS person navy; N2 stale ARC/comment; N3 old-value test list). Flag VITE_ENABLE_PERSON_TEMPLATE stays OFF; look-only change.

## What to review
`git fetch origin feat/person-template-midnight` then `git diff 7fa41f9 FETCH_HEAD` (nit fix: ARC.md, src/components/layout/pageGrounds.ts, template/PersonTemplate.tsx, template/__tests__/model.test.ts). Put the PR head sha in the doc as `head <sha>` (expect 5c27895).

Depth: QUICK. Check:
1. Each r1 nit N1-N3 closed? One line each.
2. New `person` GroundPalette: every consumer of GroundPalette / PAGE_GROUNDS / `gradientPalette` (grep src) still type-checks and no exhaustive switch or Record elsewhere misses `person`. Run `npx tsc --noEmit -p .` (or the repo typecheck script).
3. Without root minHeight: on a short page at 390x844 does the area below the card show navy (from the ground on html/body), not a light band? Read GlobalLayout `gradientPalette` + `fitContent` handling to confirm.
4. Pages NOT using the template (other GlobalLayout pages) unchanged.
5. `npx vitest run src/modules/person-page/template src/components/layout` green.

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`.
