# FEATURE: ticket QR opens with the normal camera (P790)

Owner, 2026-12-27: "Ticket QR in the buyer email does not open with a normal phone camera... options: make it a link like the raffle QR, or add a hint line". Picked "Accept all": option A (scan, tap Check in).

## Journeys
1. Organiser owner/editor, signed in: camera opens /t/<code>, sees event, night, type, first name, taps Check in, result card, scans next with the camera.
2. Organiser, signed out in this browser (iPhone camera never reaches the Home Screen app): "This is a ticket" -> I am door staff -> sign in -> back to the same ticket.
3. Door helper (one-night seat): signed in, one button per open door -> result card with name.
4. Admin (owner's account): as 1, for any organiser's ticket.
5. Buyer opens own ticket (camera on another screen, or a tapped link): "This is a ticket" -> My tickets.
6. Stranger, or an organiser who does not run this event: same view as 5.
7. Staff use the in-app door scanner or typed box: reads new link and old bare code, unchanged.
8. Leave: Open door screen, Back, close tab. Reload after Check in: page says when it was checked in (name not readable before a tap).
9. New door helper: joins by invite link (unchanged), then 3.
10. A cut-off or mistyped /t link: public view, nothing is read or checked in.
11. Signed in on another Bachata Calendar address (dancer app) but not on www: as 2, sign in once.
12. P793: organiser/admin opens the live door screen days before the event (list, camera, typed code): no check-in until the night is near.
13. P793: door helper on the door screen: seat window already limits them to the night; unchanged.

## Data sources (read on origin/main 2026-12-27)
| Source | Real filters | Page assumes |
|---|---|---|
| tickets read (RLS) | signed in: buyer, organiser owner/editor, admin; status NOT readable | ticket row does not mean staff |
| ticket_types read (RLS) | owner/editor/admin only | type readable = staff for this ticket |
| ticket_door_list_v3 (night null) | earliest night not ended; only tickets valid that night; paid and not void; 500 max | name = BUYER's first name; a missing ticket = no name, not "invalid" |
| my_door_seats_v1 | own unrevoked seats inside window (midnight to noon next day); no night or ticket match | one button per seat |
| admin_event_workspace_p5 (useEventWorkspace) | organiser owner/editor, admin; direct event/night reads are admin-only | event name and night on the staff view |
| ticket_check_in_v3 (night null) | signed in; same night rule; admits at once; answers ok, already_in, wrong_event, not_valid, unknown_code, not_allowed, wrong_night, wrong_day, add_on, unclassified | only called from a tap; send NO night |
| P793: _ticket_door_night_at_v1 / door list v3 | earliest night not ended, can be weeks ahead; door_day returned for festivals only | the screen cannot learn the night date from the list: use useEventWorkspace (organiser/admin) |

## Grid (columns over 100 / error / slow phone are shared below)
| Screen | empty | one | many | past | cancelled | loading | error | no access | slow phone |
|---|---|---|---|---|---|---|---|---|---|
| Staff ticket view (/t) | mocked: not on tonight's list, no name | mocked | mocked: list over 500, no name | mocked: already in / earlier night | mocked: void shows on tap as NOT VALID | mocked: standard | mocked: standard, Try again | n/a: falls to public view | mocked: button shows Checking |
| Helper view | mocked: no open door | mocked | mocked: two doors | n/a: seat window closes | n/a: result card | mocked | mocked | n/a: no seat = public view | mocked |
| Public view (signed out, buyer, stranger) | n/a: shows no data | mocked | n/a: shows no data | n/a: shows no data | n/a: shows no data | mocked | n/a: reads nothing signed out; signed in falls here only on a clean "no" | n/a: it is the no-access view | mocked |
| Result card | n/a: needs a tap | mocked | n/a: one ticket | mocked: wrong night | mocked: not valid | mocked | mocked: no signal, Try again | mocked: cannot check | mocked: button locked |
| Ticket with QR (site, both emails) | n/a: unchanged screens, only QR content | mocked: scan test | n/a: same | n/a: same | n/a: same | n/a: same | n/a: same | n/a: same | n/a: same |
| Live door screen (P793) | n/a: no night = existing "no night" card | mocked: standard NOT OPEN YET card | n/a: same card for any count | n/a: unchanged | n/a: unchanged | n/a: scanner waits for the event read | n/a: event read fails = door works as today | n/a: helper unchanged | n/a: same as loading |
## Situations
- Signed out: public view; sign-in returns to the ticket. No signal: page cannot load from the camera; open door screen is the fallback; tap without signal = NO SIGNAL card.
- Reload/Back: never re-checks in. Second save: button locks; repeat answers ALREADY IN.
- Account type: rows above. Off/not loaded: no switch; organiserTicketing off does not matter (link /door/:seriesId). A failed read shows Try again, never "not staff".
## Silent decisions (my defaults)
- Link: https://www.bachatacalendar.co.uk/t/<code>; only a 64-hex value is wrapped (raffle QRs untouched).
- Public view also says "Bought without an account? Your tickets are in your email." (guests see nothing in My tickets).
- Public view sign-in follows the signinDoors switch, as DoorJoinPage does (both states drawn once).
- Opening never checks in. No Undo on the page; Open door screen has it.
- Already in before a tap: "Checked in at 21:14", time only. The result card after a tap still names who (from the check-in answer).
- Event name, date and type sit above the button (guards an organiser opening their own ticket).
- "Not tonight" comes from the server's night list (the night not yet ended), never the phone's date, so 00:30 still works. A ticket with a night that is not tonight: say so before the tap, no Check in button. A ticket with no night: the tap answers.
- Other organiser's staff see the public view, not "not for this event".
- Page is noindex, no-referrer; code is scrubbed from reports (hex rule already covers it).
- Page ships first, QR drawers change after it is live. Undo = revert the drawers, keep the page.
- Old emails are not re-sent.
- Check again (cannot-check card) only re-reads access and returns to the ticket; it never checks in.
- Look (owner clicks 2026-12-27): slim logo bar, no footer, logo not a link; words NOT OPEN YET, NO DOOR OPEN, COULD NOT LOAD, Ticket, Which door are you on?
- "Not open yet" (page and door screen) = night date after today (London) AND start more than 6 h away, so a just-after-midnight start still works.
- P793 (owner clicks 2026-12-27): door screen shows NOT OPEN YET + when check-in opens; screens only, no database change. Blocks camera, typed code, list.
- A link that is not 64 hex shows the public view (no new screen).
- No Check in button while the door night's date is after today (London): "Check in opens on <date>".
- LET IN card has "Undo check-in" for organiser/admin only (ticket_undo_check_in_v1; helpers have no ticket id). Undone = back to the ticket. Failed = standard error, open door screen. Gone after reload.
- Result cards have no Scan next button: the next person is scanned with the camera.
- Other door answers (other event, unknown code, wrong day, add-on, unclassified, too many tries) use the existing door card words, not drawn.
- No new database work, no money change. Nothing typed on this page, so no input to lose.
- Critique 3 (owner click 2026-12-27, Pro): the /t page PR also adds /t to the sign-in return rule (src/lib/doorLink.ts isDoorReturnTo or its sibling) and to the secret-path rule (src/lib/joinAsk.ts token RULES), each with a test; signup_sources must never hold a ticket code.
- PR order: (1) /t page with route, catch-all, return rule, secret-path rule, tests; walk signed out, new account, helper, stranger; (2) site QR drawers incl. home/poster/PosterStubs.tsx (wrap once in TicketQrCode.tsx, 64-hex only), then emails after real iPhone + Android scans of old and new QR; (3) P793 as its own PR.
## Done when
1. A real iPhone and Android camera open the page from the site ticket (poster size) and from the order email.
2. Opening, reloading or Back never changes a ticket.
3. Organiser signed in: two taps from camera (open link, Check in) to LET IN.
4. Signed out: sign in once and land on the same ticket, even with an unfinished profile.
5. A buyer or stranger sees no name, event, date or status.
6. The in-app scanner admits from a new link QR and from an old bare-code QR.
7. Raffle QRs decode to the same link as before.
8. Wrong night is still refused from the page button.
9. Nothing typed is lost on any error (no typed input on the new page; the sign-in box keeps the email).
10. A full door run as a non-admin organiser, including after midnight, shows event name and night and admits.
12. A ticket for a later night has no Check in button; a wrong tap by an organiser can be undone.
13. The live door screen, opened days before the event, lets nobody in and says when check-in opens; on the night it works as today.
11. The live page matches the 20 drawn cases at 390x844, nothing spills at 320, and every button its words name is on screen.
Drawing (slim-bar look, checked against this file 2026-12-27): https://claude.ai/artifact/RR2APePmkKWGJGD8sbqeJL
