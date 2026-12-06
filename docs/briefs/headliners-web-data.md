# Festival headliners, Website slice 1 of 3: data and switch (no screen change)

Size: 5 files, 260 lines
Model: opus

Owner: "I need a feature where I can select who the headliners are from the admin dashboard and from the organizers area."

The admin side is merged. The database already has `series_festival_artists_get_v1(p_series_id)`,
`series_festival_artists_set_v1(p_series_id, p_artists)` and a top-level `headliners` key on
`get_public_festival_detail_v2`. This repo owns no migrations: write none.

## Files
- src/lib/featureFlags.ts
- src/modules/event-page/types.ts
- src/modules/event-page/useFestivalDetailQuery.ts
- src/modules/organiser/events/festivalHeadliners.ts (new)
- src/modules/organiser/events/__tests__/festivalHeadliners.test.ts (new)

## Do
1. Flag `festivalHeadliners: import.meta.env.VITE_ENABLE_FESTIVAL_HEADLINERS === 'true'` in featureFlags.ts, off by default,
   with the same style of comment as `organiserPeoplePicker`.
2. Add `headliners: FestivalArtist[]` to the `FestivalDetail` type. Parse the TOP-LEVEL `payload.headliners`
   (not `payload.lineup`) in `parseFestivalDetail`. Each element is
   `{id, display_name, avatar_url, nationality_code, role: 'teacher'|'dj'|'performer'}`, already in saved order, max 6.
   Keep the order. No dedupe against lineup. Missing key = `[]`.
   `href`: teacher `/teachers/<id>`, dj `/djs/<id>`, performer: use the route `PersonChip` / the site already uses for a
   dancer profile if one exists, else `null`.
   Also give each parsed headliner `role` (extend the type, e.g. `FestivalHeadliner = FestivalArtist & { role }`).
3. `festivalHeadliners.ts`: port `lib/festivalHeadliners.ts` from 123constante/bachata-admin (main). If you cannot read
   that repo, build from the contract below.
   - `loadFestivalArtists(seriesId)`: rpc get; rows `{person_id, role, name, is_headliner}`; drop rows with an unknown role.
   - `saveFestivalArtists(seriesId, rows)`: rpc set; the set RPC is a FULL REPLACE and rejects extra keys, so send
     exactly `{person_id, role, is_headliner}` for EVERY loaded row, headliner or not.
   - `MAX_HEADLINERS = 6`, `addHeadliner`, `removeHeadliner`, `reorderHeadliners`: pure; headliner rows first in their
     order, every other row after, unchanged. Adding a person who already has a non-headliner row in the same role flags
     that row (no duplicate). The same person is never a headliner twice. A 7th add is refused (list returned unchanged).
     Removing a headliner must not delete that person's other rows. Decide, and test, what removal does to the row that
     was flagged: match the admin file if readable, else drop it only if this list added it.
   - The stored position is the array order sent.

## Done
- Unit tests: parser (order kept, missing key, bad element dropped, hrefs), payload keeps every non-headliner row and has
  exactly three keys, add/remove/reorder, cap 6, no duplicate person.
- Flag off or on, no screen changes in this PR.
- `npm run test:unit` for the touched files, `tsc` and the lint chain links that cover them pass.
- PR body from the repo template, with the "Verified on real data" block saying: prod has 0 flagged rows apart from one
  test draft; shapes come from the migration SQL, not from live rows.
