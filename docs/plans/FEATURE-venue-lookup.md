"I need the most complete production grade design of it all. Propose a Design ,no patches and dont make mistakes" (owner, 2026-12-27)

# FEATURE: venue lookup, one design (website + admin + server). Design: DESIGN-venue-lookup.md. Evidence: research/venue-lookup-2026-12-27/
Owner clicks 2026-12-27: FULL; website/phone public only after shown on "Is this it?" and saved; fill old venues row by row, snapshot first.
Prod 2026-12-27: 80 venues, 11 draft, all have a pin, postcode, station and creator; 5 no street; website 15, phone 13 (contacts public 8); wheelchair text 7.

## Journeys
J1 organiser, New event, Where: name / postcode / Google link, "Which one?" or "Is this it?", save, back on the step with it picked.
J2 organiser, editor Where (all dates, one date), add date, edit night: same finder; save failure stays on the sheet.
J3 new organiser at sign-up: same finder, held; saved by organiser_setup_v1; signed out later, draft returns.
J4 flyer read: unchanged (picks a unique name match, else "Flyer says ..."); creates nothing.
J5 pick a venue we already have: no save, nothing overwritten.
J6 nothing right: "None of these", "Search wider", then type it in (also abroad / outside London).
J7 duplicate found on save: "Is it X?" yes uses it (typed extras kept as suggestions for blanks only) / "No, it is a different place".
J8 organiser closes, Back, reload, or loses signal: typed values kept (draft per event).
J9 organiser creator: editor Where, "Fix venue details", saves only changed fields. Non-creator sees no button.
J10 admin: find box + same card in the editor; manual edit; AI import fills blanks; merge.
J11 dancer / logged-out: event page (search, link, share) and venue page: station, parking, wheelchair, directions, calendar/.ics. Cannot write.
J12 owner: approve the old-venue fill list row by row (phone page, not an app screen). J13 daily email shows lookup failures.

## Data sources (definitions read on prod 2026-12-27 unless marked)
- get_organiser_venue_options_v1: any signed-in user; EVERY venue incl. 11 drafts; no status filter, no limit, order by name. Gives id, name, neighbourhood, city, street, postcode.
- organiser_setup_venue_check_v1: published/dancer_ready, GB or no city; name search limit 50; 50 m check. Differs from the picker (drafts) = one rule in the new lookup.
- get_public_venue_by_venues_id: venue_is_public only. A draft venue has no public page.
- calendar_events_dto (venue page events): live series, scheduled dates, venue per date; unchanged.
- get_public_venues_list_v4: all public venues, no city filter, no limit; has_parking reads the empty old column (research) = fix.
- Event page snapshot: venue object has no parking key (research, migration 20270328100019) = add parking, wheelchair, station mode.
- organiser_create_venue_v1 / organiser_update_venue_facts_v1 (creator or admin, 30/h): become wrappers over venue_save_v3.
- New, not built: ref_places, ref_stations, ref_osm (loader, 45-day alert); venue-lookup returns our venues first then ref_places, top 5.

## Added by /critique 2026-12-27 (all are part of the job)
J14 organiser saves a venue: venue page AND every event page using it refresh (today only admin save refreshes, and only the venue page).
J15 merged venue (becomes draft): old links and saved drafts land on the kept venue.
Readers: calendar .ics reads get_public_events_list_v2 (no postcode: DB change for Done 6); public-api /api/v1/venues routes (keep shape).
Writers: admin facility/floor alias and promote functions also write venues: they bump version and history too.

Photos (owner click 2026-12-27): small venue photo on Which one?, Is this it? and the event venue block; placeholder when none (79 of 80 have one). Source: venues.photo_url only, organiser upload as today; never from datasets, Google or venue websites. Options list and event snapshot must return it.

## Grid (to be drawn; past and cancelled struck: a venue has neither, the event venue block is the same on such dates)
| Screen | empty | one | many | loading | error | no access | slow phone |
|---|---|---|---|---|---|---|---|
| S1 find box + Which one? | mocked | n/a: one strong match is S2 | mocked (5 + Search wider) | mocked | mocked (Try again) | n/a: sign-in opens first | mocked |
| S2 Is this it? | n/a: needs a match | mocked | n/a: one venue | mocked | mocked (Could not check) | n/a: same | mocked |
| S3 type it in | mocked | n/a: a form | n/a: a form | mocked | mocked | n/a: same | mocked |
| S4 Is it X? duplicate | n/a: only if found | mocked | mocked (list) | mocked | mocked | n/a: same | mocked |
| S5 Fix venue details | mocked (blank facts) | mocked | n/a: one venue | mocked | mocked (stale version) | mocked (not creator: no button) | mocked |
| S6 event venue block | mocked (no facts: rows hidden) | mocked | n/a: one venue | mocked (standard) | mocked (standard) | n/a: public | mocked (standard) |
| S7 venue page | mocked | mocked | n/a: one venue | mocked (standard) | mocked (standard) | n/a: public | mocked (standard) |
| S8 admin editor + find | mocked | mocked | mocked (candidates) | mocked | mocked | n/a: admin only app | n/a: desktop tool |

## Six situations (every screen/save brief answers these)
| | signed out | no signal | reload/back | second save | account type | off/not loaded |
|---|---|---|---|---|---|---|
| Find + save S1-S4 | sign in, draft returns | message + Try again, typed kept | draft restored | same request id, same venue | any signed-in; 10 new a day | tables older than 45 days: still search, alert owner |
| Fix S5 | same | same | unsaved kept | same id; stale version says reload, values kept | creator or admin only | n/a: no switch |
| Public S6-S7 | same page | standard offline | n/a: read only | n/a: read only | same for all | missing fact hidden |
| Admin S8 | admin login | typed kept | form draft kept | version check | admin | lookup down: type by hand |

## Silent decisions (owner clicks 2026-12-27: D2 = creator changes all but name, pin, street, postcode on shared venue; accept all others)
D1 "Fix venue details" sits under the picked venue in the editor's Where sheet; not on the public venue page.
D2 Shared venue (another organiser uses it): creator cannot change name, pin, street, city or postcode; other facts can be changed. CLICKED.
D3 Lookup shows our published venues, plus your own drafts; other people's drafts only as a duplicate warning (P432: unused drafts' names stay hidden). Name of an event's CURRENT venue still resolves even if draft or merged (else editor shows "Venue not set").
D4 Words: "Which one?", "Is this it?", "None of these", "Search wider", "Could not check" + "Try again", "Changed since you opened. Reload; what you typed is kept."
D5 Unknown facts are hidden from dancers, never "No parking". Station line: name, type, about N min walk.
D6 Phone/website: venue page only, not the event page. D7 Lookup limit 60 per hour per person; 8 s timeout.
D8 A hand-cleared value stays empty. D9 Sign-up shows the same "Is this it?" card, no photo step.
D10 p3/new/SheetPlace (opens VenueAddSheet, part of J1) and flyer matching are booked by editor-one: agree the handover before build.

## Done
1. A postcode, a name or a pasted link gives a list or one card; nothing is picked without a tap.
2. Every fact about to be saved is visible and editable on that card.
3. A failed search says "Could not check", never "Not found"; typed input is never lost on any error.
4. Saving twice, or after lost signal, makes one venue.
5. Editing sends only changed fields; a stale screen cannot overwrite a newer edit; machines never overwrite hand values.
6. Event page shows station with type, parking and wheelchair when known; calendar and .ics carry postcode and city.
7. Sign-up and phones on an old page still save a venue.
8. No call to Overpass or Nominatim remains; admin never writes a name into the street box.
9. No old venue changes without the owner's row approval; a named snapshot exists first.
