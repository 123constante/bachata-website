# Handover: venue add quick taps (W4b-1)

Done: 4 chip rows (Floor, Cloakroom, Bar, Free water) on the check card, facts in Place + draft, payload only for chosen facts, nits 2/4/5 fixed, nit 1 test added.
Left: nothing in scope. Flag VITE_ENABLE_VENUE_ADD stays off.
Next: owner phone check with the flag on; decide on water_situation dancer display.
Note: nit 1 test passes even without the `seq.current++` bump on pick, because the effect cleanup (deps include place) already bumps seq. The bump is redundant, so the "must fail without it" condition cannot hold.
tsc (tsconfig.app.json): 0 errors in venueAdd.ts / VenueAddSheet.tsx (24 pre-existing elsewhere).
