Branch: claude/gig-poster-s7-home-plain
Size: 3 files, 60 lines
Brief-version: 1
Model: sonnet
Lane: normal

# WEBSITE: Gig Poster S7 plain Home -- review r2 fixes (PR #2650, flag OFF)

PR #2650 got BLOCK at review r2. Fix on the SAME branch, push to the SAME PR. Flag off = Home exactly as today.
Design spec (plain Home section): `git show origin/brief/gig-poster-s5-me:docs/design/gig-poster-part1b.md`.
Read: `git fetch origin brief/gig-poster-s7-home-plain claude/review-2650-r2 && git show origin/claude/review-2650-r2:docs/review/2650-r2.md`. Earlier fix brief: `docs/briefs/gig-poster-s7-home-plain-fix1.md` on brief/gig-poster-s7-home-plain. NEVER run `gh api`.

## What the branch lacks
- history logic that respects the going switch being OFF (production) -- grep: `const listLoaded = !mine.isLoading && !mine.isError;` in PosterHomePlain.tsx (this line is wrong)
- test rows with `on: false` -- grep: `on: false` in PosterHomePlain.test.tsx (none today)

## Files
- `src/modules/dancer-app/screens/home/poster/PosterHomePlain.tsx`
- `src/modules/dancer-app/screens/home/poster/__tests__/PosterHomePlain.test.tsx`
- `docs/handovers/gig-poster-s7-home-plain-fix1.md` (DELETE from the branch)

## Fix
1. BLOCK (finding 1): the going list counts only when `mine.on` is true. Delete `listLoaded`; use `listKnown` everywhere it was used. Then:
   - `historyKnown = went !== null || listKnown`
   - `brandNew = !hasHistory && (went === 0 || listKnown)` (switch off: brand-new ONLY when the stats number says 0)
   - `count = listKnown && !capped && past.length > 0 ? past.length : (went ?? past.length)`
   Check the profile nudge (~line 163) and every other use of the old name.
2. Test rows (make the `useMyNights` mock take `on` per row): `on:false, went:null` shows the history loading line, NOT "Your first night out will show here."; `on:false, went:0` shows the 03B brand-new screen; `on:false, went:5` shows "5 nights out"; `on:false, went:null` under 50% profile does NOT show the full "This is your Home" nudge. Run these rows against the unfixed line first and say in the PR body that they failed before.
3. BLOCK (finding 2): `git rm docs/handovers/gig-poster-s7-home-plain-fix1.md` (it reds the required `dancer-area-isolation` check). Do NOT add any file under docs/ to this branch; put handover words in the PR body instead. Do NOT edit the allow-list.
4. Fill the PR body from the template (no TO FILL): fix1 + fix2 changes, shapes tested, vitest output pasted, "Not verified: browser walk (planner runs it)".

## Do not touch
HomeScreen.tsx, homeGoing.tsx, gigPoster.css, posterHomePlain.css, me/*, nights/*, DancerAppShell.tsx, dialog.tsx, supabase/**, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
`npx vitest run src/modules/dancer-app/screens/home` green (paste in PR body); `npm run typecheck` no error in listed files; the script the `dancer-area-isolation` workflow runs is green locally; pushed to claude/gig-poster-s7-home-plain.
