# Handover: organiser lock + headliner photos (P378, P356)

## INVENTORY (affected rows)
Admin app: not in this repo, not inspected (GAP: admin-app states not listed).

| # | Surface | State | Where | Status |
|---|---------|-------|-------|--------|
| 1 | Website raffle switch | series switched off by admin (`series_raffle_locked: true`) | raffleModel.ts:85 -> RaffleParts.tsx:76 | FIXED, tested (raffle.matrix 210, raffleAudience 24) |
| 2 | Website raffle switch | not locked | raffleModel.ts:85 | tested (existing) |
| 3 | Website raffle switch | old wrong keys `series_admin_locked`/`admin_locked` | removed | GAP: no longer read, by design |
| 4 | Website headliner row | saved person, photo exists | HeadlinersScreen.tsx (loadAvatarUrls) | FIXED, tested (headlinersPhotos) |
| 5 | Website headliner row | saved person, no photo | same | tested (initials) |
| 6 | Website headliner row | photo read fails | same | tested (initials, no error, Save unblocked) |
| 7 | Website headliner row | picked this session | pick() | tested (existing) |
| 8 | Public page raffle / headliner row | not inspected | - | GAP |

Coverage: 8 states listed, 5 tested, 3 GAPs (admin app, public page, old keys).

## Done
P378: read `series_raffle_locked`; fixtures fixed. P356: `loadAvatarUrls` (dancer_profiles.avatar_url, same source as the picker) called after load; no DB change.
## Left
Phone walk at 390x844 and real-data survey not done (see PR body).
