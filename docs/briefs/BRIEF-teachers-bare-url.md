# BRIEF: /teachers must not say "No teachers listed in that city yet" (P634)

Repo: 123constante/bachata-website. Base: origin/main. Branch: claude/teachers-bare-url.
Size: 3 files, 80 lines
Brief-version: 2

## What main lacks
- extends: Bare /teachers never redirects to a city when VITE_ENABLE_PEOPLE_SSR is on (app/routes/list.teachers.tsx renders Teachers with no slug). PRs #1049 and #3250 did not cover this. -- app/routes/list.teachers.tsx
Do NOT run `gh api` (it blocks on a permission prompt). Read this brief with `git fetch` + `git show FETCH_HEAD:<path>`.

## Bug (live, seen 2026-12-23 at 390x844)
`/teachers` shows every visitor "No teachers listed in that city yet. Know one? Tell us / Showing teachers in London instead."
Cause: with VITE_ENABLE_PEOPLE_SSR on, `app/routes/list.teachers.tsx` renders `<Teachers />` on `/teachers` after hydration. There is no `:slug`, so `resolveTeachersCity('')` returns mode `unknown`. The `TeachersCityRedirect` in `AnimatedRoutes.tsx` never runs for this route.

## Required behaviour
Bare `/teachers` behaves as `src/modules/teachers-directory/teachersRedirect.ts` documents: the visitor goes to their city's list, else London. No fallback note on the way. Reuse the existing `TeachersCityRedirect` (same behaviour as the flag-off catchall route); do not write a second redirect rule. The server-rendered head and list before hydration stay as they are. Query string and hash survive the redirect if the existing redirect keeps them. Back from the city page must not bounce the visitor into a loop (replace, not push).
Also make sure no other path can reach the `unknown` note with an empty slug.

## Files
- app/routes/list.teachers.tsx
- src/modules/teachers-directory/TeachersCityRedirect.tsx (only if needed)
- src/modules/teachers-directory/__tests__/ (one test that fails on origin/main and passes after)
Do not redesign or restyle anything on the page. A rebuild of its look is a separate job.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: the redirect works with no session and goes to London when no city is known.
- No signal: n/a because the change only picks a URL; the city page keeps its own load error and Try again.
- Reload or Back: reload lands on the same city page; Back from it returns to the page before /teachers.
- Second save: n/a because nothing is saved.
- Account type: n/a because the redirect does not read the account type.
- Off or not loaded: with VITE_ENABLE_PEOPLE_SSR off the catchall route behaves as today; while the visitor's city is still loading, no fallback note shows.

## Before the last push
Run the tests you touched, typecheck, lint, and check perf-budgets (this route's bundle). Add the "Verified on real data" block to the PR body from the repo template.
