Branch: claude/gig-poster-s1-nav-v2
Size: 2 files, 60 lines
Brief-version: 2
Model: sonnet
Lane: normal

# WEBSITE: Gig Poster part 1, slice S1 FIX -- poster top bar must be opaque; strip fixes (review BLOCK on #2601)

Replaces PR #2601 (independent review BLOCK). Start FROM that PR's branch, not main:
`git fetch origin claude/gig-poster-s1-nav && git checkout -b claude/gig-poster-s1-nav-v2 origin/claude/gig-poster-s1-nav`.
Original brief: issue #2596. Review: `git fetch origin claude/review-2601-r1 && git show FETCH_HEAD:docs/review/2601-r1.md`.
Read this brief with `git fetch origin brief/gig-poster-s1-nav-v2 && git show FETCH_HEAD:docs/briefs/gig-poster-s1-nav-v2.md`. NEVER run `gh api`.

## What main lacks
- An opaque poster header (gigPoster.css is not on main yet) -- grep: gp-header-paper

## Files
- `src/modules/dancer-app/theme/gigPoster.css` (new on main; start from the #2601 branch)
- `src/modules/dancer-app/shell/__tests__/gigPosterShell.test.tsx` (new on main; start from the #2601 branch)

## Build
1. BLOCK fix: `.dancer-app[data-look="poster"] .da-header` is `position: sticky` (theme/dancer.css), so `background: transparent` lets content scroll under the bar. Give it the paper: `background-color: var(--b-bg)` + the same dotted `background-image`/`background-size` as the root rule. Add a comment containing `gp-header-paper` explaining why.
2. Active tab: the old orange gradient bar still draws inside the red stamp. Add `.dancer-app[data-look="poster"] .gp-bb .da-tab::before, .dancer-app[data-look="poster"] .gp-bb .da-tab::after { content: none; }` (check theme/dancer*.css for which pseudo draws it; kill only that).
3. `.da-content` bottom padding: `calc(110px + env(safe-area-inset-bottom))`.
4. 4 tabs (view-only buyer keeps the Tickets tab) must fit 390px with no horizontal scroll: change `.gp-bb .da-tab` `min-width: 88px` to `min-width: 0; flex: 1 1 0;` and keep font-size 27px but allow `font-size: 22px` when the strip has 4 tabs (`.gp-bb:has(> :nth-child(4)) .da-tab` or the wrapper's equivalent; check the real DOM: tabs may be wrapped). Tap height stays >= 44px.
5. Test: add assertions that the strip renders 4 tabs when the tickets tab is kept and still has aria-current on the active one. Keep every existing assertion green.
Every rule stays scoped under `.dancer-app[data-look="poster"]`. Do not change DancerAppShell.tsx.

## INVENTORY.md / coverage
Coverage: shell test covers 3-tab and 4-tab strips; CSS-only fixes are checked in the planner's 390x844 walk.

## Do not touch
DancerAppShell.tsx, theme/dancer.css, theme/dancer-color.css, decorativeFonts.ts, calendar/*, dialog.tsx, supabase/**, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
`npm run typecheck` green; `npx vitest run src/modules/dancer-app/shell` green (paste output); PR opened on the Branch above, body from the PR template, says "Replaces #2601", flag OFF, "Not verified: browser walk (planner runs it)".
