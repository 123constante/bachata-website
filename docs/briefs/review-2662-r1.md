# REVIEW: website PR #2662 r1 (Gig Poster live fix B: My page in the poster paper look, incl. r1 fixes)

Repo 123constante/bachata-website. Review branch `claude/review-2662-r1` from origin/main. Docs only: write `docs/review/2662-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, under 100 lines (the review doc).
Design: approved round-2 poster design https://claude.ai/artifact/ALPpq3FdfgEAjBMYwPLCLw . The look is LIVE (VITE_ENABLE_GIG_POSTER on in prod); this is a fix-forward PR. Live bug it fixes: /app/page was unreadable inside the poster shell (white title on cream, dark text on dark cards).

## What to review
`git fetch origin claude/gig-poster-fix-mypage && git diff origin/main...FETCH_HEAD` (3 files: screens/page/PageScreen.tsx, screens/page/posterPage.css, screens/page/__tests__/posterPage.test.tsx). Put the PR head sha in the doc as `head <sha>` (expected bdff449).

Depth: QUICK (look-only, no saves, no DB). Check:
1. Every text on /app/page has readable contrast in the poster look (title, cards, views line, error/empty/no-profile states, way-out rows). Flag-off PageScreen renders exactly as before (classes only added behind the poster selector).
2. `.page-poster-state > a, > button` rule hits only the error state's own Try again + MessageUsLink, not NoProfileWayOut rows; views detail is muted (`.page-poster-views [data-testid="page-views-detail"]`).
3. CSS scoped under `.dancer-app[data-look="poster"]` only.
4. Tests bite (`npx vitest run src/modules/dancer-app/screens/page`); known amber from the r1 delta check: pill test should also assert message-us + Try again are direct children; views test is a selector pin only. Say if still true (nit, not block).
5. No raw non-ASCII punctuation in JSX (`npm run check:mojibake`).

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`.
