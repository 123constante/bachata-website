# Brief: night facts: my-night screens show that date's venue, address, flyer and title
Brief-version: 2
Branch: claude/night-facts-mine
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 14 files, 350 lines
Design: https://claude.ai/artifact/UgKtGiw95vR93JrsJ8scqa ; code of the drawing: branch claude/night-facts-draw at 3c5f6ccd6, folder prototype/night-facts/

## Goal
A person who holds a place (raffle win, ticket, going) sees the venue, full address, map, event page, flyer and title of THAT date, not of the usual weekly event. The database already sends these (released 2026-12-28); the site does not show them.

## What main lacks
- extends: event links from holder screens open the event without the date -- grep: occurrenceId

## Server keys (live now)
New on the raffle night objects (raffle_my_wins_v1 wins, pick-again nights), my_tickets_v1 tickets, ticket_order_public_status_v1, get_my_going_v1 rows, and get_public_dancer_extras_v1 going_next:
venue_name, venue_address, venue_postcode, venue_map_url, event_path (site path, already carries occurrenceId), flyer_url, series_title (null = same as the title).
Not every reply carries every key (going_next has only venue_name, event_path, series_title). The title and event_title values are already the date's own title. Raffle poster_url is already the date's flyer. Parse every key defensively: a missing or odd value is null and the screen behaves as today.

## Files
- src/modules/going/goingRpc.ts
- src/modules/dancer-app/screens/nights/nightsModel.ts
- src/modules/dancer-app/screens/nights/NightsScreen.tsx
- src/modules/dancer-app/public-page/model.ts and the one component that renders going_next rows
- src/modules/dancer-app/screens/tickets/model.ts and TicketCard.tsx
- src/modules/tickets/myTicketsModel.ts, MyTicketsPage.tsx, ticketCheckoutModel.ts, TicketThanksPage.tsx
- tests beside these files

## What to build
NightFacts.tsx and nightFacts.css are already on main (src/modules/dancer-app/screens/home/): import them, do not edit or copy them.
4. Nights list and Home going card: the event link uses event_path; under the venue name show the address with postcode in the same muted style; series_title small under the title when present. Rows stay one link: no nested buttons.
5. Public dancer page going rows: link uses event_path; series_title as in 4.
6. My tickets (/account/my-tickets): under each ticket's date use the NightFacts block when venue_name is present, in the page's own colours; "Event page" uses event_path. Thanks page and the dancer-app ticket card: the event link uses event_path (keep the existing sub-address and encoding rules for event links); the thanks page also shows venue name and address line when present.
These screens in 4 to 6 were not drawn: add only the lines named, change no layout.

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
Tests cover: date venue differs from usual; no address; dated links on every screen; own title with series name; old reply without the new keys; unsafe mapUrl or event_path refused. Walk at 390x844 and 320 wide: nothing spills sideways. One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
