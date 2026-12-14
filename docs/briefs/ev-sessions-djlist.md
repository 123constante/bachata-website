# ev-sessions: DJ picker lists DJs before typing (flag organiserMatchEventPage, stays OFF)

Size: 3 files, 90 lines
Design: frozen ev-sessions mockup, case ev-s-picker-dj: "Add a DJ", empty search box, then every DJ as a `.pm-row`. Flag off and every other role must behave exactly as today.

Never run `gh api`. Read this brief with `git fetch origin <brief-branch> && git show FETCH_HEAD:<path>`.

## What main lacks
- extends: the match-look picker shows nothing until 2 characters are typed for a DJ -- grep: searchPickerRows

## Facts (checked 2026-12-14, do not re-measure)
- `organiser_search_people_v1(p_query, p_role, p_limit, p_offset)` already browses when `p_query` is `''` (prod switch organiser_new_rules is ON). Page size max 20. With that switch off the call raises an error. No database change.
- Prod has 42 eligible DJs, so 3 pages.

## Files
- `src/modules/organiser/dates/peoplePicker.ts` (and `shared/selfServeApi.ts` only if reuse needs the row mapping exported; then 4 files)
- `src/modules/organiser/p3/v2/PeoplePickerScreen.tsx`
- `src/modules/organiser/p3/v2/__tests__/peopleMatch.test.tsx`

## Changes
1. A DJ browse reader: call the RPC with `p_query: ''`, `p_role: 'djing'`, `p_limit: 20`, `p_offset` 0, 20, 40 ... until a page has fewer than 20 rows, at most 10 pages. Reuse the existing row mapping and name resolution of `searchPeople` / `searchPickerRows`; do not copy them. Sort by the shown name.
2. PeoplePickerScreen, only when `look === 'match'` AND `flags.organiserMatchEventPage` AND `role === 'djing'`:
   - typed text shorter than 2 characters: show the browsed rows, without the ones already on the session (`onIds`), filtered by the typed character (case-insensitive) if there is one.
   - 2 or more characters: today's search, unchanged.
   - browse loading or failed: show no rows and no "No one found" line (the search box still works). Invite row rules unchanged.
   - the browse query is not enabled in any other case (no extra request when the flag is off or the role is not DJ). Query key separate from the search key.
3. Tests (table-driven where it fits): DJ + flag on + empty box lists rows; already-on DJ hidden; 1 character filters; 2 characters uses search; browse error leaves the box usable with no rows; 21+ DJs reads a second page; flag off and teacher role never call browse.

## Inventory first
Write INVENTORY.md in the PR body (not a repo file): each item above with file:line in current main, marked present or GAP before you change anything, with a coverage count (N of M already present).

## Done
CI green. PR body from the template. Push early.
