# FEATURE: organiser app redesign
"in order to edit an event, you should click the Events tab. What do you think? Let's continue to brainstorm this."
Decisions: GRILL-home-tab.md. Drawing (owner said yes 2026-12-31): https://claude.ai/artifact/K65kapSvHgmpytJvcJKDkA
v1 = new bar + soft white look, only what works today. Screens: website:src/modules/organiser/p3/ (W). Code read 2026-12-31 (27b01a917).
## Journeys (23)
1 Owner: sign in, Events, next night, Send to WhatsApp (tracked link from organiser_share_code_v1), back. | 2 Owner: event day, Check people in, door, scan/search, undo, back to Events. | 3 Owner: Events, an event, edit, save, back.
4 Owner: Events, create, publish (draft kept in this tab only). | 5 Owner: Money, a night's money, refund a person, back. | 6 Owner: Events, night, Cancel this night, refunds are a separate step.
7 Owner: More, team, invite helper or manager, door link. | 8 Owner: More, my public page / my details / get paid (Stripe out and back) / help / leave to public site. | 9 Owner with two pages: page switcher, `?o=`; an accepted invite lands here.
10 Manager: same, no Money tab, no money anywhere. | 11 Draft-only or new account: Events shows "Put it live" (sketch pick 6A) or the empty state. | 12 Signed out: sign-in guard, returns to the same address.
13 Old links: /account/o/*, /account/tickets/* (Stripe return), /account/continue, deep link to events/:id/*; unknown path goes to Events. | 14 Door helper: /door/join, /door/:seriesId. Not part of this app, unchanged. | 15 Platform admin: passes money and door checks; no own screen.
16 Contributor (role exists, 0 in prod): sees no nights; empty state says ask the owner. | 17 Two events on one night: Events shows both today, earlier start as the big card. | 18 Refund request: dancer asks; owner sees it (bell, Money), answers Refund or Say no; manager never sees it.
19 Event, raffle: nights and winners; owner/manager edit, other members view. Screen unchanged. | 20 Event, guest list: names, tickets, in / not yet; no money for anyone. Screen unchanged. | 21 Course: Events, the course, edit in the course editor, cancel one class (preview first).
22 First-time organiser: setup, empty Events, create, publish, first share. | 23 Pause or restart an event: owned by LIVE-stop-event, not redrawn here.
Dancer and logged-out public: no change.
## Data sources (read definitions; filters)
| Source | Real filters | Screen consequence |
|---|---|---|
| organiser_home_v1 | owner/manager; no template/archived; next_dates = first 3 scheduled by FIRST day; one line uses UTC date | no cancelled nights arrive; running festival vanishes (P913) |
| programme read (next night sessions) | all days of the occurrence | days drawn as one night (P914) |
| ticket_door_list_v3 / counts_batch | 500 cap; Home reads only 3 nights | no "sold" beyond them; counts_batch filters NOT VERIFIED |
| ticket_sales_by_night_v1 | ONE series per call; owner or admin only; cap 400 nights; has a series pool row | Money needs one call per event with tickets; no proven all-events total |
| ticket_sales_summary_v2 | non-money seats: refunded counted as paid | managers see "sold" only, may include refunded |
| ticket_orders_for_organiser_v1 | owner money only; newest first; pages 1-100 | refund from a person: owner only |
| organiser_share_code_v1, organiser_team_v1 | owner/manager; members only | others: plain link |
| stripe accounts, ticket_types tables | any member by RLS | Money hidden in UI for managers is not a new lock |
| organiser_refund_requests_v1 | ONE night per call; open only; only who may handle money | no all-nights count: bell/Money read each night with sales |
| organiser_raffle_nights_v1 | one series per call; raises if signed out; non-member told nothing; all its nights | raffle stays per event |
| guest list read (R4GuestList) | one series; names, tickets, in / not yet; definition NOT VERIFIED | stays inside the event |
Live flag values (organiserHomeV2, Match*, Look*): NOT VERIFIED. Check before drawing.
## Prod shapes (56 organisers)
0 events 2; draft only 2; upcoming 29; none upcoming 23; over 100 past nights 2; paid sales 4; 40 paid orders; 0 door seats ever; 30 owners, 51 managers; 27 upcoming nights with no start time; 14 of 16 festivals multi-day; 2 series with no photo.
## Grid (m = mocked)
| Screen | empty | one | many | past | cancelled | loading | error | no access | slow phone |
|---|---|---|---|---|---|---|---|---|---|
| Events + next night card | m | m | m | m | m | m | m | m | m |
| Money | m | m | m | m | m | m | m | m | m |
| Money of one night | m | m | m | m | m | m | m | m | m |
| More | n/a: fixed rows | m | m | n/a: no dates | n/a: no dates | m | m | m | m |
| Night (link, share, people, cancel) | m | m | m | m | m | m | m | m | m |
| Door (look only) | m | m | m | m | m | m | m | m | n/a: unchanged behaviour |
| Edit event (existing editor, look unchanged) | n/a: always one event | m | n/a: one event | m | m | m | m | m | n/a: unchanged |
| Refund requests | m | m | m | m | m | m | m | m | m |
| Raffle, guest list (unchanged screens, entry row only) | m | m | n/a: unchanged | n/a: unchanged | m | n/a: unchanged | n/a: unchanged | m | n/a: unchanged |
Error, loading, offline use one standard design (METHOD step 9).
## Silent decisions (my default)
- D1 Soft white look: Events, Money, More, night. Inner forms and editor keep today's layout.
- D2 P913 and P914 fixed in this job (server read change). P915: fix end-time rule; correcting the one saved festival is a STORED-DATA change (snapshot first).
- D3 MONEY: Money lists nights with ticket sales, upcoming first, pounds first; no all-events total.
- D4 MONEY: owner only sees Money; manager has Events and More. No sales yet = "No ticket money yet" + add bank details.
- D5 Tickets tab goes (tickets inside each event). Team, my page, details, help, exit link go into More. Switcher and bell stay top of Events.
- D6 Events list: next night big, then soonest first; past events folded under "Past", newest first.
- D7 Cancelled night shows "Cancelled" on its event; it is never the big next night.
- D8 No start time: Check people in shows all event day. Running festival stays big until its last day ends.
- D9 Back from a tab goes to the previous tab; old addresses keep working.
- D10 No switch (look + navigation, no new money action); undo = revert.
- D11 Errors keep what was typed; message says "Nothing was changed. Try again."
- D12 The event page gets an "Edit" row opening today's editor (course: course editor). Editor look unchanged.
- D13 Two events one night: earlier start is the big card, the other directly under it.
- D14 MONEY: refund requests counted from upcoming and past-14-day nights with sales; no new server read in v1.
- D15 Raffle and guest list are rows inside the event, only where the event has them.
## Done when
1 Bar shows Events, Money, More; a manager sees no Money tab, money total or payout; ticket prices are shown (owner click 2026-12-31).
2 The next night's link, share and door are reachable in one tap from Events.
3 Editing an event starts from Events.
4 A running multi-day festival stays on Events, showing one day at a time.
5 A draft-only account sees "Put it live" (sketch pick 6A); an empty one says what to do next.
6 Every screen reachable from today's bar is still reachable.
7 Typed input is never lost on any error, reload or back included where it is kept today.
8 Old links and Stripe returns land on a working screen.
9 Nothing spills sideways at 320 wide; live matches mockup at 390x844.
10 No control points at something the app cannot do.
11 "Edit" on an event opens its editor in one tap.
12 Every open refund request is reachable from the bell and from Money.
## Open
Owner 2026-12-31: D1-D11 accepted. But every button on every screen must be gone through before critique/design (research/organiser-app-2026-12-31/buttons.md).
Screens also booked by editor-one and ticket-qr-link (no live window for either, 2026-12-31): owner picks order before /design.

## Critique 2 (drawn screens, 2026-12-31)
- Reused unchanged, not drawn (keep today's look): Share sheet, Cancel night (LIVE-stop-event), one event's money + one-person refund, buyer list, Get paid, create, edit incl. weekly dates. Say so at the 'build this' ask.
- Build: draft "Put it live" must publish or open the fix screen (live button of that name only navigates).
