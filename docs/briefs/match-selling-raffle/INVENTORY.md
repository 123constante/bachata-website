# INVENTORY: raffle pop-up (flag organiserMatchSelling)

Read: `organiser_raffle_nights_v1` (raffleApi.ts `fetchRaffleNights`, parsed in raffleModel.ts `parseNight`/`parseRead`).

| Control / state | Read field | Write RPC | Where |
|---|---|---|---|
| Open (raffle on, no entries) | chip `open` | night_set_v1 (Close) | RaffleSheet MatchControls |
| Entries (locked, >0 entered) | chip `locked` | none; choices greyed, "Message us to cancel" | same |
| Closed / past / drawn | chip | unchanged legacy sheet (drawn facts, winner, open again) | RaffleBody |
| Big "N entered" | `entries_count` | - | |
| Leader/follower | `winner_role` (absent key = hidden, null = Anyone) | `organiser_raffle_night_role_set_v1(p_occurrence_id, p_role)` | raffleApi `setRaffleNightRole` |
| New people / Everyone | `series_raffle_audience`, `..._admin_set` | `setRaffleAudience` (existing) | |
| How many winners 1-10 | `winners_count` | `organiser_raffle_night_winners_set_v1(p_occurrence_id, p_count)` | `setRaffleNightWinners` |
| Close the raffle + confirm | `can_set` | night_set_v1 (existing confirm step) | |
| Off by us | `series_raffle_locked` | none; greyed switch + message | |
| View only | `can_edit`, `role` != owner/admin | none; greyed, "View only: ask the owner." | |
| Loading / error / no row | query state | legacy | |
| Refusals | raffle_locked, night_past, invalid_role, permission_denied, network | one line, saved value restored, refetch | refusedLine |

GAPs: `winner_role` and `winners_count` are in prod since 2026-12-15 (admin#3401); the row returns `Leader`/`Follower`/null, the model lowercases it, the RPC takes `leader`/`follower`/null. One-off detection (drops "(same every week)") = single night in the series read and no more dates; no explicit field. "Off by us" = the series admin lock on a closed night.
Coverage: 12 rows, 12 handled, 1 GAP (one-off detection).
