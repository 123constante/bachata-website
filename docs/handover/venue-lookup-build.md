# Venue lookup build (website): handover

Brief: `docs/briefs/venue-lookup-build-web.md` (branch `brief/venue-lookup-build-web`). Ticket `dt_7ecb65b026cc`. Branch `claude/venue-lookup-draw`, PR #3819.
No new flag, no database change. The new screens show where `VITE_ENABLE_ORGANISER_MATCH_EVENT_PAGE` and `VITE_ENABLE_VENUE_ADD` are on.

## Done
- **Finder and cards** (`shared/VenueFlow.tsx`): one box (name, postcode, link), "Which one?", "Is this it?", "Type it in", "Is it X?". Used by every Where sheet and by the new-event Place sheet (through `VenueAddSheet`; nothing in `p3/new/` was edited).
- **Lookup and save** (`shared/venueLookup.ts`): `venue-lookup` mode `find`, `details` when the pin moves, is typed, or the answer had no station or postcode; saves through `venue_save_v3`.
- **Fix venue details**: the button shows only when `venues.user_id` is the signed-in person. `version` and `user_id` are readable with the app's rights (checked on prod). Only changed facts are sent.
- **P801**: "Could not check" with "Try again" on the new card and on the sign-up card. **P806**: `parkingText()` in `src/lib/venueFacts.ts` is read by the event page, the ticket page and the venue page.
- The event block's drawing-only props are gone; it reads the page's own data. The prototype renders the same components with made-up data.

## What can go wrong with a save (each has a test in `venueFindMatch.test.tsx`)
Double tap; lost answer then retry (same request id); lost answer then more edits (the edits go up as an edit); lost answer then a value put back; another place after a lost answer (new id); already there (yes / no); 10 a day; too many edits; bad input; no organiser seat; changed since opened; another organiser uses it; not yours; venue gone; unknown city; photo fails after the venue is saved; photo answer lost; no pin; a wrong postcode corrected.

## Six situations
- Signed out: no "Fix venue details" button (tested); the organiser area's sign-in gate and the public pages are unchanged.
- No signal: "Could not check" and Try again; typed text kept (tested, and walked).
- Reload or Back: the draft is kept by page address, so one per event (tested, and walked). All new-event drafts share one, because that page has one address. A picked photo is not kept over a reload.
- Second save: button and rows off while saving; the same request id on retry (tested, and walked).
- Account type: only the creator sees the button; the server's `not_yours` is shown in plain words (tested).
- Off or not loaded: a missing fact draws no row for dancers and shows Add for the organiser; lookup down offers "Type it in" (tested).

## Small additions to the drawing
- The credit line; plain words for `slow_down`; "Type it in" also after an error or no result; "Nothing found" with "Search wider"; a map on "Type it in" once the spot is known.
- "Google Maps link" keeps today's one-tap "Paste link". The three ways all open the same box.
- One of our own venues is always shown as a list, even alone: a tap uses it, and nothing is saved.

## Checks
- tsc run on e36253b (`tsconfig.app.json`): 0 errors in branch files.
- Unit suite on d27a27e, before merging main's two newest commits: 45647 pass, 17 fail in 5 files (`integrityCouldNotRun` and four `*.contract` files), the same 17 that fail on main in this sandbox. After the merge: the 330 venue tests pass.
- knip, dancer-area isolation, build and chunk cycles pass after the review fixes; mojibake too. `knip.json` lists the prototype as an entry, because it uses two of the app's components directly.
- `check:bundle-budget`, `check:first-load-requests` and `check:lazy-route-css` fail in this sandbox on main as well (same lazy-css list). `lint:architecture` lists 51 violations; not compared with main. The browser tests (`test:e2e`, `test:e2e:p3`) were not run here. CI has to answer for all of these.
- One review round: five bugs found and fixed, with tests for four (the photo Remove fix has none).

## Needs a decision or another repo
- **Event page parking and step-free need the database.** `_event_view_snapshot_compat_v1` (behind `event_view_p5`) sends no `parking_json` and no `wheelchair`, so those rows stay hidden on the event and ticket pages. The website shows them as soon as the keys arrive.
- `get_public_venue_by_venues_id` sends no `wheelchair` (28 venues say "yes" with no access text), so the venue page cannot show it.
- A shared venue is only known when the server refuses (`shared_venue`): the card then locks name, address and pin and puts them back. To show the lock from the start, the app needs a read for it.
- "Type it in" still needs a spot on the map: with both the lookup and the phone search down, a new venue cannot be saved (the typing is kept).
- "Search wider" uses the phone search only where `VITE_ENABLE_VENUE_SEARCH_BROWSER` is on.
- Sign-up keeps its own "Is this it?" card (name, address, pin): its save takes nothing else. The older add-venue form still runs where the look flag is off, saving through `organiser_create_venue_v1`.
- No Overpass, Nominatim or `venue-resolve-coords` call was found in the website; the only mention is a comment in `scripts/check-venue-coords.mjs`.

## PR #3819 description: needs pasting
`gh pr` is refused in this cloud session. This text passes both body checks:

````markdown
Venue lookup, built on real data (the approved drawing). Adding a venue is now one box, "Which one?", "Is this it?" and one save (`venue_save_v3`). The person who created a venue can fix its details. "Could not check" is never shown as "Not found" (P801), and the event and ticket pages read the saved parking (P806). No new flag, no database change. Details, situations and open points: `docs/handover/venue-lookup-build.md`.

Tests changed because the approved screens replace the old ones: `venueFindMatch`, `eventVenueFixture` (words and taps), `venueAddTopWhere` (stubs the new finder too), and `venueLinkFill`, where one test asserted the P801 bug itself ("source down: rows say not found").

## Verified on real data
- Shapes surveyed: 80 venues on prod, read-only: saved parking (notes and available 11, notes only 12, available only 1, none 56), stations (1, 2 or 4; mode missing, metro, train, airport), step-free (yes, no, unknown), photos (none, one), no street (5), version and creator on all
- Checks run: 46 finder and save tests, 16 parking and station tests (P801 and P806 failed on the old code first), full unit suite, tsc, knip, mojibake, dancer-area isolation, build; the drawing's walk passes 38 of 38 cases and 17 of 17 keyboard cases
- NOT verified: a real signed-in lookup and save on prod; parking and step-free on the live event page, because `event_view_p5` does not send them yet; the bundle-budget, first-load and lazy-css checks cannot pass in this sandbox (the same on main)
## Phone QA
- Sizes checked: 390x844 and 320x640, no sideways spill
- Walked: find, no signal, Try again, pick, type a fact, save offline, reload, save, "Is it X?", different place, saved; then Fix venue details with one fact sent (real components, local answers in the documented shape)
- Not verified: a real iPhone, live map pictures
````
