# BRIEF: organiser Home "N details missing" row is hidden for most organisers (P575)

Brief-version: 2
Design: unchanged approved row (PR #3558 prototype); this brief changes no markup, size, colour or word, only when the row shows
Size: 4 files, about 60 lines
Repo: 123constante/bachata-website. Base: origin/main. Branch claude/page-details-row (new). One PR. Never merge or approve.
Plan source: owner click 2026-12-23 "Build this: Pro".
Never run `gh api`. Read this brief with `git fetch origin brief/page-details-row && git show FETCH_HEAD:docs/briefs/BRIEF-page-details-row.md`.

## What main lacks
- Home shows the row when onboarding has things left, and when "answers left" is inside a closed More -- grep: onMoreToggle

## Why
1. `DetailsRow` hides while the onboarding "things left" banner would show, but that banner (GraceBanner) is drawn only on My events, never on Home.
2. `R4HomeMatch` hides the row whenever "N answers left" exists, but that line sits inside `R4HomeMore`, which starts closed.

## What to build
1. `src/modules/organiser/p3/r4/DetailsRow.tsx`: delete the onboarding status query, the hide-key read (`readHidden`, `hiddenOn`), the `graceShown` check and the imports and `useAuth` use that become unused. Fix the doc comment.
2. `src/modules/organiser/p3/r4/R4HomeMore.tsx`: make `open` controlled by the parent (props `open` and `onMoreToggle`), so it is one state. Markup unchanged. If another file also renders R4HomeMore, stop and report.
3. `src/modules/organiser/p3/r4/R4HomeMatch.tsx`: hold the More open state; pass `answersShown={showMore && moreOpen && !viewer && left > 0}`. Fix the "Rule 12" comment.
4. `src/modules/organiser/p3/r4/__tests__/DetailsRow.test.tsx` (and a Match home test if needed): remove the status mock and the obsolete status cases. Add tests that FAIL on origin/main: (a) onboarding things left + missing detail: row shows; (b) Match home with answers left and More closed: row shows; (c) More opened: "answers left" shows and the row does not; (d) More closed again: row is back. Run (a) and (b) against the old code and record the result.
5. Run: vitest for src/modules/organiser, tsc, `npm run lint`, `node scripts/check-knip.mjs`. Put a "Verified on real data" block in the PR body with an honest "Not verified". Prod counts (orchestrator, read-only, 2026-12-23): 59 of 73 live owner/manager seats have answers left.

## Failure list (each tested)
Door or viewer: no row. Page complete or only Website missing: no row. Own-page read fails or is loading: no row. More open with answers left: only one prompt. More open with no answers left: row stays.

## Files
- src/modules/organiser/p3/r4/DetailsRow.tsx
- src/modules/organiser/p3/r4/R4HomeMore.tsx
- src/modules/organiser/p3/r4/R4HomeMatch.tsx
- src/modules/organiser/p3/r4/__tests__/DetailsRow.test.tsx

## Do not touch
EventCalendar.tsx and the other density-exempt calendar files, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files (a new test file under r4/__tests__ is allowed).
