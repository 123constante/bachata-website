# Brief: venue-add-top fix 1 (review #2665 r1 BLOCK), flag stays off

Size: 4 files, about 80 lines.
Repo 123constante/bachata-website. Branch `claude/venue-add-top` (PR #2665, head e15f2ee). Push to that branch only. Model opus.
Design: owner-approved mockup https://claude.ai/artifact/CSAC4GuELJG9P78jbbqG1w ("build this" 2026-12-01). The error line is the only visible addition; plain text under the search.
Read with git, never `gh api`: `git fetch origin brief/venue-add-top && git show FETCH_HEAD:docs/briefs/venue-add-top-fix1.md`.
Review doc: `git fetch origin claude/review-2665-r1 && git show FETCH_HEAD:docs/review/2665-r1.md`. Read B1, N1, N4.

## B1 (must fix): a nearby pick drops the city
Prod `organiser_create_venue_v1` nearby rows have NO `city_name`, so `NearbyVenue.city_name` is always null (`shared/venueAdd.ts:182`). `pickPicked` then calls `onSave(id, {city_name: null})` and `venueListFor` throws away the cached list, so the night/event gets the wrong city.
Fix in `src/modules/organiser/p3/v2/WhereSheet.tsx` `venueListFor`:
- If `cached` has a row with this id, return `cached` (it has the real city).
- Else if `picked?.city_name` is non-null, return the one-row list.
- Else return `cached` (old behaviour: city resolves to null = inherit/unchanged, no throw).
Tests (`p3/v2/__tests__/venueAddTopWhere.test.tsx`): nearby fixture must be the PROD shape (`city_name: null`). Cases: nearby id in cache, city comes from cache; nearby id not in cache, no throw, city not set from the pick; new venue (onPickNew with city) not in cache, city from the pick. Run the new tests against e15f2ee first and note which go red.

## N1 (fix): a failed save after adding a venue shows nothing
`saveVenue` in `EveryBody.tsx` and `NightCard.tsx` drops `{ok:false, error}`. Make `onSave` return the result (or a boolean + message) to WhereSheet. On failure after a new/nearby pick: close the add sheet back to the Where sheet and show one error line under the search (`role="alert"`, text from `r.error`, fallback `Couldn&rsquo;t save the venue. Try again.`). The search text stays. One test.

## N4 (fix): `p3/new/__tests__/venueAddTop.test.tsx:64` raw U+2026: use `…`.

Not in scope: N2, N3, N5 (leave as is; list them under Not verified / follow-ups in the handover).

## Done means
- `npx vitest run src/modules/organiser/p3/new src/modules/organiser/p3/v2 src/modules/organiser/shared` green; `npx tsc --noEmit -p .` 0 errors in branch files; `npm run check:mojibake` clean.
- Flag off still equals main (existing flag-off tests green).
- Handover `docs/briefs/venue-add-top-fix1.handover.md`: head sha, tests run, red-before list, Verified / Not verified.
- Do not edit the PR body; do not touch dialog.tsx, density-exempt files or migrations. Flag stays OFF.
