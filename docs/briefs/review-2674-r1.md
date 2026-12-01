# REVIEW: website PR #2674 r1 (person template S3-1: DJ card + dancer card model, Sonnet build)

Repo 123constante/bachata-website. Review branch `claude/review-2674-r1` from origin/main. Docs only: write `docs/review/2674-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, under 120 lines (the review doc).
Design: S3-1 of the person page template (`docs/person-page/ARC.md` S3 on the PR branch). Pure model only, no view: `template/model.ts` builds a `dj` RoleCard (DJ name, genres, next 3 upcoming gigs, headline counts all upcoming gigs) and a `dancer` RoleCard (years dancing, dances as, styles, songs, achievements, partner block with years range + note, shown only when looking). About comes from `row.bio` only, never `get_public_dj_v1.bio`. Flag VITE_ENABLE_PERSON_TEMPLATE stays OFF. Also in scope: open-problem P275 N2 (dead cleanup/show lines in views.test.tsx).

## What to review
`git fetch origin claude/person-template-s3-model && git diff origin/main...FETCH_HEAD` (4 files: template/model.ts, __tests__/model.test.ts, __tests__/views.test.tsx, docs/person-page/ARC.md). Put the PR head sha in the doc as `head <sha>`.

Depth: QUICK (pure model, flag OFF, no saves). Check:
1. Gig rule matches the teacher class rule exactly (upcoming, not cancelled, London date rule via londonDate.ts, sort, max 3); the headline count uses the same upcoming filter. Past, cancelled, null start and same-day-earlier-time cases.
2. Partner years: min>max swapped, 0/null/negative/non-integer, min only (0 hidden), max only; `looking !== true` gives no block; empty lines list still shows title + note sensibly.
3. Real prod shapes (counts from LIVE: 27 DJs, 12 with no dj_name, genres max 1 entry, 3 bio; 196 dancers, songs 4, looking-for-partner 4, achievements 6). Every empty combination yields the right `emptyNote` and never a blank card; no field shown twice.
4. TypeScript: the RoleCard union still compiles for every consumer (`npx tsc --noEmit -p .` or the repo typecheck script); no remaining reference to the removed `'pending'` kind in src (`git grep -n "pending" -- src/modules/person-page`).
5. Tests: `npx vitest run src/modules/person-page` green; one new DJ test bites (break the max-3 slice, run, revert).
6. Copy: British English, no raw non-ASCII punctuation in strings that reach JSX.

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`.
