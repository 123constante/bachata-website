# REVIEW: website PR #2790 r1 (person template fix 5a: class tile month, year in date line, teacher empty note)

Repo 123constante/bachata-website. Review branch `claude/review-2790-r1` from origin/main. Docs only: write `docs/review/2790-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, under 100 lines (the review doc).
Design: spec = `docs/person-page/ARC.md` on main. No design work.

## What to review
`git fetch origin claude/person-template-fix5a && git diff origin/main...FETCH_HEAD`. Head must be bf402fa66; write "head bf402fa66" in the doc. 4 files in src/modules/person-page/template/ (flag personTemplate OFF by default).

Depth: QUICK. Check:
1. Class tile shows month (JAN..DEC) over day; month from the London wall day (wallDayOf), same source as day. No off-by-one at month/year edges, null-safe.
2. Date line carries the year ("Thursday 11 February 2027") for class rows only; dateLabel unchanged for other callers (git grep other users).
3. Teacher empty note text changed; the loading-skeleton branch removal in TeacherCard.tsx: does the empty card now show nothing wrong while classes load (settled logic)? Closes the "one-line skeleton then jumps" nit.
4. Tap targets still >=44 on the row, tile minWidth/minHeight 40 explicit px, no non-ASCII punctuation in TSX strings, colours from tokens only.
5. Tests: would fail if month/year/empty note broke. Run `npx vitest run src/modules/person-page` if node_modules available; state if not run.
Verdict line at top: `## Verdict: PASS` / `PASS WITH NITS` / `BLOCK`.
