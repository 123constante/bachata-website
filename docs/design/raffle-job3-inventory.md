# Raffle job 3: inventory for the three looks (2026-12-24)

Page: `raffle-looks.html` (three looks x six screen sets). Checks: `raffle-looks.checks.json`. Shots: `raffle-looks.shots/`.
Live source = Website `origin/main` at c1e23b69f, read with `git show`. Plan = `plans/FEATURE-raffle-job3-one-rule.md`. Old drawing = branch `draw/raffle-job3` at 2c6530450 (used only for which screens, states and words exist).

Legend: LIVE = wording found in live code. DRAWN = new wording from the old drawing or the plan (not live yet). NEW = wording first written on this page. EXAMPLE = made-up data.

## Colours (only thing kept from today)
- Organiser (white): `src/modules/organiser/p3/theme/p3.css` light tokens: bg #f7f3ef, card #ffffff, card2 #f1ebe5, line #e4dbd2, strong line #8a7d71, ink #1d0a03, muted #5f5248, button #f0703a with ink text, link #a8461a, danger #b3261e, cancel #fbe4e1, ok #17663f, warn #fde8dc / #8a3510, scrim rgba(20,8,0,.45), radii 20 / 15 / 999 / 28. Fonts Outfit (p3) and Inter (raffle sheet). Button sizes from `r4/R4RaffleV2.tsx` (52 high, radius 15, 17px 600).
- Dancer (cream): `src/modules/dancer-app/theme/gigPoster.css`: bg #f2eadb with dot paper, ink #151311, muted #6b6257, red #e23a24, stub #fffaf0, tint #e7dcc7, dim #a79e90; 3px ink header rule; 2px ink borders; red button white text 800; red stamp rotated -3deg. Fonts Bricolage Grotesque, Fraunces, JetBrains Mono.

## Screens 1 to 3: organiser Raffle page (switch + list of coming events)
| Thing | Wording on the page | Status and source |
|---|---|---|
| Back link | "← Made-up Bachata Fridays" | LIVE pattern "← {event name}", R4RaffleV2.tsx. Name EXAMPLE |
| Title | "Raffle" | LIVE, R4RaffleV2.tsx / RaffleParts.tsx SeriesSwitchCard |
| Switch | "Raffle: On" / "Raffle: Off" (role=switch) | LIVE, RaffleParts.tsx. Look 2 draws it as two buttons On / Off; look 3 as a button "Turn off" / "Turn on" (NEW labels) |
| Hint | "Default for every event. Events you set by hand stay as they are." | LIVE says "night / Nights"; changed to "event" per TASTE |
| Who can win | "Who can win", buttons "New people only" / "Anyone" | LIVE, RaffleParts.tsx (shown only while on) |
| Notes | "People who have been to your events before can't win." / "Anyone can win, including regulars." | LIVE |
| Ask box | "Turn off?" / "People are waiting to win. If you turn it off, they miss out." / "Turn off" / "Keep it on" | DRAWN (old drawing) |
| Hand-set events | "Set by hand, so they stay on: Fri 15 Jan, Fri 29 Jan." | DRAWN. Dates EXAMPLE. Server does not send this list yet |
| Nothing to lose | no question, turns off at once | plan rule; no wording |
| Winner holds a place | "A winner has a place on a coming event, so you cannot switch it off." + message buttons | LIVE seriesRefusedLine('holds_locked_win') says "coming night ... Message us."; "night" changed to "event", "Message us." became the buttons |
| We locked it | "Bachata Calendar has locked this raffle. Message us to change it." | DRAWN; near LIVE refusedLine in raffleModel.ts |
| Not the owner | "Only an owner can switch this. Ask an owner." | LIVE, RaffleParts.tsx |
| Message buttons | "Message us on WhatsApp" / "Message us by email" | LIVE words (R4Raffle.tsx ComingSoon). Not verified that the lock uses the same two choices |
| Did not save | "Could not change the raffle. Try again." | LIVE seriesRefusedLine default |
| List heading | "Coming events" (look 3: "Next event", "After that"; look 2: month names, "Off") | NEW |
| Row, winners | "Winners: Ana, Ben, Cleo" / "Winner: Dee" | DRAWN. Names EXAMPLE, first word only |
| Row, none yet | "Winner: not picked yet" (looks 1 and 3 hero show label "Winner" + "Not picked yet") | LIVE phrase in raffleModel.ts story() |
| Row, off | "Raffle off" | LIVE chip word |
| Row, cancelled | "Cancelled" | DRAWN |
| Row tag | "set by hand" | NEW (only after turning off with hand-set events) |
| Row date | "Fri 1 Jan" | LIVE format shortDay(), r4EventsModel.ts |
| More | "Show more" (8 first, then all) | DRAWN |
| Past link | "Past events" | LIVE sheet title (PastSheets.tsx). Its place on this page is NEW |
| No coming event | "There is no event coming up, so there is no raffle to show." | LIVE says "no night"; changed to "event" |
| Could not load | "We couldn't load the raffle. Nothing was changed." + "Try again" | LIVE, R4Raffle.tsx |
| No entrant count | none drawn | plan rule |

## Screen 4: dancer, WhatsApp could not reach the number
| Thing | Wording | Status and source |
|---|---|---|
| Event page box | "Free to enter", "Win a free night", "Tap to enter. It's free.", "Recent winners", "See all winners" | LIVE, RaffleBlock.tsx |
| Box button | "Enter the raffle" | LIVE label from the entry sheet; today the box opens with a slot-machine lever "Pull" |
| Not reached note | "We could not send a WhatsApp to that number, so it is not in the draw." + button "Try another number" | DRAWN sentence ended "Try another number."; here those words are the button |
| Stamps (look 3) | "Not in the draw", "Not on WhatsApp", "Closed", "Not sure", "Not saved" | NEW |
| No raffle | no box at all (off, never had one, cancelled, over, could not check) | plan rule + LIVE BentoPage hides it |
| Festival | "Free to enter", "Win a free prize", "Enter the raffle" | LIVE "WIN A FREE PRIZE" (FestivalRaffleSection.tsx). Button label and the rest of that section not verified; "Lucky Reels" and "People contacted" not drawn |
| Entry screen | "Free raffle", "Enter the raffle", "You picked Fri 8 Jan. Your entry covers every other event too.", "Your mobile number", placeholder "07123 456789", "Winners get a WhatsApp from Ricky at Bachata Calendar. Keep an eye out!", "Free · one phone number covers every event", "By entering you agree we store your number for the raffle. Privacy policy", "Cancel" | LIVE, RaffleEntryDialog.tsx ("night" changed to "event" twice) |
| Not on WhatsApp | "We cannot reach this number on WhatsApp. Check it, or use another number." button "Enter" | LIVE |
| Closed | "This raffle has closed." | LIVE |
| Sending | "Sending your WhatsApp confirmation…" / "Usually takes a few seconds." | LIVE |
| Done | "You're in!", "Your number is in the draw for every event. We'll WhatsApp you if you win.", "Leader, Follower or Both?", "Saved: X", "Done" | LIVE ("night" changed to "event") |
| Raffles page | "Win a free night"; "Entries", "Events open", "Winners ever"; "Pick a night", "Add your phone", "Win a free entry"; "Rules", "Contact"; "Free. Enter once and you're in every night until you win. We only use your number to message winners."; bar "Free / One phone number" + "Enter the raffle" | LIVE, RaffleRedesignA.tsx (kept word for word). Numbers 212 / 9 / 37, event names and dates EXAMPLE |

## Screen 5: dancer, "I can't come"
| Thing | Wording | Status and source |
|---|---|---|
| Question | "Can't make Fri 8 Jan?" / "Your ticket for Made-up Bachata Fridays stops working. You pick another event, still free." | LIVE, RaffleCantCome.tsx ("night" changed to "event"). How the event is named in the title not verified |
| Buttons | "I can't come" / "Keep my event" | LIVE "Keep my night" (today an underlined link; here a second button) |
| Could not check | "We could not check if that saved. Try again." | DRAWN (plan) |
| Did not save | "That did not save. Your ticket still works. Try again." | LIVE |
| Saved | "Pick your new event", "You gave back Fri 8 Jan. Your free night is safe.", "Choose another event", "Choose by Fri 5 Feb" | LIVE, raffleNightCards.tsx ("night" changed to "event" in title and button). Date EXAMPLE |
| Nothing to change | "That night has passed" / "There is nothing to change." / "Go to my dashboard" | LIVE (also live, not drawn: "You are already checked in", "You already gave a night back") |

## Screen 6: organiser, past event "Did the winner come?"
| Thing | Wording | Status and source |
|---|---|---|
| Title / close | "Fri 18 Dec" / "Close" | LIVE, PastSheets.tsx |
| Tiles | "Sold" 58, "Came in" 41, "Raffle winner" Ana | LIVE labels; numbers and names EXAMPLE |
| Question | "Did Ana come?" / "Did the winner come?" + "Yes" / "No" | LIVE |
| After a tap | "Saved. You can change it." | LIVE |
| Did not save | "That did not save. Try again." | LIVE |
| Scanned | "Ana came. Scanned at the door." | LIVE |
| Party still on | "You can answer when the party has finished." (Yes / No greyed out) | DRAWN. Server does not send "still running" yet |
| Winner did not come | "Ana won." / "Winner: name not shown." | DRAWN |
| No name | "Name not shown" | LIVE, r4RaffleModel.ts |
| Foot | "This event is over, so its details can't be changed." | LIVE |
| Could not load | "We could not load this." + "Try again" | LIVE |

## Wording changed from live, for the owner to accept or refuse
- "night" became "event" on organiser screens and in dancer body text (TASTE: say Event). Kept as live: "Win a free night", "Pick a night", "That night has passed", "Your free night is safe", and the /raffles footer line.

## Not verified
- The public event page around the raffle box: drawn as dashed placeholders, its real parts were not read.
- Live dancer entry sheet, "I can't come" screen and event-page raffle box are dark today, not cream. The looks move them to the cream poster colours as the owner asked.
- Where the list sits in the app and where "Past events" opens from on that page.
- What tapping a row opens (assumed: that event's own live raffle screen, not redrawn).
- Message buttons on a locked raffle; festival section button label.
- Site header and footer are not drawn (choices page only).
- Width 320 was not run by the prove script (it runs 390 only); layouts wrap, not tested.
- Admin-side screens and the door list (plan journeys 7 and 8) were not read and are not drawn.

## Not drawn
- The per-event raffle screen (open / close one event's raffle) and its sheet: live, not part of the six sets.
- Loading states (standard design), signed-out redirect, view-only past sheet line "View only: ask the owner."
- Festival "Lucky Reels" and "People contacted"; the slot-machine animation; the home "You won" card.

---

# Timeline page (look 2 only): raffle-timeline.html (2026-12-24)
Everything above still holds for screens 1 to 6. Below: what the Timeline page adds from GAPS.md "Draw in look 2". Sources are Website origin/main unless marked admin.

| Gap | Screen / situation | Words | Status and source |
|---|---|---|---|
| G1 | 1 Next event block (all 1-3 states) | "Raffle steps": Open / Closed / Winner; "Winner(s)" + names | LIVE, R4RaffleV2.tsx. Label "Next event" is NEW. Live tile shows one name; drawn with all winners |
| G1 | 1 Next event: open | "Raffle open" / "Dancers enter once and are in for every event. We pick one winner for this event." / "Winner: not picked yet" / "You can close it until we pick a winner." / "Close the raffle" | LIVE (night -> event) |
| G1 | 1 Next event: off | "Raffle off" / "Dancers see no raffle on this event. Open one and it shows on the event's page straight away." / "Open a raffle" | LIVE (night -> event) |
| G1 | 1 Next event: locked | "Raffle locked" / "We have picked a winner, so the raffle cannot be closed or changed. This keeps it fair for everyone." / "Message us to cancel" | LIVE |
| G1 | 1 Can look, not change | "You can look but not change it: ask an owner." (button greyed) | LIVE |
| G1 | 1 No coming event | "There is no event coming up, so there is no raffle to show." | LIVE (night -> event) |
| G1 | 1 row tap | toast: opens that date in the organiser's events | The old "event raffle screen" claim is removed |
| G18 | 2 Saving | "Saving..." with both buttons waiting | NEW word. Live shows no text, only a disabled switch |
| G11 | 3 Winner rule set by us | "Who can win (set by Bachata Calendar)", choices greyed | LIVE, SeriesSwitchCard |
| G11 | 3 Winner rule did not save | "Could not change who can win. Try again." | LIVE |
| G16 | 5 Already checked in | "You are already checked in" / "There is nothing to change." / "Go to my dashboard" | LIVE, RaffleCantCome.tsx |
| G16 | 5 Already gave one back | "You already gave a night back" | LIVE |
| G17 | 5 Their event is cancelled | "Hi Ana" / "Fri 8 Jan is cancelled" / "Your free night is safe. Pick another one." / "Choose another event" / "Choose by Fri 5 Feb" | LIVE, raffleNightCards.tsx (button: night -> event) |
| G12 | 6 View only | "View only: ask the owner." (Yes / No greyed) | LIVE, PastSheets.tsx |
| G13 | 6 No raffle winner | "This event is over, so it can't be changed." | LIVE |
| G13 | 6 Cancelled event | "This event was cancelled." | LIVE |
| G14 | 6 The list / Empty list | "Past events", "Close", dates by month; "No past events yet." | LIVE words. Live is a row of date tiles in a sheet; drawn as a timeline page, newest first. Winner text in rows is DRAWN (live tiles show only the date) |
| G15 | 6 every past date | "Close"; tiles "Sold", "Came in", "Raffle winner" are tappable | LIVE. Live is a bottom sheet; drawn as a full page with Close |
| G2 | 7 Already entered | "You're in!" / "The more draws you're in, the more chances you get." / "Recent winners" / "This could be you next." / "See who won" | LIVE, RaffleBlock.tsx |
| G2 | 7 No raffle open anywhere | "No raffle events open right now. Enter and you will be in when one opens." | LIVE (nights -> events) |
| G2 | 7 Raffle at other events | "Win a free night elsewhere" | LIVE. Clashes with 4 "Event page: no raffle" (shows nothing): owner choice |
| G2 | 7 Winners picked | "Won this event" + name chips | CHANGED. Live: "{name} won this night" |
| G3 | 8 Already entered / Already won | "You're in!" / "We'll message you on WhatsApp if you win. Good luck!" / "Got it"; "You've won!" / "Check WhatsApp for your prize link." | LIVE, RaffleEntryDialog.tsx |
| G3 | 8 Raffle closed, wifi, tries, not UK, no number, no internet, did not send | "This raffle has closed." / "Too many entries on this wifi. Use mobile data, or try again in an hour." / "Too many tries with this number. Try again in 15 minutes." / "That does not look like a UK phone number. Try it like 07123 456789." / "Add your mobile number to enter." / "No internet. Check your connection and try again." / "Could not submit entry. Please try again." | LIVE words. Live shows four of them as a pop-up toast; drawn under the number box. Typed number stays |
| G3 | 8 Entering / Slow WhatsApp | "Entering..."; "You're in!" / "We've sent you a WhatsApp confirmation — it may take a minute to arrive." | LIVE |
| G4 | 9 Raffles page | "Pick a night", "Enter", "1 of 3", "Previous night" / "Next night", "Winners", "Won a free night", "Rules", "Contact" | LIVE, RaffleRedesignA / RaffleNightCarousel / RaffleWinnersWall |
| G4 | 9 Entered | card button "You're in"; bar "You're in for every night" | LIVE |
| G4 | 9 Nobody has won yet | "No winners yet. Enter and you could be first." | LIVE |
| G5 | 10 Festival box | "Free Prize Draw", "Win a free prize", "Lucky Reels", "Win — a free pass", "People contacted" / "All time", "Closes", "Entry" / "Free" / "no purchase", "Enter Raffle" / "Pull to enter", "Free to enter · one entry per person · just your phone" | LIVE, FestivalRaffleSection.tsx. "6pm", "in 3 days" are EXAMPLES (clock format not read) |
| G5 | 10 Entered / Closed / Winner | "You're in"; "Entries closed"; "We have a winner" / "Ana won" / "Winner drawn Sun 7 Mar — thanks for playing." | LIVE. Closed cell "Closed / Sat 6 Mar" is an EXAMPLE |
| G10 | 11 Admin switch | "Raffle", "{date}: raffle is on/off", "Use main switch", "Lock" / "Organiser cannot change it." | LIVE, admin components/raffles/RaffleSeriesSwitch.tsx |
| G10 | 11 It asks first | "Turn off?" / "People are waiting to win. If you turn it off, they miss out." / "Keep it on" / "Turn off" | NEW for admin (FEATURE decision 2); same words as the organiser |

## Timeline page: not verified
- Admin file read only to line 240; the admin tool is dark today, drawn white.
- Lucky Reels drawn as three still boxes, no lever, no spin.
- Festival close clock and countdown wording; counters on the raffles page.
- Carousel shows one card with arrows (live scrolls sideways).
- 390 wide only (prove), 320 not run.

## Timeline page: not drawn (GAPS "Out of scope")
- Per-event raffle sheet (the confirm behind "Close the raffle" / "Open a raffle"), loading and error standard, signed-out redirect, home "You won" card, door list.
