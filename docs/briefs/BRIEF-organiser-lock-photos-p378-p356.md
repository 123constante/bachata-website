# Brief: two small organiser bugs (P378, P356). No new screens, no new wording.

Size: 5 files, 150 lines

## P378: the "switched off by admin" raffle lock never shows
`src/modules/organiser/p3/events/raffle/raffleModel.ts` (near line 85) reads `series_admin_locked` or
`admin_locked`. The database function `organiser_raffle_nights_v1` returns `series_raffle_locked`.
Read `series_raffle_locked`. Fix the test fixtures that use the wrong key so they use the real one.
Leave the owner/manager permission question alone.

## P356: saved festival headliners show initials, not photos, after reload
`src/modules/organiser/p3/screens/HeadlinersScreen.tsx` only fills `photos` when a person is picked.
`series_festival_artists_get_v1` returns no photo. After load, fetch photos for the saved person ids
through a read the app already uses for performer avatars (same source as the picker's `avatarUrl`).
No database change. A failed photo read keeps initials and shows no error, and never blocks saving.
If no existing read can do this without a database change, skip P356 and say so.

## Inventory first
Before changing code, write INVENTORY.md in the handover folder: every state of the two affected rows
(raffle switch, headliner list) in the admin app, the current Website and the public page, with
file:line, GAPs listed. End the report with a coverage count (states listed, states tested).

## Rules
- Add a test for each fix. Do not merge or approve. Stop after the push and report.
