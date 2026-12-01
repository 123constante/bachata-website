# Handover: venue-add-top fix 1 (review #2665 r1: B1, N1, N4), flag stays off

Base: `claude/venue-add-top` at e15f2ee (not rebased on main). Head: the commit carrying this file (see `git log -1 claude/venue-add-top`).

## Done
- **B1** `p3/v2/WhereSheet.tsx` `venueListFor`: cached row with this id wins (real city); else the pick's own city when non-null (a new venue); else the cached list (city resolves to null = inherit / unchanged, no throw, no guess). WhereSheet still passes `{ city_name }` from the pick.
- **N1** `EveryBody.saveVenue` and `NightCard.saveVenue` now return the save result. WhereSheet `pickPicked` awaits it; on `{ ok: false }` it closes the add sheet back to the Where sheet and shows one line under the search (`role="alert"`, `data-testid="where-save-error"`, class `err`): `r.error`, fallback `Couldn&rsquo;t save the venue. Try again.` Search text stays. Listed picks unchanged.
- **N4** `p3/new/__tests__/venueAddTop.test.tsx`: the raw U+2026 written as `…` (3 places: lines 50, 64, 94; the review named 64).

## Tests
- `p3/v2/__tests__/venueAddTopWhere.test.tsx`: nearby fixture is now the PROD shape (`city_name: null`, no city); cached list gains `v3` (Bristol). New cases: NightCard / EveryBody nearby pick in cache (city from cache), nearby not in cache (no throw; NightCard sends `city_id: null`, EveryBody leaves `default_city_id` out of payload and before row), new venue not in cache (city from pick); WhereSheet failed save (server error, fallback words); EveryBody failed save shows the line.
- **Red before** (new tests run against e15f2ee code): 5 red: NightCard nearby (v3), EveryBody nearby (v3), WhereSheet failed save x2 (server error, fallback), EveryBody failed save. The not-in-cache nearby and new-venue cases were green before too (expected: they guard the fallback).
- After: `npx vitest run src/modules/organiser/p3/new src/modules/organiser/p3/v2 src/modules/organiser/shared`: 135 files / 2345 tests green (flag-off tests included, unchanged).

## Checks
- tsc run on the head commit's tree: `npx tsc --noEmit -p .` 0 errors (whole project).
- `npm run check:mojibake` clean.
- `/code-review` low, one round: no findings.
- Walk: 390x844 Playwright (OrganiserFake, flags EDITOR_V2 + VENUE_ADD + VENUE_ADD_TOP on, temp spec not committed): Night tab, Where, type "Salsa", + Add a new venue, postcode lookup, Save venue; `occurrence_command_p5` refused. New path and nearby path ("Yes, use that one" on a listed venue): back on the Where sheet, red line under the search ("Something went wrong. Please try again." / "Not saved. Try again." from the save layer), search still "Salsa", no horizontal scroll. Nearby pick of a cached venue sent its real `city_id` (B1 in a browser).
- Real data: no new survey; relied on review r1 reading `organiser_create_venue_v1` prosrc (nearby rows: id, name, address, postcode, distance_m, no city).

## Not verified
- Usual-mode (Every Friday) failed save in a browser (unit test only); 360x640; real phone; preview URL (needs owner: Vercel token); pre-ship; full `npm run lint`; e2e smoke; PR checks on GitHub (no gh here).
- PR body not edited (brief).
- Follow-ups left as is per brief: N2 (NightCard Undo "before" row reads the cached list), N3, N5 (unresolvable city on the event default keeps the old city).
