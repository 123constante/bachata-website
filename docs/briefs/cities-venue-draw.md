# Brief: Cities S1: draw venue screens for any country
Brief-version: 2
Branch: claude/cities-venue-draw
Lane: normal, Sonnet. Repo 123constante/bachata-website. Drawing only: NO PR, no merge.
Size: 10 files, 1300 lines
Design: docs/briefs/cities-venue-draw-INVENTORY.md (on this brief branch)

## Goal
A DRAWING for the owner to approve on a phone: the two venue-add paths and the front-door sign-up as they will look for a venue in ANY country. No app behaviour changes, no database, no edge function, no flag, no real network call. Create the branch from main, push only it. Never run `gh api`.

## Inventory first
Read docs/briefs/cities-venue-draw-INVENTORY.md: every field, button and message of these screens today. Every one stays unless this brief removes it. Report coverage N of N.

## What main lacks
- changes: no drawing of the venue and sign-up screens for a venue outside the UK -- grep: prototype/cities-venue

## Files
- src/modules/organiser/shared/VenueAddSheet.tsx
- src/modules/organiser/shared/venueAddMatch.css
- src/modules/organiser/shared/VenueEditSheet.tsx
- src/modules/organiser/shared/VenueFlow.tsx
- src/modules/organiser/doors/screens.tsx
- prototype/cities-venue/data.ts (new)
- prototype/cities-venue/main.tsx (new)
- prototype/cities-venue/index.html (new)
- prototype/cities-venue/vite.config.mjs (new)
- prototype/cities-venue/walk.mjs (new)

## What to build
Same method as prototype/venue-lookup (read it first). Edit the REAL screen components so they can show the new states. Screen files only show things: all data arrives as props or from data.ts, and the app passes none of the new props, so live screens look exactly as today. Those exact files later move into the app. Each case is picked by `?case=<name>`, shown with the real site header and footer, plus an index page listing every case in journey order. walk.mjs opens every case at 390x844 and 320x640, reports sideways spill and page errors, saves a picture per case under prototype/cities-venue/shots/ and commits them. Made-up venues, people and phone numbers only; use Mumbai (district Powai), Madrid, New York and Croydon (district of London).

What changes for a venue outside the UK (London venues look as today):
- City always shows with its country: "Mumbai, India"; a suburb shows "Powai, under Mumbai".
- Abroad, one quiet line on the venue card: "Event times are Mumbai time". No such line in the UK.
- No town found: the venue still saves with everything typed; the card asks "Which town is it in?" and says the event cannot go public without it. Never fill London.
- UK-only helps (postcode field wording, "Use postcode instead", nearest station) are hidden abroad.
- Front door: "Town or city" takes any country, each pick row shows "City, Country". Remove "That place is outside the UK. Message us on WhatsApp." and offer a plain line for a town the list does not have.
- Front door "How do dancers pay?": the Price box shows the currency of the venue's country (euro for Madrid, rupee for Mumbai, dollar for New York, pound for UK) and the organiser can change it. Report whether the signed-in editor already has a currency choice; do not draw it.

Cases (name each):
- Front door (VenueAddSheet match+hold inside doors): town step worldwide pick list; town not listed; venue list abroad; venue list empty; add venue: search results abroad; "Is this it?" Mumbai with district; "Is this it?" Madrid; "Is this it?" New York; typed venue form abroad; no town found (asked); pay step euro; pay step with currency choice open; "Make my page live" refused because no town.
- Signed in (VenueFlow with the VenueEditSheet card): finder abroad with results; "Is this it?" abroad; "Type it in" abroad; no town found; duplicate "Is it <name>?" abroad; save failed with typed text kept.
- One London case per path, unchanged, for comparison, and one Croydon case showing "Croydon, under London".
Standard loading and error states: do not redraw them. If a case cannot be drawn on the real component without a rewrite, stop on that case, say why, draw the others. Admin screens are not part of this job.

## Prototype checklist
- [ ] City with country on every card and list row
- [ ] District line "under <city>"
- [ ] Venue-time line abroad only
- [ ] "Which town is it in?" and the cannot-go-public line
- [ ] Postcode and station help hidden abroad
- [ ] Town pick rows "City, Country"; town-not-listed line; outside-UK message gone
- [ ] Price currency shown and changeable
- [ ] Index page and walk pictures for every case
Rule: end the report with a tap table (button | destination | prototype/OLD); any OLD row = not done. A tap on a control this drawing does not change may show a plain "as today" case.

## Do NOT touch
EventCalendar.tsx, calendar/**, useCalendarEvents.tsx, src/components/ui/dialog.tsx, src/modules/organiser/p3/new/**, doorModel.ts and doorApi.ts, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (draw and report each line; the drawing saves nothing)
- Signed out: the front door is used signed in by email code as today; no new gate.
- No signal: the venue search shows its existing "could not check" line with "Try again"; typed text stays.
- Reload or Back: n/a because the drawing reads made-up data only and adds no draft storage.
- Second save: n/a because nothing is saved; save buttons keep their existing busy state.
- Account type: n/a because the change adds no control limited by account type.
- Off or not loaded: with no country known yet, show the city alone, never London by guess.

## Done when
One push of the branch with the pictures; no PR. Typecheck, unit tests and lint for the touched files pass. Report: each case drawn or not drawn (N of N), inventory coverage, spill and error results, head sha. Last commit subject ends with the [worker-done ...] marker.
