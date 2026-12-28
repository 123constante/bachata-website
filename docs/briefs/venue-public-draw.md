# Venue public fixes drawing: dancers see every saved venue fact

Brief-version: 1
Branch: claude/venue-public-draw
Size: 12 files, 700 lines
A DRAWING with made-up data for the owner to approve. Nothing saves or loads, and the live app never shows the drawing's cases.
Read `docs/handover/venue-lookup-draw.md` for how the earlier venue drawing was built and walked (`prototype/venue-lookup/`).

## Owner decision (2026-12-28)
"Show everything": every venue fact that is saved must be visible to dancers on the event page and the venue page.

## What main lacks
- Wheelchair on the venue page, and any saved fact missing from either page -- grep: wheelchair src/pages/VenueEntity.tsx
- All stations (not only the first), transport notes, extra videos, custom facility tags -- grep: transport_notes
- P813: a venue with no photos shows made-up labels (Mirrored hall, On-site cafe, Main studio) -- `src/components/venue/VenueHeroMosaic.tsx` line 18

## First: field trace
Write a table in the handover: each saved venue fact (parking, parking cost notes, wheelchair, ID required, bar, cloakroom, last entry, floor, water, food, capacity, rules, stations 1 and 2+, station type and walk minutes, transport notes, videos, custom tags, opening hours, photos) x (read from the database, on event page today, on venue page today, drawn). Prove each "today" from code (file and line). Some facts may already show; do not redraw those.

## Draw
- Draw on the REAL event page and venue page components, with the real site header and footer, made-up data, on this branch. Reuse the existing blocks, rows and cards. Add no new card style.
- Unknown facts are hidden from dancers. Never write "No parking" for unknown.
- Station line: name, type, about N min walk. Several stations: nearest first.
- P813: placeholder tiles carry no made-up labels (or one honest state). A venue with no photos is a case.
- Cases: everything filled; nothing filled; 3 stations and long transport notes; 3 videos; long custom tags; no photos; one photo. Both pages.
- Custom tags are removed on save today by the database trigger `tg_validate_venue_facilities`. Draw them, and say in the handover that showing them needs a database change (owner choice).
- Do NOT touch ticket screens (`src/modules/tickets/`, `src/modules/dancer-app/screens/tickets/`, `NightTicketQr.tsx`): another job holds them. Say in the handover what the ticket view would add later.

## Checks
- 390x844 pictures (`<case>.jpg`, `-more` for the lower part) and 320 wide: 0 sideways spill, 0 cut text, 0 page errors.
- Keep every screenshot under `prototype/venue-lookup/shots/public-*`, commit them, add the cases to the existing index and `INVENTORY.md`, publish nothing.
- Handover: `docs/handover/venue-public-draw.md`, with coverage N of N.

## Six situations (report one line each)
- Signed out: both pages are public; same view.
- No signal: the pages' existing error state; nothing new.
- Reload or back: read-only pages; nothing to lose.
- Second save: nothing saves.
- Account type: same view for everyone.
- Off or not loaded: a missing fact is hidden.

## Files
- src/modules/event-page/bento/blocks/VenueBlock.tsx
- src/modules/event-page/bento/BentoPage.tsx (only if a fact must be passed to a block)
- src/pages/VenueEntity.tsx
- src/components/venue/VenueDirectionsCard.tsx
- src/components/venue/VenueHeroMosaic.tsx
- other existing venue components under src/components/venue/ as needed
- prototype/venue-lookup/, docs/handover/venue-public-draw.md
