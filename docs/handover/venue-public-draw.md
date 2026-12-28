# Venue public fixes drawing: handover

Brief: `docs/briefs/venue-public-draw.md` (branch `brief/venue-public-draw`). Ticket `dt_ec37e570245d`. Branch `claude/venue-public-draw`.
A drawing with made-up data for the owner to approve. Nothing saves. The live pages do not change: the drawing is behind two props the app never passes (`everyFact` on `VenueEntity`, `venueFacts` on `BentoPage`).

## See it
- Pictures: `prototype/venue-lookup/shots/public-*`. `public-event-full-page.jpg` and `public-venue-full-page.jpg` show most of it.
- Live: `npx vite -c prototype/venue-lookup/vite.config.mjs`, then `?case=public-event-full`; the index lists every case.
- Check again: `node prototype/venue-lookup/walk.mjs public-event-full public-venue-full` (any case names).

## Main finding
The event page has the code for parking and wheelchair, but **the database does not send them**. `_event_view_snapshot_compat_v1` (behind `event_view_p5`) builds the venue without parking, wheelchair, ID, bar or cloakroom. So those rows, and the matching chips on the ticket page, never show today. The venue page's read, `get_public_venue_by_venues_id`, sends everything except wheelchair. Read from the production functions on 2026-12-28.

## Field trace
"Read" = sent by the page's database function. Line numbers are on `main` at 0b72fb5. `VE` = `src/pages/VenueEntity.tsx`, `VB` = `src/modules/event-page/bento/blocks/VenueBlock.tsx`. Every "no" on the event page also holds for `BentoPage.tsx`, which passes venue facts only to `VB` and the tickets page (lines 998-1005). "Saved" = public venues with the fact, out of 69.

| Fact | Saved | Read: event / venue | On event page today | On venue page today | Drawn |
|---|---|---|---|---|---|
| Parking | see note | no / yes | no (coded at VB 106, never sent) | yes, VE 764 | event |
| Parking cost notes | 4 | no / yes | no | yes, VE 764 | event |
| Wheelchair | 28 | no / no | no (coded at VB 106, never sent) | no | both |
| Access note | 7 | no / yes | no | yes, VE 766 | event |
| ID required | 41 | no / yes | no | yes, VE 760 | event |
| Bar | 51 | no / yes | no | yes, VE 758 | event |
| Cloakroom | 33 | no / yes | no | yes, VE 759 | event |
| Last entry | 7 | no / yes | no | yes, VE 761 | event |
| Floor | 18 | yes / yes | no | yes, VE 777 | event |
| Water | 8 | no / yes | no | yes, VE 762 | event |
| Food | 1 | no / yes | no | yes, VE 763 | event |
| Getting home | 2 | no / yes | no | yes, VE 765 | event |
| Capacity | 22 | yes / yes | no | yes, VE 778 | event |
| Rules | 1 | no / yes | no | yes, VE 767 | event |
| Station 1 | 67 | yes / yes | yes, VB 32 (hidden with no minutes) | yes, VE 735 | words only |
| Stations 2 and later | 13 | yes / yes | no, VB 32 reads the first | no, `extractNearestStation` reads the first | both |
| Station type | from lines and mode | yes / yes | yes, VB 36 | no: says "Nearest station" | both |
| Walk minutes | most | yes / yes | yes, VB 33 | yes, VE 735 | words only ("about") |
| Transport notes | 4 | yes / yes | no | no | both |
| Videos | 5 (one each) | no / yes | no | first one only, VE 786 | both, every video |
| Feature tags from the list | 60 | yes / yes | no | yes, VE 776 | event |
| Custom tags | 0 (removed on save) | - | no | no, skipped by `VenueFacilitiesCard` | both |
| Opening hours | 20 | no / yes | no | only when no event is coming, VE 593 | both |
| Photos | 68 | yes / yes | first one only, VB 84 | yes, VE 656 | event: the rest; venue: no blank tiles |

Note on parking: all 69 rows have the parking field, but it is often blank inside; the count of usable notes was not taken.

## What is drawn
- **Event page:** the small venue box keeps name, address, first photo and the nearest station. A new tile, "The venue", sits after Schedule and About and holds the rest. It uses the page's own tile, small label text, cells and pills.
- **Venue page:** same cards as today. Added: a row per station (nearest first), a "Getting here" note, step-free words in the Accessibility card, opening hours always, every video, custom tags.
- **P813:** no made-up labels. No photos = one short "No photos yet" strip. One photo = full width.
- Unknown facts have no row. "No parking" is never written.
- If the venue has no photo but an event has a poster, the venue page still shows the poster, as today.

## Coverage
14 of 14 cases (7 on each page), at 390x844 and 320x640: 0 sideways spill, 0 cut text, 0 page errors. The check that nothing is cut off in the event page's venue box was made to fail on purpose first. At 1400 wide no two venue page sections overlap (full and none).

## Needs a database change (admin repo) before it can go live
1. Send `wheelchair` from `get_public_venue_by_venues_id`.
2. Send the missing facts from `_event_view_snapshot_compat_v1` (parking, cost notes, wheelchair, access note, ID, bar, cloakroom, last entry, water, food, getting home, rules, videos, opening hours).
3. **Custom tags, owner choice:** the trigger `tg_validate_venue_facilities` drops any tag not in the list when a venue is saved. Showing them means keeping them. Typed words would then be public without a check.

## Owner choices
- The event page tile is long when everything is filled (about 1,250px). Opening hours are the easiest cut: they are the venue's hours, not the night's.
- Venue description, contact details and FAQ stay on the venue page only.

## When building it for real
- `VenueFactsTile.tsx` imports helpers from `VenueEntity.tsx`. Move them to a shared file and load the tile lazily: `/event/:id` has little room in its size budget.
- The ticket view (not touched: another job holds it) builds its chips from ID, bar, cloakroom, features, floor and parking. Once the database sends the facts, ID, bar, cloakroom and parking appear by themselves. Later it could add wheelchair, last entry, stations and transport notes.

## Six situations
- Signed out: both pages are public; same view.
- No signal: the pages' existing error state; nothing new.
- Reload or back: read-only pages; nothing to lose.
- Second save: nothing saves.
- Account type: same view for everyone.
- Off or not loaded: a missing fact is hidden; feature tags wait until the tag list has loaded.
