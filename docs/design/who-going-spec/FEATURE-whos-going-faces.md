"All we are doing is changing the faces, the line underneath it, and the behavior to when people click on the pictures, and then it shows a blurred out sheet and prompts people to sign up." + "the people that have locked their tickets ... the people that add their name on the guest list ... the people that have won the raffle and have locked their QR code" + "no undo once going" + "the 7 is very good" (then: count them too).
Prototype: https://claude.ai/artifact/VszEUEZcEpufMjGNY2j3XZ (v5). Mockup frozen after "build this".

## Journeys
- Logged-out visitor: event page (link/search/QR/back) -> sees clear faces + name line (names blurred) -> taps faces/line -> sheet, blurred faces, gate -> Google/WhatsApp -> returns to the same night, signed in. Abandon: Close/scrim/back = sheet closes, page as before.
- Signed-in dancer, not going: taps I'm going -> locked "You're going" (no undo). Opens sheet -> names; taps a face -> dancer page (only if public profile). Back returns to the event page.
- Signed-in dancer, going: button locked; sheet shows self too. Cancelled night: can take name off (kept).
- Ticket buyer (signed in, complete profile): counted via trg_tickets_going_mark. Refund/void: removed only if the order made the row.
- Ticket buyer as guest (no user): NOT counted today. See decision 4.
- Guest-list person (self-added or organiser-added, status active): NOT read today.
- Raffle winner state locked: NOT read today.
- Organiser/admin: same page; organiser screens (NightHub, P3Going, totals) read the same function.
- Errors: people read fails -> existing retry; sign-in fails -> gate stays, message, nothing lost.

## Data sources (read from code, not assumed)
- _going_nights_v1 (baseline_prod_schema_v2 ~9849): ONLY event_attendance status='going' + complete dancer profile (profile_complete_v1); count = distinct profile; people ordered min(created_at); LIMIT p_limit; person = {dancer_profile_id (null if not page_public), first_name, photo_url (only if page_public AND show_going_photo)}.
- get_nights_going_v1 (~68591): p_limit default 8, max 200 ids; only series live/paused/ended; anon+authenticated may call. Screen assumes anon gets names today -> SILENT: new rule (names hidden signed out) must be enforced by the server, not just CSS blur.
- set_my_going_v1: false = always deletes own row (even past/cancelled); true = errors anonymous_session, not_found, event_not_live, night_cancelled, night_ended, profile_incomplete, rate limit 60/h.
- Tickets: ticket_orders.status pending/paid/refunded/failed/expired/disputed; tickets.status valid/used/void; buyer_user_id nullable. event_attendance.ticket_order_id marks ticket-made rows.
- Guest list: event_guest_list_entries (first_name NOT NULL, status active/waitlist/ineligible/erased, user_id nullable, added_via self/organiser, deleted_at).
- Raffle: raffle_wins.state locked (needs occurrence_id + qr_token); name from raffle_pool (first_name NOT NULL, user_id nullable).
- Other readers of the same count: CalendarGoingFeed/EventCalendar, FestivalHubGoing, dancer app screens, organiser NightHub/P3Going/totals (via _going_nights_v1). Changing it changes all.

## Grid (screens x situations) - all `mocked` unless stated
Screens: A tile (faces+line), B sheet signed out, C sheet signed in, D going button.
Cols: empty | one | many (200+) | past | cancelled | loading | error | no access | slow phone
- A tile: empty mocked ("No one going yet", no faces) | one mocked ("Ana is going", no "and N others") | many mocked (max 5 faces, "+N others") | past mocked ("N went") | cancelled mocked ("N had said they were going", no See all) | loading mocked (blank line, as live) | error mocked (retry button, as live) | no access n/a: public page | slow mocked (button usable before faces load).
- B sheet signed out: empty n/a: no sheet when nobody | one mocked | many mocked (scrolls, max 200) | past mocked | cancelled mocked | loading mocked | error mocked | no access = this screen | slow mocked.
- C sheet signed in: same row, all mocked; hidden-profile person = name only no link; no-profile person (guest list/raffle) = initial circle, no link.
- D button: empty/one/many n/a: same; past mocked (hidden, as live) | cancelled mocked (name-off kept) | loading/error/slow mocked | no access mocked (signed out -> gate).

## Silent decisions (my defaults)
1. Faces order (OWNER 2026-12-18): people WITH a photo first, then the rest (initial circles), in tile AND sheet; inside each group earliest joined first. "Has photo" = server photo_url non-null (public profile + show_going_photo). Name line uses the first two photo people (fills from no-photo if fewer). Max 5 faces in tile, 200 in sheet.
2. Same person in several groups counts once (profile id; user-less people cannot be matched, counted as listed).
3. Blurred signed-out sheet shows no real photos (server sends none), only count of blank circles.
4. Guest ticket buyers with no account: INCLUDE as initial-circle (default); see questions.
5. Sheet over 200 people: first 200, then "+N more".
6. Locked going: OWNER 2026-12-18: UI only (no Undo, no tap-to-undo, hint gone); server un-go left as is, no new server rule. Cancelled-night name-off kept.
OWNER ANSWERS 2026-12-18: count applies everywhere (calendar, hub, organiser); ALL active guest-list names show (self + organiser added); guest ticket buyers included as initial circle, counted.
7. Gate copy as in prototype; after sign-in return to the same night with sheet closed.
8. Erased/deleted/ineligible guest-list entries and cancelled/released/no_show raffle states are not shown.
9. Hidden profile: name only, no link, as live.
10. Calendar/hub/organiser numbers follow the new count (shared function).

## Done criteria
- Faces show clear for everyone; the name line shows names clear only when signed in.
- Signed out: tap opens the sheet with blurred faces, no names, and the gate; Google and WhatsApp lead back to the same night.
- Signed in: names shown, no gate; tapping a public-profile face opens their dancer page; a no-profile person opens nothing.
- The count and faces include tapped-going, issued tickets, active guest list, locked raffle winners, each person once.
- Refunded/void tickets, erased guest entries and released raffle wins never show or count.
- After tapping I'm going the button reads "You're going", has no Undo and no tap-to-undo (name-off stays on a cancelled night).
- Signed-out viewers never receive names or photos from the server.
- Typed input is never lost on any error.
- Calendar, hub and organiser screens show the same count as the event page.
- Live screen matches the mockup at 390x844.

## Owner decisions 2026-12-18 (extra groups)
- Lineup talent (event_series_program_people_p5: teacher/dj/dancer/vendor/videographer profiles on the night's programme): INCLUDED in faces and in the count, each person once. Source read in baseline_prod_schema_v2 ~95763; join to occurrence via program item/day still to be traced by the builder.
- Raffle winners who attended: DROPPED (locked winners already cover them).
- Organiser/host own person profile: INCLUDED (owner click). event_series_p5 has only organiser_ids (organisations), no person column: the org-to-person link (org owner person) must be traced by the builder or critic; if none is clean, stop and ask owner.
- Order rule unchanged: photo people first, earliest joined first.

## Owner decision 2026-12-18 (calendar)
- Calendar /parties and /classes: REMOVE going request + number (owner click "Yes, small removal"). Delete the CalendarGoingFeed mount block at Website src/components/EventCalendar.tsx ~237 (+ goingCounts merge ~168-177 if dead). Do NOT flip GOING_CHECKIN_ENABLED (it also runs the event-page button/faces). Own small PR, no switch needed. Calendar is no longer a reader of the new count.
- Still open: do organiser screens (NightHub, P3Going, totals via _going_nights_v1) show the bigger count or keep the old one? Festival hub and dancer app lists: not yet decided.

## Owner decisions 2026-12-18 (who sees which number)
- Event page + dancer app Home/Nights lists (nightsGoing.tsx, homeGoing.tsx): BIGGER number (tapped-going + tickets + guest list + locked raffle + lineup + host, each person once).
- Organiser screens (NightHub, P3Going, totals): OLD number + locked raffle winners only (owner: "option 1 plus raffle winners"). No guest list, lineup or host in the organiser number. => two counts; organiser path must not silently change otherwise.
- Festival hub: owner skipped/said leave as is (combined question); treat as unchanged unless he says otherwise.
- Calendar: removed (above).

## BUILD THIS 2026-12-18: Pro (owner click "Build this: Pro")
Order: J1 remove calendar going number (EventCalendar.tsx ~237, own small PR, no switch). J2 DB: server hides names/photos from signed-out in get_nights_going_v1 (deep review, anon DB test, EXPLAIN at 200 ids <100ms). J3 faces + name line + blurred sheet + gate + NEW bigger-count function (person_id dedupe; tapped+tickets+guest list+locked raffle; guest/raffle people = initial only, no name) used by event page + dancer app lists. J4 lineup + host (host via organiser_public_team_v1; lineup via one batched SQL, not per-night get_occurrence_program_v1). Organiser screens keep old function + locked raffle winners. Festival hub unchanged. Mockup frozen.
