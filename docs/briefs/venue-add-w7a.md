# Brief W7a: check card mini map + drag pin + 2533 review nits (Website)

Repo 123constante/bachata-website. Branch `feat/venue-add-mini-map` (from main). Owner said "build this" on mockup v2 (2026-11-28, https://claude.ai/artifact/JUNjaPaSYWgPq5rCEjsxmJ screen 4). Behind `VITE_ENABLE_VENUE_ADD` (off). Flag off = today's screens exactly.

Read the brief with `git fetch origin brief/venue-add-w7a && git show FETCH_HEAD:docs/briefs/venue-add-w7a.md`. NEVER run `gh api` (it stalls on a permission prompt here).

## Goal
On the "Add a venue" check card (`src/modules/organiser/shared/VenueAddSheet.tsx`), show a small map (about 120 px high, full card width) with the venue pin at the top of the card, when the place has a pin. The organiser can drag the pin; dropping it updates `place.lat` / `place.lng` (saved with the venue). Note under the map: "Drag the pin if it&rsquo;s in the wrong spot". No pin yet = no map (the existing "no map pin yet" message stays). Also fix the 2533-r1 review nits (doc `docs/review/2533-r1.md` on branch `claude/review-2533-r1`).

## Map
- Reuse what the home map uses: tile URL + attribution from `src/modules/home-map/basemapTiles.ts`, `MapDisposer` from `src/lib/leaflet-safety.ts` (unmount safety). Leaflet is already a dependency; add NO new dependency.
- Put the map in a new component `src/modules/organiser/shared/VenueMiniMap.tsx`, loaded with `React.lazy` so Leaflet does not land in the organiser chunk's first load. Read `vite.config.ts` (manual chunks) and `perf-budgets.json` before choosing imports; run the perf/budget checks CI runs.
- Zoom ~16, no scroll-wheel zoom, one-finger page scroll must still scroll the page (dragging: off on the map; the pin marker itself is draggable). Pin = a simple marker using site colours (no hard-coded colours; reuse a CSS variable or the existing marker style).
- Pin dragged: write the new lat/lng into the place AND the sessionStorage draft (`venue-add-draft`), so it survives errors and reopen. Round to 6 decimals.
- If tiles fail to load (offline / slow phone) the card must still work: the map area may show blank, but Save still works and nothing typed is lost.
- Accessibility: the map has `aria-label="Map showing the venue pin"`; dragging is optional, never the only way to save.

## Nits from 2533-r1 (fix all)
1. `VenueAddSheet.tsx` quick-tap fact chips: `disabled={busy}` while saving (a tap during a save is lost silently today).
2. Floor chip "Tiles": keep the chip label "Tiles" but save `floor_type` = "Tile" (singular), because the three dancer label maps (`src/components/venue/FeaturePillsRow.tsx:69`, `VenueAtAGlance.tsx:119`, `VenueFacilitiesCard.tsx:19`) key on lower-case `tile` and "tiles" shows as "Tiles floor". Old drafts holding "Tiles" must load as "Tile" (no crash). Do not edit the three dancer files.
3. Remove the unused `id="va-facts"` (VenueAddSheet.tsx ~102).
4. Stale-search test: make it fail when EITHER guard is removed if you can; if not possible, rename it to say what it proves and note why in the PR body.

## Step 0: inventory first
Before building, write docs/briefs/INVENTORY-venue-add-w7a.md: every field, state and option this change touches (check card, draft, save payload lat/lng, admin venue editor map if any), each with file:line cited, and a GAP list. End with a coverage count (N of M covered). Then build.

## Rules
- Typed input never lost on any error (draft keeps fields, facts and the moved pin).
- HTML entities in JSX, never raw curly quotes or dashes; TS strings ASCII only (consistency.matrix fails on bytes > 0x7F).
- Reuse `p3-*` classes; no hard-coded colours; no new dependency. Compact density. Tap targets explicit px (html font-size is ~13.5px on phones).
- Saving without moving the pin sends exactly today's payload.

## Files (max 5, ~400 lines)
Size: 5 files, ~380 lines (incl. INVENTORY doc)
1. `src/modules/organiser/shared/VenueMiniMap.tsx` (new)
2. `src/modules/organiser/shared/VenueAddSheet.tsx` (lazy map, nits 1, 3)
3. `src/modules/organiser/shared/venueAdd.ts` (setPin + draft, Tile value, old-draft mapping)
4. `src/modules/organiser/shared/__tests__/venueAdd.test.tsx` (pin moved -> payload lat/lng + draft; not moved -> payload unchanged; no pin -> no map; chips disabled while busy; Tiles -> "Tile"; old draft "Tiles" -> "Tile"; nit 4). Mock the lazy map in jsdom (expose a fake drag callback).

## Done when
- Tests above green, and run against the unfixed code first for nits 1/2 (they must fail there).
- `npm run test:unit` (organiser + src/test), `npm run lint`, `npx tsc --noEmit -p .` clean for touched files; every CI job that applies to the PR run locally (read `.github/workflows`), including perf budgets.
- PR body from the template with "Verified on real data" (prod: all 75 venues have lat/lng; check card pins come from Photon / Maps link / postcodes.io) + honest "Not verified".
- Never write to prod. Never test on real organisers.

Out of scope: station / parking / website / phone / wheelchair facts list (W7b), photo (W7c), event-page map, admin repo.
