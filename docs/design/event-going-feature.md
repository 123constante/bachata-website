Owner: "a button that simply says ... join the events group chat" (+ WhatsApp logo); Who's going: "Complete new design needed"; Get tickets: "it should just say tickets".
Mockup: ~/.claude/plans/event-going-mockups/v11/page.html (v11, published 2026-12-17, owner OK 2026-12-17). Code base for build: origin/main (>= f2e8f6b7b).
## Journeys
- D1 logged-out dancer: link/search/WhatsApp share -> sees count, faces, chat, Tickets; taps sign in -> pop-up (Sign in / Create account / Continue browsing) -> back to page.
- D2 new account: D1 -> finish profile -> back to page -> I'm going.
- D3 signed in, complete: I'm going -> "You're going" (no undo, owner).
- D4 signed in, no dancer profile: "Set up my profile" (setup-profile card, P491 on main; fixes the Going box part of P499) -> back.
- D5 unfinished profile: "Finish your profile" (return path kept) -> back. D6 guest session: sign in with a free account.
- D7 opens faces -> everyone grid -> dancer page -> Back to event.
- D8 group chat tap -> chat app, new tab. D9 Tickets tap -> our Tickets page or organiser site; Back returns.
- D10 past / cancelled / paused night, or switches date on a repeating event.
- D11 bought a ticket (paid or free) while signed in -> already "You're going" (database marks it; refund removes it). Guest order: not marked.
- D12 arrives from calendar, city list, dancer app My Nights or a dancer page -> same boxes; Back returns there.
- D13 slow or offline: save refused or lost -> says why, button stays; leaves page mid-save and returns -> box re-reads the truth.
- D14 was going, profile later incomplete: not counted or listed; button still reads "You're going".
- O1 organiser: no new controls; their ticket link, chat link and on-site tickets drive the boxes. OrganiserGoing screens unchanged. A1 admin: nothing new. Festival page: unchanged.
## Data sources (read on prod 2026-12-17)
- get_nights_going_v1(ids, p_limit=8, allows 1..200, max 200 ids): series live/paused/ended only (other ids silently dropped = "Couldn't load", never 0); status 'going' and complete dancer profile only (first name, city, dance role, photo), one per profile; link only if page public; photo only if public AND show_going_photo; first-come order. Sheet asks p_limit 200: NO database change.
- Rows carry no account id: the viewer is found by their own dancer profile id (hidden page: no id).
- get_my_going_v1: own 'going' nights; upcoming all, past newest 100. Fails -> "Couldn't check if you're going" + Try again, button off.
- set_my_going_v1: refuses not signed in, guest, not live, cancelled, ended, incomplete profile, >60/hour. Network, rate, not found, unknown errors keep the button.
- Night "ended" = end time, or 04:00 London next day if none (same rule client and database).
- Shared code, must not change: EventStickyActionBar (also FestivalDetail), GoingButton (also festival hub), GoingPeopleSheet (organiser screens).
- Page snapshot (event_view_p5): ticket link, chat link, lifecycle. InSiteTicketProbe: buy / quiet (Sold out, Not yet, Closed, Unavailable, Choose a night) / none, 4s timeout.
- Real shapes, next 30 days (91 nights): going 0=87, 1=3, 2-8=1, >8=0; chat none=84, WhatsApp=7, other=0; ticket link 64; cancelled 2; paused 4. Complete profiles 125, photo shows 2.
## Grid
Column "slow phone": n/a for all rows, covered by the loading column (same placeholders).
| screen | empty | one | many >100 | past | cancelled | loading | error | no access |
|---|---|---|---|---|---|---|---|---|
| Going box | mocked | mocked | mocked (23; same stack) | mocked | mocked | mocked | mocked (save, list) | mocked (out, guest, unfinished, no profile, paused) |
| Everyone grid | n/a: not openable with 0 | mocked (same grid, one face) | mocked (23); over 200 shows "+N more" | mocked (same grid, "went") | n/a: cancelled box has no faces | n/a: opens with names already loaded, rest append | n/a: keeps names it has | n/a: public names |
| Chat box | mocked (no link = hidden) | n/a: one link | n/a: one link | mocked (hidden) | mocked (hidden) | n/a: comes with the page | n/a: plain link | n/a: public |
| Tickets block | mocked (no link = Directions) | mocked | n/a: not a list | mocked (hidden) | mocked (hidden) | mocked (blank dimmed block) | n/a: check times out to organiser link | mocked (sold out, not yet, choose night, paused hidden; closed and unavailable use the same quiet block) |
## Silent decisions (defaults)
- Block label "Tickets" for our-site buy AND organiser link; same destinations and click records as live.
- Quiet states: same edge block, dark grey, live words (incl. "Sold out online. Pay at the door."; must fit at 390); "Tickets elsewhere" small link stays above it.
- Paused / ended / cancelled: no block.
- Bar clears the iPhone home bar and keeps data-sticky-action-bar; quick row Directions never doubled.
- Date shown, no time (owner). No undo anywhere (owner).
- Face grid: names link to public dancer pages and count a profile view, as live; hidden page = name only.
- Photo where the dancer switched it on, else coloured initial. Missing-profile line names every missing field, as live.
- List failed to load: "I'm going" stays usable (live), not hidden as in v10.
- Extra error lines (rate limit, night not found, unknown, couldn't check) use the save-failed design. Telegram / Discord / Facebook chat: same button, that app's logo.
- Festival page and hub keep today's look AND Undo: event page gets its OWN state logic (goingState + useNightGoing are shared with FestivalHubGoing). Drops "un-going always allowed" for the event page only.
- Widths (checked 320/390/768/1280): 430px centred column, bar too, as live; under 360px grid faces shrink to 60px so rings do not touch. Build checks 320 and 1280 too.
- Own face: "You" first, own row removed from the list (by profile id; hidden page: by first name). Not counted (profile incomplete) = no "You" face.
- Profile completeness not known yet: "I'm going" enabled; a refusal turns it into "Finish your profile".
- Cancelled or ended or paused, and already going: shows "You're going" / "You went" as a flat label, no tap (owner 2026-12-17: whichever is quickest = label).
- Going is removed only by a ticket refund or profile deletion: no untick anywhere on the site (owner; My Nights has none either).
- New account: going saves by itself once the profile is finished and that night's page is open (owner clicked 2026-12-17).
- No night on the page (no occurrence): no Going box, as live. Removed extra date screen: unchanged.
- Old WhatsApp chat-bubble card (groupChatCard switch) and old going tile are deleted, not switched.
- No switch (look + existing save); auto-save is a stored-data change, so release is labelled risky: walk on test organiser, owner OK.
## Owner answers (clicked 2026-12-17)
- Q1 (27/91 nights have no ticket link): same gold block, "Directions".
- Q2 (after sign-in): going saves by itself, only if the profile is complete.
## Auto-save after sign-in: what can go wrong (stored data, no undo; builder tests each)
1. Saves without a tap (shared or bookmarked link): the intent is stored on the device only by the tap on "Sign in to say you're going", never read from the URL.
2. Old intent fires days later or for the next person on the phone: expires after 30 minutes (2 hours for a new account, line 5); cleared on sign-out and on "Continue browsing".
3. Saves the wrong night: intent holds event + night id; a date switch or another event page never changes it; save only for that night.
4. Saves twice or gets lost: one hook, save only after a FRESH profile check, one in flight; intent removed only on success or a final refusal.
5. Profile unfinished or missing after sign-in (every new account): intent kept, "Finish your profile" / "Set up my profile" shows; saved once when the profile is complete and that night is open. Intent is tied to the first account that signs in; its expiry for this path must cover sign-up time (builder: 2 hours, else they tap).
6. Night ended, cancelled or paused in between: no save, the box shows that state.
7. Already going: no command sent, box shows "You're going".
8. Save refused or offline: "Couldn't save" + "I'm going" button stays; no silent retry.
9. Guest session or sign-in abandoned: nothing saved.
10. Storage blocked, or email link opened in another browser: no auto-save, "I'm going" button works as normal.
11. Sign-in returns to a different page: nothing saved until that night's page is open before the intent expires.
## Done
1. A tap on "I'm going" shows "You're going" and the own face first.
2. A failed save says why and the button stays.
3. Tapping faces shows everyone (up to 200) with working dancer-page links.
4. No chat link, past or cancelled: no chat box.
5. The bottom block never leads nowhere: every state above shows the right words or nothing.
6. Past, cancelled and paused nights show no Tickets block.
7. Ticket and chat taps are still recorded as today.
8. Festival page looks exactly as before.
9. Typed input is never lost on any error (no typed input on these boxes).
10. Live screen matches the mockup at 390x844. After sign-in from the Going button, a complete profile is saved once for that night only; a shared link never saves anything.

<!-- Inventory first: before drawing or building, write INVENTORY.md (every field, state and option from the admin app, the current Website and the public page, file:line cited, GAPs listed) and end with a coverage count. -->
