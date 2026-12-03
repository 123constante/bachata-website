# REVIEW: website PR #2791 r1 (person template fix 5b: role tab links use slug, fall back to id)

Repo 123constante/bachata-website. Review branch `claude/review-2791-r1` from origin/main. Docs only: write `docs/review/2791-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, under 100 lines (the review doc).
Design: spec = `docs/person-page/ARC.md` rule 3 on main. No design work.

## What to review
`git fetch origin claude/person-template-fix5b && git diff origin/main...FETCH_HEAD`. Head must be 80f0e4ca7; write "head 80f0e4ca7" in the doc. Files in src/modules/person-page/template/ and the 3 profile pages (flag personTemplate OFF by default).

Depth: QUICK. Check:
1. model.ts tab hrefs use the slug the page was opened with; fall back to the id when slug is absent, empty or whitespace. Never `/teachers/undefined` or `/teachers/`.
2. Team (organiser) tab unchanged (still hrefFor).
3. The 3 pages (TeacherProfile, DJProfile, DancerProfile) pass the resolved slug into PersonTemplate. Check it is the slug from the route and that it matches roleSwitch.ts rolePagePath(role, slugOrId). Check hrefForRole in badges.ts teacherPagesOpen logic still holds.
4. Flag-off render unchanged (no change to legacy paths). No non-ASCII punctuation in TSX strings.
5. Tests: table-driven; would fail on the unfixed code (state whether you ran them against origin/main). Run `npx vitest run src/modules/person-page` if node_modules available; state if not run.
Verdict line at top: `## Verdict: PASS` / `PASS WITH NITS` / `BLOCK`.
