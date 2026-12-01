# Handover: venue-add-top slice 2 (edit-event Where sheet, flag off)

Done: `p3/v2/WhereSheet.tsx` with flag on (venueAdd + venueAddTop): shared `AddVenueButton` (`where-add`) under the search, above the rows card; one-line no match `No venue called <b>q</b>.` (`where-none`); disabled `where-add-soon` row removed; tap renders `VenueAddSheet` (search kept on close). `onSave(id, picked?: { city_name })`; `venueListFor` makes `EveryBody.saveVenue` and `NightCard.saveVenue` resolve the city from the picked venue, not the cached list (NightCard keeps `id === default ? null : id`). Slice 1 nit fixed (`…` in AddVenueButton). Flag off = today's render.
Tests: `p3/v2/__tests__/venueAddTopWhere.test.tsx` (32); p3/v2 + p3/new + shared: 135 files / 2335 tests green.
Inventory: appended to `venue-add-top-INVENTORY.md` (10 of 10). PR body for #2665: `venue-add-top-2.pr-body.md`.
Next: owner flips VITE_ENABLE_VENUE_ADD_TOP on a preview when ready; consider a venues-error card in WhereSheet (gap a).
