# REVIEW: website PR #2657 r1 (person template S2b view fixes, Sonnet build)

Repo 123constante/bachata-website. Review branch `claude/review-2657-r1` from origin/main. Docs only: write `docs/review/2657-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, under 150 lines (the review doc).
Design: spec = `docs/person-page/ARC.md` on main. No design work.

## What to review
`git fetch origin feat/person-template-s2b && git diff origin/main...FETCH_HEAD` (4 files: PersonTemplate.tsx, TeacherCard.tsx, pages/TeacherProfile.tsx, template/__tests__/views.test.tsx). Brief: `git fetch origin brief/feat/person-template-s2b && git show FETCH_HEAD:docs/briefs/person-template-s2b.md`. Put the PR head sha in the doc as `head <sha>`.

Depth: QUICK (views, flag OFF). Check:
1. Link rows (Instagram/Website): whole row is one `<a>`, 44 px min height, `target=_blank` with the model's `rel` (noopener present), visible focus ring, label then value, no nested interactive element, long URLs wrap (no horizontal overflow at 320 px).
2. More/Less: minWidth + minHeight 44 px, aria-expanded correct.
3. TeacherCard `classesState`: loading holds one 44 px row and hides empty note + "No classes coming up"; error shows a muted line and no false empty claim; default `loaded` keeps old behaviour for any other caller. TeacherProfile maps `!mounted || isLoading` -> loading, `isError` -> error: right when the query is disabled before mount (no stuck "loading" forever when the flag is OFF or the hook never enables?).
4. Rules: colours only from `tokens.ts`, no hex, no raw non-ASCII punctuation in TSX strings, OFF path of TeacherProfile untouched.
5. Tests would fail if the rule broke (each new test asserts the rule, not just render). Prototype restore in the More test is safe.
Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`.
