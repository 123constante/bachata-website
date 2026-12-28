# Brief: night facts: win card and pick list show that date's venue, address, flyer and title
Brief-version: 2
Branch: claude/night-facts-screens
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 14 files, 500 lines
Design: https://claude.ai/artifact/UgKtGiw95vR93JrsJ8scqa ; code of the drawing: branch claude/night-facts-draw at 3c5f6ccd6, folder prototype/night-facts/

## Goal
A person who holds a place (raffle win, ticket, going) sees the venue, full address, map, event page, flyer and title of THAT date, not of the usual weekly event. The database already sends these (released 2026-12-28); the site does not show them.

## What main lacks
- extends: winner card shows the venue name only, no address, Map or event link -- grep: venue_name

## Server keys (live now)
New on the raffle night objects (raffle_my_wins_v1 wins, pick-again nights), my_tickets_v1 tickets, ticket_order_public_status_v1, get_my_going_v1 rows, and get_public_dancer_extras_v1 going_next:
venue_name, venue_address, venue_postcode, venue_map_url, event_path (site path, already carries occurrenceId), flyer_url, series_title (null = same as the title).
Not every reply carries every key (going_next has only venue_name, event_path, series_title). The title and event_title values are already the date's own title. Raffle poster_url is already the date's flyer. Parse every key defensively: a missing or odd value is null and the screen behaves as today.

## Files
- src/modules/dancer-app/screens/home/WinTicket.tsx (new, from prototype/night-facts/views/)
- src/modules/dancer-app/screens/home/NightFacts.tsx (new, same source)
- src/modules/dancer-app/screens/home/nightFacts.css (new, same source)
- src/modules/dancer-app/screens/home/homeRaffleWin.tsx
- src/modules/dancer-app/screens/home/raffleWinModel.ts
- src/modules/raffle-win/model.ts
- src/modules/raffle-win/pick/PickEventCard.tsx (new, from prototype/night-facts/views/)
- src/modules/raffle-win/pick/EventCard.tsx (delete)
- src/modules/raffle-win/pick/PickScreen.tsx
- src/modules/raffle-win/pick/pickModel.ts
- tests beside these files

## What to build
1. Move WinTicket.tsx, NightFacts.tsx, nightFacts.css and PickEventCard.tsx byte-equal from the drawing branch (git show). Small additions are allowed; a rewrite is not.
2. Winner card: homeRaffleWin.tsx keeps reading the data and hands it to WinCard. Every current win gets its own ticket, soonest first, each with its own "when" line and its own "I can't come" (today only the first shows). timeLine is always null: no times on the win card. seriesName = series_title. posterUrl null = the title is drawn in the flyer's place.
   facts: venue = venue_name; address, postcode as sent; mapUrl = venue_map_url, else a Google Maps search for venue name plus postcode (encoded); eventUrl = event_path, else /event/<public_event_id>?occurrenceId=<occurrence id>. No venue_name at all: leave the facts block out (small addition). Accept only an http(s) mapUrl and a site-relative event_path (starts with "/", not "//").
   Door view, share and "can't come" keep working as today.
3. Pick list: PickScreen uses PickEventCard.tsx. Search matches the venue and title of ANY date of an event, not only the first.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, organiser screens (EveryBody, NightBody, venue sheets: a later job), emails, supabase/**, migrations, workflows, scripts/**, prototype/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: same as today on every screen (win card, nights and my tickets need sign-in; the pick link and public dancer page work as today).
- No signal: same error and retry states as today; a flyer that fails to load shows the title or initials, never a broken image.
- Reload or Back: facts come from the same reads; Back from the event page returns to the card or list.
- Second save: n/a because nothing new is saved; "can't come" and lock are unchanged.
- Account type: dancer, organiser and admin accounts see the same holder facts; no role branch is added.
- Off or not loaded: a reply without the new keys (old cached reply) renders as today with no empty rows, "null" or dead buttons.

## Done when
Tests cover: date venue differs from usual; no address; no map link; no flyer; own title with series name; two wins; search by a later date's venue; old reply without the new keys; unsafe mapUrl or event_path refused. Walk at 390x844 and 320 wide: nothing spills sideways. One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
