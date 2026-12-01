# Handover: venue-add-top slice 2 (edit-event Where sheet, flag off)

Done: `p3/v2/WhereSheet.tsx` with flag on (venueAdd + venueAddTop): shared `AddVenueButton` (`where-add`) under the search, above the rows card; one-line no match `No venue called <b>q</b>.` (`where-none`); disabled `where-add-soon` row removed; tap renders `VenueAddSheet` (search kept on close). `onSave(id, picked?: { city_name })`; `venueListFor` makes `EveryBody.saveVenue` and `NightCard.saveVenue` resolve the city from the picked venue, not the cached list (NightCard keeps `id === default ? null : id`). Slice 1 nit fixed (`…` in AddVenueButton). Flag off = today's render.
Tests: `p3/v2/__tests__/venueAddTopWhere.test.tsx` (32); p3/v2 + p3/new + shared: 135 files / 2335 tests green.
Inventory: appended to `venue-add-top-INVENTORY.md` (10 of 10). PR body for #2665: `venue-add-top-2.pr-body.md`.
Next: owner flips VITE_ENABLE_VENUE_ADD_TOP on a preview when ready; consider a venues-error card in WhereSheet (gap a).

Checks: tsc run on e15b76d: 0 errors in branch files (27 pre-existing elsewhere, tsconfig.app.json). check:mojibake clean. npm run lint: 32/36 green; 4 red links (onboarding-write-doors, no-social-word, architecture, rpc-typing) name only files outside this branch. Both PR-body checks exit 0.
Walk: 390x844 Playwright with OrganiserFake + flags on (night Where sheet, no match, add sheet open/close). Temp spec not committed.
Real data: prod read-only counts: 75 venues, 5 apostrophe names, 0 null city, 45 null neighbourhood, longest 42.
Not verified: pre-ship, e2e smoke, usual-mode sheet in a browser, 360x640, real phone, preview URL (api.vercel.com unreachable: needs owner), PR #2665 body not applied (no gh: orchestrator applies venue-add-top-2.pr-body.md and marks the PR ready).
