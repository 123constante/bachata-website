# REVIEW: website PR #2680 r1 (person template S3-2a: DJ card view + model nits, Sonnet build)

Repo 123constante/bachata-website. Review branch `claude/review-2680-r1` from origin/main. Docs only: write `docs/review/2680-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 files, 120 lines (the review doc).
Design: S3-2a of the person page template (spec `docs/person-page/ARC.md`; approved canvas https://claude.ai/artifact/KjwRuYpoby1CdCnhbkdLPN board J-dj). The builder's brief: `git fetch origin brief/person-template-s3-2a-dj-view && git show FETCH_HEAD:docs/briefs/person-template-s3-2a-dj-view.md` -- review against it. View only, not wired to any page; flag VITE_ENABLE_PERSON_TEMPLATE stays OFF.

## What to review
`git fetch origin claude/person-template-s3-2a-dj-view && git diff origin/main...FETCH_HEAD` (5 files: template/model.ts, template/TeacherCard.tsx, template/DjCard.tsx new, __tests__/model.test.ts, __tests__/views.test.tsx). Put the PR head sha in the doc as `head <sha>`.

Depth: QUICK (view + pure model, flag OFF, no saves). Check:
1. N1: DJ headline uses the shared `countLabel` (facts/index.ts) -- 0 and 1 give null, 2+ give 'N gigs coming up'; counts every upcoming gig, not only the 3 shown. No own `plural` wording left.
2. N2: `partnerYears(0, 0)` -> null; the rest of the years table unchanged.
3. TeacherCard refactor (CardHead / NextEvents): teacher DOM, text and test ids unchanged. Prove it: every pre-existing teacher test in views.test.tsx unchanged in the diff and green. Compare rendered teacher markup before/after if any doubt.
4. DjCard follows the brief's layout rules: empty-note rule (loading = one-line skeleton, loaded = muted line), DJ name row only when set, genre chips only when present, error line hides the empty note, max 3 gig rows soonest first, links to `/event/:id`. Real prod shapes: 27 DJs, 6 with genres (max 1 each), 12 with no DJ name -- every combination gives a non-blank card and no field twice.
5. Tests built from `personTemplateModel` (never hand-made cards); one new DJ test bites (break something, run, revert).
6. `npx vitest run src/modules/person-page` green; `npx tsc -p tsconfig.app.json --noEmit` 0 errors in branch files.
7. Rules: no hex outside tokens.ts; HTML entities in JSX, no raw non-ASCII punctuation; tap targets explicit px; DjCard.tsx in the no-hex/no-non-ASCII file list.

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`.
