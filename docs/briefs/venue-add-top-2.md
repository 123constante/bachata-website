# Brief: venue add on the edit-event Where sheet, slice 2 of 2 (flag off)

Size: 5 files, about 250 lines.
Repo: 123constante/bachata-website. Worker branch: claude/venue-add-top (SAME branch as slice 1, which is already pushed: build on it, do not start from main). Add to the existing draft PR, then mark it ready.
Model: opus (save path: a venue lands on a live event).
Owner said "build this" on 2026-12-01 for the mockup https://claude.ai/artifact/CSAC4GuELJG9P78jbbqG1w (boards EditAfter and NoMatch).

READ THIS BRIEF WITH GIT, NEVER `gh api`: `git fetch origin brief/venue-add-top-2 && git show FETCH_HEAD:docs/briefs/venue-add-top-2.md`.

Slice 1 already added: the flag helpers (`venueAddTopEnabled` / featureFlags `venueAddTop`), the shared `AddVenueButton` in `src/modules/organiser/shared/`, and the new-event sheet. REUSE them; never copy the button words or style. Read the slice 1 diff first: `git diff origin/main...origin/claude/venue-add-top`.

PR: #2665 is already open for this branch. Update its body; do not open a second PR.
Slice 1 nit to fix in this slice: `src/modules/organiser/shared/AddVenueButton.tsx` has a raw `…` in 'Saving your last venue…'. Change it to `…`.
Use the shared helper names exactly as slice 1 exported them: `AddVenueButton` (props term, hasMatches, saving, onClick, testId) and `venueAddTopEnabled` from `src/modules/organiser/shared/AddVenueButton`.

## Step 0: inventory first (before any code)
Append to `docs/briefs/venue-add-top-INVENTORY.md` on the branch: every state and control of `WhereSheet` (modes night/usual/oneOff) on main, with file:line: loading, error, rows, no match, the disabled `where-add-soon` row, back-to-usual, current-venue pick. Mark what each becomes with the flag on. List GAPs. End with a coverage count.

## Edit event: `src/modules/organiser/p3/v2/WhereSheet.tsx` (flag on)
1. Remove the disabled `where-add-soon` row.
2. Put AddVenueButton under the search input, above the rows card (`data-testid="where-add"`).
3. No match: the line `No venue called <b>{q}</b>.` in place of `W.noMatch`.
4. Tap: render `VenueAddSheet` instead of the V2Sheet.
   - `onClose` returns to the Where sheet, with the search text kept.
   - `onPickListed(v)` → `pick(v.id)`.
   - `onPickNew(v)` and `onPickNearby(v)` → save that id.
5. CITY BUG TO AVOID: the callers save with `venueOverridePatch(id, venues.data)` (`src/modules/organiser/dates/venueOverride.ts`). It reads the city from the cached public venue list.
   - A just-added venue is not in that list, so `city_id` would silently be null and the event would keep its old city.
   - Fix it by widening the `onSave` prop: `onSave(venueId, picked?: { city_name: string | null })`.
   - In `EveryBody.tsx` `saveVenue` and `NightCard.tsx` `saveVenue`, when `picked` is given, build the patch from `[{ id, city_name: picked.city_name }]` instead of `venues.data`.
   - Existing calls (picking a listed row) keep today's path.
   - Keep NightCard's `id === s.default_venue_id ? null : id` rule.
6. Flag off: the sheet is byte-for-byte today's render, the disabled row included.

## Tests (vitest, table-driven)
- WhereSheet x flag {off, on} x modes {night, usual} x {empty search, matches, no match, venues error, save in flight}: `where-add` presence, place (before the rows card in DOM order), words, disabled state.
- Flag off: no `where-add`; the disabled `where-add-soon` row is still there.
- Tapping Add opens VenueAddSheet with the trimmed search as initialQuery; closing it returns to the Where sheet with the search text kept.
- A new-venue pick and a nearby pick call `onSave(id, { city_name })`. EveryBody and NightCard `saveVenue` with `picked` send the city id resolved from the picked city, not null (mock the city resolver as existing tests do).
- Picking the venue that is already current still just closes (no command sent).
- Keep existing v2 tests green.

## Files
WhereSheet.tsx, EveryBody.tsx, NightCard.tsx, one or two test files. Do not touch the new-event sheet or the shared button except to import it.

## Done means
- `npm run test:unit` for the touched folders, `npx tsc --noEmit`, and `npm run lint` all green.
- PR body from the template, with "Verified on real data": venue list shapes (~100+ venues, names with apostrophes, null city).
- Flag stays OFF. Do not set any Vercel env.
- Do not edit the calendar density-exempt files, migrations, or `src/components/ui/dialog.tsx`.
- Push early and often.
