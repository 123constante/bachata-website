# match-selling-guests INVENTORY (flag `organiserMatchSelling`)

Roles: owner (edit + prices), manager/team (edit names and places, prices disabled), view only (`canEdit` false or night past/cancelled: everything disabled with the read-only reason).

| Item | Read / RPC | Where | Roles |
|---|---|---|---|
| Switch "Guest list: On/Off" | read `organiser_guest_list_night_v1`; write `organiser_guest_list_set_night_v1` | GuestSelling.tsx (`flip`), guestListApi.ts `setNight` | edit |
| Names tile (count) | night read `counts.names` | GuestSelling.tsx | all |
| Places tile (max or "Any") | night read `night.capacityMax` | GuestSelling.tsx | all |
| Prices tile ("&pound;") | none | GuestSelling.tsx | all |
| Names: Add + "Every week" tick (weekly only) | `organiser_guest_list_add_v1` | `addName` | edit |
| Names: rows, Remove | night read entries; `organiser_guest_list_remove_v1` | `removeName` | edit |
| Names: "No names yet.", "Showing N of M" | night read `total` | GuestSelling.tsx | all |
| Places: Max places, List closes at | `setNight` on Done, only when changed | `savePlaces` | edit |
| Prices: 4 prices + note | read `event_series_p5.guest_list_config`; write `organiser_guest_list_prices_set_v1(p_series_id, p_patch)`, changed keys only | guestListApi.ts `readPrices` / `setPrices` | owner |
| Share line, link box, Copy link | removed with the flag on | GuestSheet.tsx (flag off keeps them) | - |

GAPs: `guest_list_config` read goes straight to the table (no read RPC); a non-owner never reads it. "Same every week" rules for Places are not in the spec beyond the Prices note, so Places shows no note.

Coverage: 10 items listed, 10 built.
