> Owner idea (from the impeccable critique of their screenshot of the organiser page lower half): "Mockups" (show me before I pick), "All five issues"; then "ask an independent model like Fable to design this section ... as creative as possible using the design we have at the top". Picked 2026-12-12: Fable's TICKET WALL; wording "events"; other defaults accepted.
Mockup (frozen once "build this"): https://claude.ai/artifact/6FdWHAxFoM7gpBC3TbSUba ; source plans/organiser-lower-fable-mockups/lower-fable.html. Superseded first design: artifact 3Wb6E2wWChBrTpWuVtBRcM (plans/organiser-lower-mockups/, INVENTORY.md = live-page facts).
Goal link: look-only polish on /organisers/:id lower half. Not a tickets-per-week lever by itself. Switch: none (look-only), owner may veto. Separate job from the hero line (FEATURE-organiser-hero-duplicate-line.md).

## Five issues -> ticket wall fix
1 Only 1 of 20 dates visible -> 4 equal tickets, then "Show more events", month dividers. 2 Identical flyers -> past stubs say weekday + date + venue. 3 "41" shown 4x -> once, big gold "41 events hosted". 4 Chip covers flyer -> chip beside weekday. 5 "Alex..." "Lon..." cut -> venue own line, wraps, no city.
Look: upcoming = ticket (gold date stub left, perforation, WEEKDAY (+ time singles) + chip, name, venue, "View event" or "N dates" + "See dates"; small flyer right); soonest ticket has the filled gold stub. Series = stacked ticket. Past = 2-col torn stubs (flyer/initials, weekday, date, venue; no name); year chips + "See all events" in one row.

## Journeys
1 Visitor: /organisers directory -> profile -> scroll -> tap ticket or View event -> event page -> Back (existing scroll restore, untouched).
2 Visitor: event page organiser link / shared link / search / QR -> profile.
3 Visitor: Show more / Show fewer; See all events / Hide the full list; year chip -> full list at that year.
4 Visitor: series ticket -> dates sheet (reuse the live one; Fable drew a working sheet) -> pick a date -> event page; close sheet -> back on the page.
5 Dancer logged in, admin: same as visitor.
6 Organiser owner (eip): Create-event slot stays under the empty message; no pencils in this section.
7 Error: feed error line + retry (existing FeedErrorLine kept). Not found: untouched.

## Data sources (read, not assumed)
- get_organiser_nights_v2 upcoming: next N, page asks 20 (ORGANISER_UPCOMING_NIGHTS_CAP), server clamp 1..100; live+active organisers only; cancelled excluded before limit; row = calendar-event row + city_name. Page groups by event_id: 3+ dates = series, 1-2 = singles (groupByEventId).
- Same RPC, past: is_past only, no cancelled, newest first; page asks 5000 but SERVER CLAMPS TO 200, so "events hosted" and year counts stop at 200 (prod max 92 today; admin-side fix = separate job, flagged).
- Row has no level/price/genre; time on singles only. One series = one flyer for all dates (identical flyers are real). Missing flyer = gradient + initials. Chip text = countdownChip (Tonight .. "Feb 2027").
- Dates sheet / series dates come from the same upcoming rows (no extra query).

## Grid
Columns struck for all rows: cancelled (RPC never returns them here); over-100 (upcoming capped 20; past max 200 by server).
| Screen | empty | one | many | past-only | loading | error | no access | slow phone |
|---|---|---|---|---|---|---|---|---|
| A Next events tickets | mocked ("No dates announced." + Browse events) | mocked (Few: one ticket, no button) | mocked (Big: 8 rows from 20 dates, cap line) | mocked ("Recently hosted" + message) | n/a: existing skeleton kept | n/a: existing FeedErrorLine + retry | n/a: public | mocked: flyers 56px only; list renders without images |
| B Past stubs | mocked (Brand new: section hidden, "Nothing yet") | mocked (stub grid, odd cell empty) | mocked (6 stubs + See all) | mocked | n/a: kept | n/a: kept past error line | n/a: public | mocked: 6 small stubs |
| C Dates sheet (series) | n/a: only opens from a series | mocked (opened, Big) | mocked (6 or 8 dates) | n/a | n/a | n/a | n/a | to prove in spec: scrolls inside sheet |
| D Full past list | n/a: opens only above 6 | n/a | mocked (Big: month groups, year chips) | n/a | n/a | n/a | n/a | n/a |
Cases mocked: Big, Few, No flyers, Nothing upcoming, Brand new.

## Silent decisions (my default; OWNER accepted all 2026-12-12 unless marked NEW)
1 Wording "events" ("Next events", "Past events", "N events hosted", "Show more events", "See all events", "Showing the next 20 events"); owner chose.
2 "Show more" counts ticket rows (series = 1 row); cap line stays true to the 20-date cap.
3 Venue without city; series across cities: first date's venue.
4 Chip wording unchanged; only its place moves.
5 Past stubs carry no event name (flyer/initials identify); weekdays in full, small caps.
6 Hosted count cap 200 left as is; no stored data change.
7 Create-event slot (eip) stays where it is.
8 Release: look-only, everyone at once, no switch.
9 NEW: soonest ticket alone gets the filled gold stub; all others outlined.
10 NEW: "See all events" full list = month groups newest first, year chips jump to that year (Fable drew it); replaces the old per-year accordion with 8-row limit.
11 NEW: month dividers use London time; a ticket is one tap target (whole ticket, min 44px).

## Done sentences
1 A big organiser's page shows 4 equal tickets, month dividers, then "Show more events".
2 No chip sits on a flyer; on every ticket it sits beside the weekday.
3 "events hosted" count appears once on the page.
4 Every past stub shows weekday, date and venue; venue wraps, never "...".
5 1-3 upcoming dates: no Show more button, no empty gap; one date: one ticket.
6 Nothing upcoming, brand new, no flyers each match their mockup case.
7 A ticket opens the same event page as before; a series ticket opens its dates sheet and each date opens its event.
8 Feed error line and retry still work; nothing blank on error.
9 Typed input is never lost on any error: n/a, no input in this section, nothing saved.
10 Live screen matches the frozen mockup at 390x844 (screenshot diff); live check after release.

## Critique fixes (2026-12-12, critic sonnet, verified)
12 Feed cap = 20 DATES not tickets (src/pages/OrganiserProfile.tsx:802 groupByEventId; organiserPublicProfile.ts:138). UPCOMING_VISIBLE 3 -> 4 (:309,:1245); Show more hidden at 4 or fewer TICKETS (also when a series eats the dates). Done 5 extended.
13 Month dividers + year counts group by the wall-clock key (formatWallClockLocal of displayStart), never new Date(). Venue and name: wrap, overflowWrap anywhere, dir="auto" (RTL/emoji). Test: midnight-London event, long/RTL/emoji name at 360px.
14 Show more / full-list open state is lost on Back: ACCEPTED (page re-collapses), unless owner wants sessionStorage. Full past list: images lazy, small width (srcWidthFor).
15 Series across cities: first date's venue (decision 3 stands); seriesCityLabel left unused here.
Build split: 4 small PRs (NightsCard ticket, past stubs, full list, page wiring); reuse nightsCardModel.ts helpers + eventListGrouping.ts + live series sheet.
