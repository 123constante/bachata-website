# Venue lookup: BUILD the website screens on real data

Brief-version: 2
Size: 15 files, 1500 lines
Owner approved the drawing ("Build this, keep map", 2026-12-28). Build it on the SAME branch `claude/venue-lookup-draw`. Merge main into it first (never force push). One PR: #3819. No new flag. No database change, no migration, no edge function change. Never run `gh api`.

The drawing is FROZEN. Screen files keep their CSS, sizes, words and layout (read `docs/handover/venue-lookup-draw.md` and the shots in `prototype/venue-lookup/shots/`). Small additions are allowed (credit line, slow_down text). If a screen cannot match, stop on that case and report it.

## Read first (both on branch brief/venue-lookup-build-web)
- `docs/plans/venue-ref-data.md`: the `venue-lookup` edge function (already deployed). New screens use mode `find`; `details` after the pin moves or is typed.
- `docs/plans/FEATURE-venue-lookup.md`: journeys, screen x situation grid, done sentences. Every website line in it is part of this job.

## What main lacks
- The app finder on the new lookup answer -- grep: candidates_state
- A save through the new function -- grep: venue_save_v3
- Organiser edit of a venue they created, with the version -- grep: Changed since you opened

## Save contract: `supabase.rpc('venue_save_v3', { p })`
`p = { venue_id?, version?, facts: {...}, sources: { <fact>: 'hand'|'dataset'|'ai' }, request_id, different_place? }`
- facts keys (organiser): name, address, postcode, lat, lng, city_name, country, website, phone, wheelchair ('yes'|'limited'|'no'|'unknown'), parking_json, transport_json, photo_url (list of http links, up to 10), google_maps_link, place_ref. Any other key is refused.
- New venue: no venue_id. lat and lng required. Edit: venue_id AND the `version` read with the venue. Send ONLY changed facts. Omitted = keep; explicit empty = clear.
- A fact taken from the lookup unchanged: source 'dataset'. Typed or edited by the person: 'hand'.
- `request_id`: one per draft, kept across retries, so a retry returns the same venue (`repeated: true`).
- Answers: `{ok:true,id,entity_id,version,name,address,postcode,city_name,publish_state,skipped?}`; `{ok:false,reason}` with reason `nearby` (has `venues`; "No, it is a different place" resends with different_place true), `stale`, `not_yours`, `not_found`, `city_not_found`. Bad input raises `invalid_payload: ...`. New venues are limited to 10 a day per person, edits and lookups are limited too: show a plain "try again later" and keep what was typed.
- Check `src/integrations/supabase/types.ts` and prod (read-only SELECT) for how the app can read `venues.version` and `created_by`/`user_id` for the creator-only button. If it cannot be read with the app's rights, stop on that part and say exactly what is missing.

## To fix in the same job
- P801: when a source could not be checked, the card says "Could not check" with "Try again", never "Not found" (VenueAddSheet).
- P806: event and ticket pages read the old empty `parking` field; the saved parking is in `parking_json`. Fix every reader. If the page data function does not return `parking_json`, do not change the database: report it under Not verified.

## Also
- Show the credit line from venue-ref-data.md wherever lookup results show.
- `{ok:false, reason:"slow_down"}`: plain words, typed text stays, Try again.
- Never auto-accept a candidate. Never fill a postcode from the pin silently.
- "Search wider" stays the phone's existing search for misses and outside London.
- Keep the drawing's made-up data module under `prototype/`; app code must not import from `prototype/`. `walk.mjs` still passes every case.
- Remove the website's now-unused old lookup client code and calls (Overpass, Nominatim, `venue-resolve-coords`) after checking every caller. Leave sign-up's database path alone.

## Files
- src/modules/organiser/shared/VenueAddSheet.tsx, VenueEditSheet.tsx, venueAddMatch.css
- src/modules/organiser/p3/v2/VenueFind.tsx, venueFind.css
- src/modules/event-page/bento/blocks/VenueBlock.tsx
- the venue lookup / save client module(s) and their hooks, the event page query, tests
Do not edit `src/modules/organiser/p3/new/` unless a caller of a changed function forces it (say which).

## Six situations (test each; report one line each)
- Signed out: finding and editing stay behind the sign-in gate; public pages unchanged.
- No signal: "Could not check" + Try again; typed text kept.
- Reload or Back: draft kept per event, not one for all.
- Second save: button and rows off while saving; same request_id on retry.
- Account type: only the creator sees "Fix venue details"; the server refuses others (`not_yours`).
- Off or not loaded: missing fact hidden for dancers, "add it" for the organiser; lookup down = type it in.

## Before building, write down what can go wrong with each save, and test each one (vitest).
Run the new P801 and P806 tests against the unfixed code first.

## Report
Head sha, checks run, walk result, each situation line, what is not verified.
