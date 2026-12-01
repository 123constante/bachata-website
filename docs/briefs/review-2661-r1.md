# REVIEW: website PR #2661 r1 (Gig Poster live fix A: Home Share opens share sheet; top bar calendar icon)

Repo 123constante/bachata-website. Review branch `claude/review-2661-r1` from origin/main. Docs only: write `docs/review/2661-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, under 100 lines (the review doc).
Design: approved round-2 poster design https://claude.ai/artifact/ALPpq3FdfgEAjBMYwPLCLw . The look is LIVE (VITE_ENABLE_GIG_POSTER on in prod); this is a fix-forward PR.

## What to review
`git fetch origin claude/gig-poster-fix-share-topbar && git diff origin/main...FETCH_HEAD` (6 files: home/poster/PosterHomePlain.tsx + test + posterHomePlain.css, shell/DancerAppShell.tsx + shell/__tests__/gigPosterShell.test.tsx, theme/gigPoster.css). Put the PR head sha in the doc as `head <sha>` (expected 670d40e).

Depth: QUICK (look-only, no saves, no DB). Check:
1. Home "Share my page" calls navigator.share when present; when absent or rejected (user cancel = AbortError) there is a sensible fallback (copy/visible link), no unhandled promise rejection, no crash; "Preview my page" still navigates.
2. Top bar: site link is a calendar icon + arrow, no words, has an accessible name, tap target >= 44px, does not overlap the bell at 390px width. Flag-off shell unchanged.
3. CSS scoped under the poster look selector only (nothing leaks to flag-off or to the organiser area).
4. Tests bite (mutate the share call away and run `npx vitest run src/modules/dancer-app/screens/home/poster src/modules/dancer-app/shell`).
5. No raw non-ASCII punctuation in JSX (`npm run check:mojibake`).

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`.
