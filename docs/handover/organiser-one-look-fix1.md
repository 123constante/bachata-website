# Organiser one look, review fix 1 (PR #3666)

## Done
- Festival About, flyer and gallery save to the event (`series.upsert`), not the date. The sheets show the
  event's values, say nothing about "this night", and offer no "Back to usual" (a festival has no date-level
  value dancers see). `default_cover_image_url` also sets `poster_url` on the server.
- Courses: no change. `event_view_p5` (the public course page) reads the night override for description,
  cover and gallery.
- Details, Prices, All dates and History are linked from one-off, course and festival event screens. Details
  and Prices are new chips in `EventLinks`; weekly events are unchanged.
- Venue search with venue add off offers no new venue and no Google Maps link lookup. A map result of a
  name or postcode search only helps find a listed venue at the same postcode.

## Tests changed
Tests that add a venue ran with the switch unset (off). They now turn it on. Off expects no "None of these"
and no Google Maps link. Some of these edits came from another session's commit on this branch.

## Left
- One live festival has an old date override on description, flyer or gallery. It is left in place: the
  festival page does not read it. Other places that read a date override may still show it.
- Venue and price sheets for a festival are unchanged.
- Review follow-ups 3 to 6 were not in the brief.
- Not checked: the value of `VITE_ENABLE_VENUE_ADD` in Vercel.
