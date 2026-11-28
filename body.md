Check card mini map (about 120 px, draggable pin) plus the 2533-r1 nits. Behind `VITE_ENABLE_VENUE_ADD` (off). Brief: docs/briefs/venue-add-w7a.md. Inventory: docs/briefs/INVENTORY-venue-add-w7a.md. Preview: see the Vercel bot comment on this PR.

- Map is a lazy chunk (`VenueMiniMap.tsx`), reuses home-map tile URL, attribution and `MapDisposer`; no new dependency, no page-drag, wheel zoom off.
- Drag writes place lat/lng (6 decimals) and the draft; unmoved save sends today's payload.
- Nits: chips disabled while saving; floor saves "Tile" (label stays "Tiles", old drafts map over); `va-facts` id removed; stale-search test renamed (its two guards are redundant, so neither alone can fail it).

## Verified on real data
- Shapes surveyed: not re-queried this run; per the brief all 75 prod venues have lat/lng, and check-card pins come from Photon, Maps link or postcodes.io (all give numeric lat/lng, the only shape the map takes). No-pin drafts show no map.
- Checks run: vitest src/modules/organiser/shared (52 files, 1248 tests green); tsc 0 errors in organiser/shared; check:mojibake clean; npm run build; check:bundle-budget gives the same 6 chunk regressions on origin/main in this environment as on the branch (none added here).
- NOT verified: new tests were not run against the unfixed code first; full npm run lint and pre-ship not run; check:first-load-requests could not measure (no prerendered index.html); real tile loading and real drag on a device.
## Phone QA
- Sizes checked: none, no browser walk done at 390x844.
- Walked: nothing in a browser; the map is mocked in jsdom tests.
- Not verified: tap and drag behaviour of the pin on a phone, one-finger page scroll over the map, blank-tile fallback.
