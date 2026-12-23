"One source of truth for organiser entrances, professional and as intuitive as possible" (owner 2026-12-22)
## Decided (owner clicks 2026-12-22)
One button "Add your events" + small "message us on WhatsApp". Before a page shows: name, town, photo, first event. Words, links, helpers, dancer profile AFTER. Or owner (only) makes the page and sends one link: email code, set up payments. Take-over needs owner yes. Any UK town. /start-organiser redirects. All screens one style, white; "Is this you?" card white.
## Build shape (owner pick: PRO)
NO hidden page. Phone keeps answers; ONE final call (extend organiser_onboard_v1, all-or-nothing, safe to retry) saves page, photo, venue, event. Same migration relaxes the dancer rule. Entrances move LAST, after a new-email phone walk of J1 and J6.
Reuse: search_cities_any_v1, EmailCodeProof, PublicClaimCard, VenueAddSheet, #3559.
## Journeys
J1 Visitor: footer / header / /for-organisers / /organisers "Join" / WhatsApp'd address -> button -> email code -> name+town -> photo -> event -> venue -> flyer -> pay -> live.
J2 Signed-in dancer: same, no email step.
J3 Existing organiser: button or "Sign in" -> organiser home, no second set-up.
J4 Name matches unclaimed page: "Is this you?" -> email matches = theirs; else few words -> waiting. "No" -> different name.
J5 Name matches managed page: ask to join -> page owner or admin answers.
J6 Stops half way: nothing on the server; same device resumes with typed text.
J7 Owner sends link -> email -> code -> set up payments -> home. Used/expired/broken link, or page already looked after -> message + WhatsApp.
J8 Old /start-organiser, /account/new, "Get listed" -> the door.
J9 Public unclaimed page "Is this yours?" (signed in or not) -> J4.
J10 Owner: gets take-over request -> yes/no on phone -> person emailed.
J11 After live: share, see page, home, prompts for words, helper, dancer profile, tickets.
J12 Needs help: WhatsApp line. J13 Team invite /invite/<token>: unchanged.
J14 Browser Back / closes tab / leaves app to read the code: returns to the same step.
## Data sources (site + admin repo at origin/main; prod read 2026-12-22)
| Source | Real filter / rule | Gap / change |
|---|---|---|
| search_cities_any_v1 | any town (320 cities, 1 active) | use it |
| claim / request_access / organiser_onboard / create_organiser_profile | all need full dancer profile | drop for set-up and claim |
| organiser_onboard_v1 | first event = draft; unmatched claim makes "Name 2"; name block across cities | publish in same call; block instead |
| claim_organiser_v1 | live, no owner, proven email = claim email (else contact email) -> instant owner | S1 |
| request_organiser_access_v1 | live; refuses: already open, declined < 30 days, 10 open, > 500 chars; asks "manager"; note optional | admin grants OWNER; own wording per refusal |
| admin_needs_you_v1 (drawn yes/no list) | name-match, join and sign-up items only. NOT take-over requests | list must also read open requests (today only PC admin shows them) |
| get_organiser_venue_options_v1 | ALL 79 venues, drafts too, any town; signed in | town first (S13) |
| organiser_create_venue_v1 | only an existing organiser | new venue saved by the final call |
| photo and flyer upload | need an existing organiser | allow signed-in new user |
| _series_go_live_check_p5 | venue, city, date from today, timed session WITH title, flyer, how to pay, name, country, organiser. Page profile gaps do not block (new rules ON) | S14; drawn steps cover the rest |
| payment_methods | ticket_link, door, bank_transfer, cash, free | chips map 1:1 |
| DancerProfileGate | every /account page -> /finish-profile | exempt set-up, get-paid, organiser home |
| organiser_onboarding_gate (ON) | may block publish | check first |
| trackAuthStep | no organiser step | add steps (goal numbers) |
| claim link (admin) | ownerless page, 7 days, newest wins, 10 bad tries/h | lands on payments |
| get-paid | owner only, ticketing on | reuse |
## Grid ("cancelled", "past" struck: set-up has no such content; past date is refused on the event step)
"std" = the one standard loading/error/slow state (owner 2026-12-17): tested, not drawn.
| Screen | empty | one | many | loading | error | no access | slow phone |
|---|---|---|---|---|---|---|---|
| Door, WhatsApp hand-off | n/a: fixed words | mocked | n/a: no list | n/a: static | n/a: no read | n/a: public | n/a: std |
| Email, code | mocked | mocked | n/a: no list | n/a: std | mocked (wrong code) | n/a: public | n/a: std |
| Name + town | mocked | mocked | n/a: tested, hits scroll | n/a: std | mocked (name taken, unknown town) | n/a: signed in | n/a: std |
| Is this you, who, mine | n/a: skipped if no match | mocked | n/a: one match shown (S15) | n/a: std | mocked (short note) | mocked (managed, already asked) | n/a: std |
| Waiting | n/a: needs a request | mocked | n/a: one | n/a: std | n/a: std | mocked | n/a: std |
| Public claim card | n/a: only if unclaimed | mocked | n/a: one page | n/a: std | n/a: std | mocked (signed in, other email) | n/a: std |
| Photo, flyer | mocked | mocked | n/a: one picture | n/a: std | mocked (upload fails, too big) | n/a: signed in | n/a: std |
| First event | mocked | mocked | n/a: one event | n/a: std | mocked | n/a: signed in | n/a: std |
| Venue + add venue | mocked (no match) | mocked | n/a: tested, 79 scroll | n/a: std | mocked (none picked) | n/a: signed in | n/a: std |
| How dancers pay | mocked (none picked) | mocked | n/a: five chips | n/a: std | mocked (bad link, name taken, save fails) | n/a: signed in | n/a: std |
| Live, later, get paid | n/a: needs a page | mocked | n/a: one page | n/a: std | n/a: std | n/a: owner | n/a: std |
| Sent link, old link | n/a: always a page | mocked | n/a: one | n/a: std | mocked (used, broken) | mocked (looked after by another) | n/a: std |
| Owner yes or no | mocked (none) | mocked | n/a: tested, list scrolls | n/a: std | n/a: std | n/a: admin only | n/a: std |
## Silent decisions (owner accepted all, 2026-12-22; requests answered on phone AND PC)
S1 Proven email = the one on an ownerless page: instant owner. Anything else waits for owner yes.
S2 First event publishes with the page, no owner check. S3 Town from GB list; missing -> WhatsApp.
S4 Unfinished set-up stays on the device; no reminder. S5 New rules for new pages only; 54 live pages unchanged.
S6 Button says "Add your events" everywhere; "Join", "Get listed" go. S7 Signed-out door uses organiser-worded email code.
S8 Back goes one step, keeps typed text. S9 One page per person here; 3 per 24h limit and code limits stay.
S10 Page photo and flyer both required. S11 Requests: admin page + daily email; person emailed yes/no. S12 ON/OFF SWITCH (sign-in change; expiry = release + 14 days). DB change by migration (STORED DATA).
S18 (owner click 2026-12-22) A town is switched on when its first event is published (check what else that changes: city picker, /city pages, SEO).
S19 (owner picked PRO) Venue and pictures wait for the final save: add-venue sheet holds, does not save; read-only nearby check; per-user upload folder with clean-up; retry key. Build after #3560; agree sheet change with venue window.
S13 Venue list: chosen town first, then search all. S14 Session title = event name, filled for them.
S15 Two pages with the same name: show the one in their town. S16 Price: one price, optional. S17 Few words: at least 3 characters, checked on the phone.
## Done sentences
1. Every organiser entrance opens the one door; none opens /start-organiser or WhatsApp first.
2. A new email finishes set-up on a 390x844 phone and sees page and event live.
3. No page exists unless photo and a published first event are saved with it.
4. A new organiser is never asked for dancer details before the page shows.
5. A Birmingham organiser can pick Birmingham and add a venue not on the list.
6. A stranger cannot take over a page without the owner's yes (except S1).
7. A take-over request shows on the owner's phone and can be answered there.
8. A sent link gets the organiser to payments in: email, code, one tap. An old link says so and offers WhatsApp.
9. Typed input is never lost on any error.
10. Existing organisers and their pages look and work as before.
## Failure list (test each)
Double tap on final save; name taken between typing and saving; code email not arriving; upload ok but save fails (nothing half-made); retry after lost reply makes one page, one venue, one event; event date passes while set-up waits; link opened twice / other phone / signed in as someone else; request sent twice; approval after page already claimed; same venue added by two people.
