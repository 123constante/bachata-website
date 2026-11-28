# INVENTORY: venue add W7b (facts list)

Flag `VITE_ENABLE_VENUE_ADD` off = today's screens. Code: `src/modules/organiser/shared/`.

## Rows x states (details answer from `venue-lookup` mode `details`)
| Row | loading | found | none / failed / slow | prefilled | typed |
|---|---|---|---|---|---|
| Nearest station | "Looking..." | "<name> middot <n> min walk" -> transport_json | "None found nearby", key not sent | n/a (auto) | n/a |
| Parking nearby | "Looking..." | "[Paid ]car park <n> min walk" -> parking_json | "None found nearby", key not sent | n/a | n/a |
| Website | input empty | prefilled from map | empty | sent (cleaned) | wins over prefill; bad -> message, not sent |
| Phone | input empty | prefilled | empty | sent | wins; >40 chars not sent |
| Wheelchair tick | unticked | ticked only if `wheelchair = yes` | unticked, key not sent | accessibility text | tick/untick wins (touched) |

## Draft (`venue-add-draft`)
place.osm, place.extras {website, phone, step, touched[]}. Auto station/parking not stored. Old drafts load (extras absent).

## Payload keys added (only with a value)
transport_json, parking_json, website, phone, accessibility. No details + nothing typed = today's payload.

## DB
Existing columns via `organiser_create_venue_v1` -> `_organiser_venue_apply_facts_v1` (admin repo). No migration.
Dancer event page reads the same columns today (not changed here; out of scope).

## Nits (2534-r1, P197)
1. `busy` passed to map; marker dragging disabled while saving.
2. Re-centre tolerance 1e-6 so a 6-dp drag does not re-centre.

## GAPS
- Real Leaflet drag-disable not exercised in jsdom (map mocked); covered by the `busy` prop test only.
- Dancer-page rendering of the new columns not re-verified.

Coverage: 20 of 22 state cells covered by tests (2 gaps above).

## Where the dancer pages read these facts today (file:line)

- website / phone: read from the venue row by the venue page (`src/pages/VenueEntity.tsx`).
- parking (`parking_json.nearby_parking_notes`): `src/pages/VenueEntity.tsx:190-196`
- transport (`transport_json.nearest_stations`): `src/components/venue/sections/GettingHereSection.tsx:9-27` and `src/modules/event-page/bento/blocks/VenueBlock.tsx:33-36`
- accessibility: `src/components/venue/VenueGoodToKnow.tsx:67`
- website / phone readers (verified 2026-11-28): `src/pages/VenueEntity.tsx:503` (has-contact check), `:534` (`telephone` in structured data), `:691-693` (phone/website props to the contact block), `:738` (phone prop)
- photo (W7c): written to `photo_url` via `organiser_update_venue_facts_v1` after save; dancer-page display is W7d, not changed here.
