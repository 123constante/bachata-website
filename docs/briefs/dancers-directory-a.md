# Brief: dancers directory, job A: public pages stop reading partner answers
Brief-version: 2
Branch: claude/dancers-public-cols
Lane: careful, Sonnet.
Size: 4 files, 150 lines

Owner approved 2026-12-30. Signed-out visitors can read who is looking for a dance partner. A later admin
migration revokes the partner columns from anon and authenticated, so this PR must be live first: after it,
no website query on a public page may name a partner column or use `*` on `dancing_role_details`.

## What main lacks
- extends: DANCER_PUBLIC_COLS still embeds dancing_role_details(*) instead of a named column list -- src/modules/profile/dancerPublicProfile.ts
- extends: the public dancers list query still asks for looking_for_partner -- src/pages/Dancers.tsx
- extends: the server people list rows still ask for looking_for_partner -- app/lib/peopleListRows.ts

## What to build
1. Partner columns = looking_for_partner, partner_search_role, partner_search_level, partner_practice_goals,
   partner_details, partner_years_min, partner_years_max (and any other partner_* column in the generated types).
2. `dancerPublicProfile.ts`: replace `dancing_role_details(*)` with a named list of exactly the non-partner columns
   the mapper and its callers read. Keep the select string one literal (see the comment above it). Missing one
   silently blanks a field on the live dancer page, so check every field the mapper reads.
3. The mapper must yield lookingForPartner false, role null, lists empty, note empty, so the "Looking for a dance
   partner" card is hidden from everyone on every public dancer page (owner decision). `dance_role` (lead/follow) stays.
4. `Dancers.tsx` and `peopleListRows.ts`: drop looking_for_partner and whatever on screen depends only on it.
5. Grep for every other reader of `dancing_role_details` in `src/` and `app/`. A query that reads the signed-in
   person's OWN partner answers directly from the table (not through an RPC) will break after the migration:
   list each in the PR body, and move it to the existing own-profile RPC if it is within these files.
6. A test that fails if DANCER_PUBLIC_COLS or either list query names a partner column or `dancing_role_details(*)`.

## Files
- src/modules/profile/dancerPublicProfile.ts
- src/pages/Dancers.tsx
- app/lib/peopleListRows.ts
- src/modules/profile/__tests__/dancerPublicCols.test.ts (new)

## Six situations
- Signed out: public dancer page and list render the same, with no partner card or mark
- No signal: existing error states unchanged
- Reload or Back: unchanged, nothing new is stored
- Second save: n/a because nothing on these screens saves
- Account type: teacher, DJ, organiser and the owner of the page all see no partner card
- Off or not loaded: existing skeletons unchanged; no switch, undo = revert

## Checks
Run the unit tests, typecheck and lint before the last push. PR body from the template, with an honest "Not verified".
