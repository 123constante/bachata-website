# REVIEW: website PR #2663 r1 (person template S3c: Julian loading height + classesStateOf, Sonnet build)

Repo 123constante/bachata-website. Review branch `claude/review-2663-r1` from origin/main. Docs only: write `docs/review/2663-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, under 100 lines (the review doc).
Design: spec = `docs/person-page/ARC.md` on main. This PR closes nit A, nit B and section 6 of docs/review/2660-r1.md (branch claude/review-2660-r1).

## What to review
`git fetch origin feat/person-template-s3c && git diff origin/main...FETCH_HEAD` (4 files: template/TeacherCard.tsx, template/__tests__/views.test.tsx, src/pages/TeacherProfile.tsx, docs/handover/person-template-s3b.md). Put the PR head sha in the doc as `head <sha>`.

Depth: QUICK (view only, flag OFF). Check:
1. Nit A: Julian shape (teacher, emptyNote set) loading and loaded render the same box (`m-0 py-3` > 19px content) with no "Next classes" wrapper while loading; heights equal (state numbers). Teacher with details: heading + one-row skeleton unchanged. Any state where emptyNote is set and classesState is 'error' now renders correctly (not blank, not the old wrapper by mistake)?
2. Nit B: `classesStateOf` matches the old inline expression for every input; table test bites (mutate to `isError ? 'error'` and run `npx vitest run src/modules/person-page/template`). Flag OFF path in TeacherProfile untouched.
3. Leftovers: stale comment above the removed `oneLineLoading`, redundant `cleanup(); show(...)` lines in the test. Nit only.
4. No raw non-ASCII punctuation in JSX; colours from tokens.ts.

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`.
