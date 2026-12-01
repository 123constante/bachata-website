# REVIEW: website PR #2660 r1 (person template S3b views: link underlines + view nits, Sonnet build)

Repo 123constante/bachata-website. Review branch `claude/review-2660-r1` from origin/main. Docs only: write `docs/review/2660-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, under 120 lines (the review doc).
Design: spec = `docs/person-page/ARC.md` on main. Owner click 2026-12-01: underline Instagram/Website values and class names always (not on hover only); NO underline on Back or the tabs.

## What to review
`git fetch origin feat/person-template-s3b && git diff origin/main...FETCH_HEAD` (5 files: template/PersonTemplate.tsx, template/TeacherCard.tsx, template/__tests__/views.test.tsx, src/pages/TeacherProfile.tsx, docs/handover/person-template-s3b.md). Nits addressed are N1-N4 of docs/review/2657-r1.md on branch claude/review-2657-r1. Put the PR head sha in the doc as `head <sha>`.

Depth: QUICK (view only, flag OFF). Check:
1. Underline: on IG/Website value spans and class names only; not on Back, tabs, row labels. Underline colour/contrast fine on the card background; focus ring (PT_FOCUS) still visible.
2. Julian shape (teacher, no styles/details, emptyNote set): loading state is one line, no "Next classes" heading, and its height does not jump when it settles to the loaded empty note (compare loaded empty-note markup height vs the 19px + py-3 loading block). Teacher with styles: heading + one-row skeleton as before.
3. TeacherProfile.tsx: `timeline.isError && !timeline.data` -> 'error' only with no data; a background refetch error keeps the loaded classes. Flag OFF path in TeacherProfile untouched.
4. Each N1-N4 from 2657-r1: fixed / not fixed / not needed.
5. Tests would fail if each rule broke (mutate and run `npx vitest run src/modules/person-page/template`). Source-slice assertions on BackRow/Tabs: do the function names they slice between exist, so the slice is not empty? No raw non-ASCII punctuation in JSX; HTML entities used.
6. Is `docs/handover/person-template-s3b.md` fine to land? Nit only.

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`.
