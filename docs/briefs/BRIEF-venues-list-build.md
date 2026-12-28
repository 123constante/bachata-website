# Brief: build the approved venues page, part 1 (screen + real data)
Brief-version: 2
Branch: claude/venues-draw
Fix-of: #3862
Lane: careful.

Owner approved the drawing on this branch and said "build this". Read
`prototype/venues-list/BUILD-NOTES.md` and the screen files. No feature switch.
Never run `gh api`. Merge origin/main into the branch first. Keep the PR a draft: part 2 (SEO, server
render, London redirect) follows on this branch, so leave app/ alone unless the build needs it.

## What main lacks
- /venues still shows the old "Tonight First" page -- grep: VenuesScreen

## Files
- src/modules/venues-list/VenuesScreen.tsx (new: git mv of the drawn screen)
- src/modules/venues-list/venues.css (new: git mv)
- src/modules/venues-list/venueFaces.ts (new: rows to screen props, area and date rules)
- src/modules/venues-list/__tests__/venueFaces.test.ts (new)
- src/pages/Venues.tsx
- src/services/venuePublicService.ts
- src/components/ScrollToTop.tsx
- src/pages/__tests__/venuesLondon.bytes.test.tsx
- prototype/venues-list/main.tsx (new on this branch: import path only)
- .claude/rules/design-density.md (one line: venues list soft cards are an approved exception)

## What to build
A. Screen. Move the two screen files without rewriting them; only the small additions below. Copy, sizes
   and CSS stay exactly as drawn. Do not change EventCalendar or calendar files.
B. Data (`venueFaces.ts`, one mapping used by the page AND the server):
   - RPC `get_public_venues_list_v4` gains `week_events: [{date, time|null, name}]` (admin PR, applied
     before this merges): London today to +6, festival days already expanded.
   - events = week_events. If it is empty or missing, use one event from next_event_iso / next_event_name
     (London wall-clock text; slice date and HH:MM, never parse as UTC).
   - Drop dates before London today. usualDays = day_pattern. city cut = londonVenueRows (London) or
     city_name (other cities), as the live page does.
   - area = the live page's postcode rule; no match = "Elsewhere". photo = cover_image.
   - href = `/venue-entity/<slug or id>`, no `?from=`.
   - tonightHref, the three cards, the small links, the Tell us form (existing ListingRequestForm path
     with its typed input kept on error) and breadcrumbs: keep every control the live page has.
C. Additions to the screen:
   - Every venue link stays in the DOM: rows beyond "Show more" and the closed Quiet list are hidden
     (`hidden` attribute), not left out. Hidden photos must not load.
   - The first two card photos load eagerly; the rest stay lazy.
D. Back and reload: area and date come from the address (already in the screen). Back from a venue also
   returns to the same scroll position, "Show more" and open Quiet list, after rows load. This page only;
   no React Router ScrollRestoration.
E. Regenerate `venuesLondon.bytes.test.tsx` on purpose and say so in the PR.

## Prototype checklist
- [ ] H1 "Bachata venues in / London" and the areas sentence under the list
- [ ] Area chips: tap filters, tap again clears
- [ ] Date strip: tap picks a day, tap again clears; only this row stays pinned, also tappable when pinned
- [ ] Clear button
- [ ] Coming up list with day headings; all of tonight, then "Show more venues"
- [ ] Picked date list and "Usually dances" group
- [ ] Venue card: photo, Tonight marker, name, event, walk line ending in two gold footprints
- [ ] Quiet venues fold and rows
- [ ] Loading, failed with Try again, empty city, "Coming soon", Tell us form
- [ ] Tonight link, three directory cards, small links
End the PR body with a tap table (button | destination | prototype/OLD). Any OLD row = not done.

## Done when
- Unit tests: two events one day (earlier name), festival days, untimed, started before midnight, event
  beyond 7 days, missing week_events, no station, no minutes, no photo, no postcode, long names, past
  date in the address, other city, empty city, hidden rows are in the DOM.
- At 390x844 the page matches the drawing (`node prototype/venues-list/shoot.mjs`); nothing spills at
  320 wide; tap targets at least 44px.
- Every CI step that applies to the PR run locally, PR checks green (the review-passed label is mine),
  "Verified on real data" block in the PR body with an honest "Not verified".

Size: 10 files, 750 lines

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: whole page works, nothing needs an account
- No signal: "Couldn't load venues." with Try again; area and date stay chosen
- Reload or Back: area and date from the address; Back also restores scroll, Show more and Quiet list
- Second save: Tell us button is off while sending; a second tap sends nothing
- Account type: same page for every account
- Off or not loaded: no switch; skeleton while loading; a missing week_events falls back to next event
