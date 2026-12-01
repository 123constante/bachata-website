Branch: claude/gig-poster-s7-fix3
Size: 3 files, 60 lines
Brief-version: 1
Model: sonnet
Lane: normal

# WEBSITE: Gig Poster S7 plain Home -- history error line + retry (flag OFF)

S7 (PR #2650) is merged. Review r3 nit 2: with the going switch OFF (production), if `useMyNumbers` errors, `went` is null and the history block shows "Loading..." forever, with no retry and no words. Fix it on a NEW branch from `main`. Flag off = Home exactly as today.
Design spec (plain Home section): `git show origin/brief/gig-poster-s5-me:docs/design/gig-poster-part1b.md`.
Read: `git fetch origin claude/review-2650-r3 && git show origin/claude/review-2650-r3:docs/review/2650-r3.md` (finding 2). NEVER run `gh api`.

## What main lacks
- a history error state in the poster plain Home -- grep: `poster-plain-hist-error` in src/modules/dancer-app (none today)

## Files
- `src/modules/dancer-app/screens/home/HomeScreen.tsx` (only the `<PosterHomePlain ...>` element ~line 157: pass `wentError={numbers.isError}` and `onRetryWent={() => numbers.refetch()}`; touch nothing else)
- `src/modules/dancer-app/screens/home/poster/PosterHomePlain.tsx`
- `src/modules/dancer-app/screens/home/poster/__tests__/PosterHomePlain.test.tsx`

## Fix
1. Add optional props `wentError?: boolean; onRetryWent?: () => void`.
2. In the `!historyKnown` branch: if `wentError` and the going list is not known (`!listKnown`) and not loading, show the same `.hist` block with kick "Your dance history", the line "Could not load your history." (class `load`, `data-testid="poster-plain-hist-error"`, `role="alert"`) and a "Try again" button (`data-testid="poster-plain-hist-retry"`, `type="button"`, min-height 44px in px, existing poster button look) calling `onRetryWent`. Otherwise keep the current Loading line.
3. Never show the brand-new screen or the full nudge in the error state (they already need `brandNew`; keep it so).
4. Test rows: `on:false, went:null, wentError:true` shows the error line and Try again, not Loading, not 03B; clicking Try again calls `onRetryWent` once; `on:false, went:null, wentError:false` still shows Loading; flag-off wiring unchanged. Run the error row against main first; say in the PR body it failed before.
5. PR body from the template (no TO FILL). Put handover words in the PR body; add NO file under docs/.

## Do not touch
homeGoing.tsx, gigPoster.css, posterHomePlain.css, useMyNumbers.ts, me/*, nights/*, DancerAppShell.tsx, dialog.tsx, supabase/**, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
`npx vitest run src/modules/dancer-app/screens/home` green (paste in PR body); `npm run typecheck` no error in listed files; `npm run check:mojibake` clean; PR open from claude/gig-poster-s7-fix3 to main.
