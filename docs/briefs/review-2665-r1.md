# REVIEW: website PR #2665 r1 (DEEP: saves) venue add button at the top of both Where sheets, flag off

Repo 123constante/bachata-website. Review branch `claude/review-2665-r1` from origin/main. Docs only: write `docs/review/2665-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, 120 lines (the review doc).

Read the PR with git: `git fetch origin main claude/venue-add-top && git diff origin/main...FETCH_HEAD`. Put `head <sha>` in the doc (expected e15f2ee).
Builder briefs: `git fetch origin brief/venue-add-top && git show FETCH_HEAD:docs/briefs/venue-add-top.md` and `...:docs/briefs/venue-add-top-2.md`.
Approved design (owner "build this" 2026-12-01): white button, 2px #C2410C border, orange bold "+ Add a new venue" directly under the search in the new-event VenueSheet (`p3/new/sheets.tsx`) and the edit WhereSheet (`p3/v2/WhereSheet.tsx`). No match: one line "No venue called <b>X</b>." + button "+ Add X", name prefilled in the add sheet. Edit sheet: the disabled "coming soon" row is gone; a new venue saves to the event at once.

Depth: DEEP (the edit sheet now saves a venue that is not in the cached public list).

1. Flag off = main exactly. With `VITE_ENABLE_VENUE_ADD_TOP` unset (and with `VITE_ENABLE_VENUE_ADD` off), both sheets render and behave as on origin/main. Name any difference.
2. City save path. `EveryBody.saveVenue` and `NightCard.saveVenue` now pass `venueListFor(id, picked, venues.data)` to `venueOverridePatch` (`src/modules/organiser/dates/venueOverride.ts`). Read `venueOverridePatch`: does a list with `name: ''` and the picked `city_name` give the right `city_id`? What if `city_name` is null, or the name has no matching city row? NightCard: `id === s.default_venue_id ? null : id` still right? Undo (before rows) puts back the old pair?
3. Server accepts the venue. A just-added venue is pending owner check. Read-only (Supabase connector, SELECT on pg_proc / prosrc only, prod project `stsdtacfauprzrdebmzg`, filter prokind='f'): find the function(s) the night override and series default commands call, and confirm they accept a venue id that exists but is not approved/public. If they refuse it, the organiser gets an error after adding: BLOCK and name the function and line.
4. Every pick path in WhereSheet with the flag on: listed (`onPickListed`), new (`onPickNew`), nearby (`onPickNearby`), picking the current venue, closing the add sheet (search text kept), save in flight (button disabled, "Saving your last venue…"), save error (typed input never lost; what does the organiser see?).
5. New-event sheet (slice 1): button above the list in DOM order, no-match line, old bottom button gone only when flag on, "Skip for now" unchanged, venues error state still has the button.
6. Copy and look match the design above; no raw Unicode punctuation in JSX/strings (`npm run check:mojibake`); explicit px tap target >= 48.
7. Run: `npx vitest run src/modules/organiser/p3/new src/modules/organiser/p3/v2 src/modules/organiser/shared` green; one mutation (make `venueListFor` always return the cached list) turns a test red, then revert. `npx tsc --noEmit -p .` 0 errors in branch files.
8. Gap check: any other caller of `WhereSheet` or its `onSave` that now gets a second argument it mishandles? `grep -rn "WhereSheet" src`.

Verdict line near the top, exactly one: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`. Each finding: file:line, what breaks, for whom. `## Not verified` at the end.
