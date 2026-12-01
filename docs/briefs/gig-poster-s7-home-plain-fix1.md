Branch: claude/gig-poster-s7-home-plain
Size: 4 files, 200 lines
Brief-version: 1
Model: sonnet
Lane: normal

# WEBSITE: Gig Poster S7 plain Home -- review r1 fixes (PR #2650, flag OFF)

PR #2650 (plain Home in the poster look, no `?o=`) got BLOCK at review r1. Fix on the SAME branch and push to the SAME PR. Flag off = Home exactly as today.
Read: `git fetch origin brief/gig-poster-s5-me claude/review-2650-r1 && git show origin/brief/gig-poster-s5-me:docs/briefs/gig-poster-s7-home-plain-fix1.md`. Original brief: `docs/briefs/gig-poster-s7-home-plain.md` (same branch). Spec sections 02/03/03B: `git show origin/brief/gig-poster-s5-me:docs/design/gig-poster-part1b.md`. Review: `git show origin/claude/review-2650-r1:docs/review/2650-r1.md`. NEVER run `gh api`.

## What the branch lacks
- `&middot;` / `·` instead of raw middle dot -- grep: `·` in PosterHomePlain.tsx (must be 0 hits)
- past nights used for history -- grep: `past.length > 0 ||` in PosterHomePlain.tsx

## Files
- `src/modules/dancer-app/screens/home/poster/PosterHomePlain.tsx`
- `src/modules/dancer-app/screens/home/poster/posterHomePlain.css`
- `src/modules/dancer-app/screens/home/poster/__tests__/PosterHomePlain.test.tsx`
- `src/modules/dancer-app/theme/gigPoster.css` (always loaded by DancerAppShell) -- ONLY to receive the moved leftover-card rules (fix 6)

## Fix
1. BLOCK (finding 1, CI red): no raw non-ASCII punctuation. TS strings use `'·'`, JSX uses `&middot;` / `&hellip;`. Same in the test file. `npx vitest run tests/client/dancerAppReviewFixes.test.ts` must pass.
2. BLOCK (finding 2): history is known when `went !== null` OR the going list has loaded. `hasHistory = past.length > 0 || (went ?? 0) > 0`. Brand-new (03B) ONLY when the list has loaded AND `past.length === 0` AND `went` is 0 or null. While both are still loading, show neither 03 nor 03B (a quiet loading line or nothing), never "0 nights out".
3. BLOCK (finding 2b): the `rate` node renders in the no-plan branch too (in `.rt` when the Last-night box shows, else in `.ratebox`).
4. BLOCK (finding 3): NO start time on Home. The Going-night hero must not print `night.place` (it is `placeAndTime`, which starts with the time). PosterHomePlain already calls `useMyNights()`: take `nextNight(nights.upcoming)` from `../../nights/nightsModel` and print venue + full date with no time (e.g. `Thursday 10 December &middot; Camden`; venue missing = date only). Do NOT change homeGoing.tsx, homeParts.tsx or nightsModel.ts. Kick: same form as the ticket hero ("Saturday &middot; in 4 days") for both (finding 11).
5. Finding 4: `.pp .ratebox:empty, .pp .last .rt:empty { display:none }`.
6. Finding 9 + 10: MOVE the leftover-card rules (`home-b-loading`, `home-b-error`, `home-message`, `home-claim-card`, alerts) from posterHomePlain.css to the always-loaded poster CSS, still scoped `.dancer-app[data-look="poster"]`, so they apply before the lazy chunk loads and for a `no_profile` dancer. Keep the paused banner's red border (`border-[var(--danger)]` must win on paper: exclude it or set `border-color: var(--danger)` for it).
7. Finding 6: ONE source for the count. Big number and "See all N" both use `past.length` when the list has loaded and `past.length < 100`; else `went`.
8. Finding 7: when `past.length >= 100`, hide "this year" and use `went` for the See-all count.
9. Finding 8: "Open the night" uses react-router `<Link to=...>`, not `<a href>`.
10. Leave finding 5 as is. Do not change words except where a fix above needs it.

## Tests (finding 12)
Add rows: `went: null` + past nights (shows history, not 03B); `went: null` + list loading (no "0 nights out"); `went: 0` + rate node (rate shows); RateNudge rendering null (no empty box: assert `.ratebox` has no children or is not rendered); Going-night with a REAL-shape night (`when` 'Thursday 10 Dec · 9 PM', venue 'Camden') -> rendered text has no "PM"/"AM" and contains 'Camden'; `past.length` 100 -> no "this year"; count agrees between big number and See all; `focusLoading` true with a ticket view; "Open the night" is a router link.

## PR body
Fill the template sections (no TO FILL): what changed per finding, shapes tested, vitest output pasted, "Not verified: browser walk (planner runs it)".

## Do not touch
HomeScreen.tsx, homeGoing.tsx, homeParts.tsx, homeOptionB.tsx, PosterHome.tsx, PosterStubs*, nights/*, me/*, DancerAppShell.tsx, organiser/ui, calendar/*, dialog.tsx, supabase/**, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
`npm run typecheck` shows no error in the listed files (3 known errors in ticketPickerB1.test.tsx only); `npx vitest run src/modules/dancer-app/screens/home tests/client/dancerAppReviewFixes.test.ts` green (paste output in PR body); pushed to claude/gig-poster-s7-home-plain (PR #2650 updates).
