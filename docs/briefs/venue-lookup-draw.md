# Venue lookup: DRAW the website venue screens on the real components

Brief-version: 2
Size: 14 files, 1400 lines
This is a DRAWING for the owner to approve, not a release. There is no "build this" for app behaviour yet.
Work on branch `claude/venue-lookup-draw` (create it from main). Push only that branch. Do NOT open a PR, do not merge.
Never run `gh api`. No database change, no migration, no edge function change, no new flag, no real network call from the drawing.

## What main lacks
- A drawing of the one venue finder -- grep: prototype/venue-lookup
- A choice list with photos -- grep: Which one?
- Editing a venue you created -- grep: Fix venue details

## How to draw (same method as branch `claude/course-booking-draw`, read `prototype/course-booking/` there first)
- Edit the real screen components so they show the new states. Screen files only show things: data comes in as props or from one small data module. That exact file later moves into the app.
- `prototype/venue-lookup/` holds `data.ts` (made-up venues, people and phone numbers only), `main.tsx`, `index.html`, `vite.config.mjs`, `walk.mjs`.
- Each screen shows with the real site header and footer around it, chosen by `?case=<name>`, plus an index page linking every case in journey order.
- `walk.mjs` opens every case at 390x844 and 320x640, reports sideways spill and page errors, saves one screenshot per case under `prototype/venue-lookup/shots/`. Commit the pictures. The first screenful of S1 and S2 must fit without cut-off text.

## Screens and cases
- S1 Find box (name, postcode or pasted Google Maps link) and "Which one?": empty; 5 candidates, each with a small photo or placeholder, name and address line; "None of these"; "Search wider"; loading; error with "Try again"; slow. Venues we already have come first.
- S2 "Is this it?": EVERY fact that will be saved, each editable, each labelled "found", "check" or "add it": photo, name, street, postcode, city, station with type and walk minutes, parking, wheelchair, website, phone. Cases: all found; some blank; "Could not check" with "Try again".
- Postcode is never filled from the map pin silently: a pick list of nearby postcodes, or type it.
- S3 Type it in (also abroad or outside London): empty form; save failed with everything typed kept.
- S4 "Is it <name>?" duplicate on save: one; several; "No, it is a different place".
- S5 "Fix venue details", under the picked venue in the event editor's Where sheet, only for the creator: blanks; filled; venue shared with another organiser (name, pin, street, city, postcode locked, say why); saving; "Changed since you opened. Reload; what you typed is kept."; not the creator = no button.
- S6 Event page venue block: all facts (station with type, parking, wheelchair, small photo or placeholder); no facts = those rows hidden. No phone or website here. Never write "No parking" for an unknown.
- S7 Public venue page: station, parking, wheelchair, website, phone; blank facts hidden.

Words exactly: "Which one?", "Is this it?", "None of these", "Search wider", "Could not check", "Try again", "Changed since you opened. Reload; what you typed is kept."
Standard loading and error states for S6 and S7: do not draw them.
If a case cannot be drawn on the real component without a rewrite, stop on that case, say why, draw the others.
Admin screens are not part of this job. Do not edit `src/modules/organiser/p3/new/`.

## Files
- src/modules/organiser/shared/VenueAddSheet.tsx
- src/modules/organiser/shared/venueAddMatch.css
- src/modules/organiser/shared/VenueEditSheet.tsx
- src/modules/organiser/p3/v2/VenueFind.tsx
- src/modules/organiser/p3/v2/venueFind.css
- src/modules/event-page/bento/blocks/VenueBlock.tsx
- src/components/venue/VenueDirectionsCard.tsx
- src/pages/VenueEntity.tsx
- prototype/venue-lookup/ (new)

## Six situations (draw and report each line; nothing here saves real data)
- Signed out: finding and editing keep the existing sign-in gate; S6 and S7 are public.
- No signal: S1 and S2 show "Could not check" with "Try again"; typed text stays.
- Reload or Back: the drawing reads made-up data only; say on the screen nothing new.
- Second save: nothing is saved by the drawing; draw the save button disabled while saving.
- Account type: only the creator sees "Fix venue details"; others see no button.
- Off or not loaded: a missing fact is hidden for dancers and shows "add it" for the organiser.

## Report
List each case as drawn or not drawn (N of N), the head sha, spill and error results, and every screen file changed outside the list above.
