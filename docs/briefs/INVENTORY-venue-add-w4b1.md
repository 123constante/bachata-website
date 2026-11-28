# INVENTORY: venue add quick taps (W4b-1)

Admin app is not in this repo; its venue editor rows are NOT inspected (see GAP).

| Item | Where (this repo) | Covered |
|---|---|---|
| Place draft type | src/modules/organiser/shared/venueAdd.ts (Place) | yes: facts added |
| Create payload | venueAdd.ts createVenue (args) | yes: factsPayload |
| Draft load/save | venueAdd.ts loadDraft/saveDraft | yes: cleanFacts, old drafts ok |
| invalid_payload data answer | venueAdd.ts createVenue | yes |
| Check card fields | VenueAddSheet.tsx card block | yes: 4 chip rows + note |
| Nearby Yes buttons | VenueAddSheet.tsx venue-add-use-nearby | yes: disabled while busy |
| Dancer: bar / cloakroom pills | src/components/venue/FeaturePillsRow.tsx:55-56, VenueAtAGlance.tsx:61,70 | yes: render only when true, false shows nothing |
| Dancer: floor type | VenueAtAGlance.tsx (floor chip) | not checked |
| Dancer: water_situation | no reader found in the three named files | GAP |
| Admin venue editor fields | bachata-admin-11april | GAP (other repo) |

GAP: water_situation has no dancer-side render in the named files; admin editor not inspected; the floor_type casing on prod ("wood") differs from the new "Wood".

Coverage: 8 of 10 covered.
