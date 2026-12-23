# Brief: one front door for organisers, site job 1 of 2 (the door and the set-up)
Brief-version: 2
Branch: claude/organiser-doors-build
Lane: careful, Fable. Repo 123constante/bachata-website. One PR; site job 2 pushes to the same branch later.
Size: 15 files, 1400 lines
Design: https://claude.ai/artifact/CSwX1zt1D7oHvgsgvAqmVy (owner said "Build this" 2026-12-22; the mockup is FROZEN). Source and spec: branch claude/organiser-doors, folder prototype/organiser-doors/.

Read this brief and its contract page with git, never with `gh api`:

    git fetch origin brief/organiser-doors-build
    git show FETCH_HEAD:docs/briefs/organiser-doors-build.md
    git show FETCH_HEAD:docs/briefs/organiser-doors-build-contract.md

## Inventory first
Read prototype/organiser-doors/INVENTORY.md and CHECKLIST.md. Put a coverage count in the PR body: how many of the 10 done sentences in CHECKLIST.md this job covers (this job owns 2, 3, 4, 5, 9 and 10; sentences 1, 6, 7 and 8 are job 2), and which of S1-S19 and of the failure list you tested.

## Goal
A person taps "Add your events", proves their email, and answers six short screens (name and town, photo, first event, venue, flyer, how dancers pay). Nothing reaches the server until the last tap; ONE call then makes the page, the venue and the first event, live. Everything sits behind one switch that is off. Job 2 (do NOT build): "Is this you?", take-over requests, the sent link, the public claim card, the owner's yes or no list, and moving the buttons around the site.

## What main lacks
- extends: a set-up door at /add-events, behind a switch, with the old sign-up addresses sent to it. -- src/components/AnimatedRoutes.tsx
- extends: an add-venue sheet that can hold a new venue until the final save instead of creating it. -- src/modules/organiser/shared/VenueAddSheet.tsx
- extends: nine organiser steps in the sign-up funnel. -- src/lib/trackAuthStep.ts

## Get the approved mockup
    git fetch origin claude/organiser-doors
    git checkout origin/claude/organiser-doors -- prototype/organiser-doors
The approved screen file ships: copy screens.tsx and look.css into the new folder below and keep the markup, class names, sizes, colours and words. Build from prototype/organiser-doors/spec/*.json and *.png (cases 01-07 and 15-34), not from this text. The prototype folder stays in the PR unchanged; it never reaches the live site.
Mockup wiring that must NOT ship: main.tsx, fake.ts, MapStub.tsx, the `bad` and `go` props, the two fixed town names, the `#bar` rules, the `body` rule and the `.p3-ob { top: 44px; height: ... }` rule of look.css. The shipped screens.tsx holds only this job's screens: door, wa, email, code, name, photo, event, venue, flyer, pay, live, later. Leave the other cases in the prototype file for job 2.

## Files
- src/modules/organiser/doors/DoorPage.tsx (new: the route page; steps, resume, sign-in routing, the final save)
- src/modules/organiser/doors/screens.tsx (new: from the prototype)
- src/modules/organiser/doors/look.css (new: from the prototype, scoped; see 2)
- src/modules/organiser/doors/doorModel.ts (new: pure logic; answers, checks, payload, refusal table, storage)
- src/modules/organiser/doors/doorApi.ts (new: the calls and the uploads)
- src/modules/organiser/shared/VenueAddSheet.tsx
- src/components/AnimatedRoutes.tsx
- src/components/catchallClientPaths.ts
- app/lib/eventRootForward.ts
- src/lib/accountRouting.ts
- src/lib/featureFlags.ts
- scripts/flag-expiry.json
- src/lib/trackAuthStep.ts
- tests/fixtures/auth-funnel-contract.sql
- src/components/profile/oldPhotoSheetModel.ts (ONE line: add the door address to the list of pages where the old-photo sheet never opens; nothing else in that file or folder)
Tests next to these are allowed. Another file is allowed only if the work cannot be done without it; say why in the PR body.

## What to build
1. Contract. CHECKLIST.md is the plan (journeys J1, J2, J3, J6, J8, J11, J12, J14; S2-S4, S7-S10, S12-S14, S16, S19; the failure list). The contract page above is the server's exact shape. Follow both; where they differ, the contract page wins.
2. Look. Every rule of the shipped look.css must sit under ONE root class that only the door carries (for a part drawn outside the door's root, put the class on that part's wrapper). The prototype's rules restyle `.p3-ob`, `.p3-theme`, the public claim card and the admin list for the whole site: unscoped, they would change the old organiser screens. Prove it with a test: every selector in the shipped file starts with the root class.
3. Switch. Add `organiserDoor` (env `VITE_ENABLE_ORGANISER_DOOR`, on only when it is exactly 'true', like its neighbours) to featureFlags.ts and to flag-expiry.json `expires` with "2027-01-08". Off: /add-events sends people to /start-organiser and nothing else changes. On: /add-events is the door, and /start-organiser and /account/new send people to /add-events. Put the address in accountRouting.ts as a constant next to the old one, and register it wherever /start-organiser is registered (the client path list, the reserved root names without the slash, the old-photo list). The door is NOT behind the dancer-profile gate and must not be added to the gated list.
4. Who sees what at the door. Signed out: "Add your events" opens the email step. Signed in with no organiser page: straight to the name step (J2). Signed in with a page: the organiser home, P3_PATHS.home, never a second set-up (J3). Read it with fetchOrganiserHome and organiserHomeQueryKey (modules/organiser/shared/selfServeApi), as the dancer screens already do: `organiser_home_v1` answers any signed-in person, with an empty `organisers` list when they have no page. While that read is loading show the shell with nothing tappable; if it fails, carry on as "no page" (the server still refuses a second page). "Already have a page? Sign in" opens the email step; after the code the same two rules apply. "Message us on WhatsApp" opens the existing get-listed link (lib/contactLinks) in a new tab and shows the drawn hand-off screen.
5. Email and code. Reuse EmailCodeProof with `createUser`, `autoSend`, the plain look object and `returnTo` set to the door address, and ConsentLine as drawn. Send the code ONCE per email: remember that it was sent (onAutoSent) with the stored answers, so a reload on the code step shows the code box and "send again" without sending a second code (a second code makes the first one useless, and people leave the page to read their email). Record the terms consent exactly as the old sign-up page does (acceptTerms in lib/termsConsent, once, when the email is proven). A person who taps the link in the email instead of typing the code must land back on the door at the name step with their typed answers: trace /auth/callback for a new account with that returnTo and prove it with a test.
6. Answers stay on the phone (S4, S8, J6, J14). Keep the answers, the step, the uploaded links and the set-up key in localStorage under one versioned key, saved with the signed-in user's id once known. Back goes one step and keeps typed text. Reload, a closed tab or leaving to read the email returns to the same step with everything typed. Another account on the same phone starts clean. Clear it all after success. No storage available: the set-up still works for one sitting.
7. The six steps. Name and town: town hits from `search_cities_any_v1`, UK rows only, drawn as the pick buttons; send the town's id. Photo and flyer: the phone's own picker, uploaded at once with uploadToR2 through the same bucket and re-encode the organiser page photo editor and the event flyer editor use today (find those calls; do not invent a bucket); both are required; the link is kept so a retry or a resume never uploads again. The upload function already lets any signed-in account upload into its own folder (no organiser page needed, 10 MB cap), so no server change is needed; send the server only the link the upload answered. Event: name, date, start and end. The closed Date, Starts and Ends boxes must look as drawn ("Tue 12 Jan", "19:30"); behind them use the phone's own date and time pickers (reuse an existing organiser date or time field if one already does this), today or later only, sent as YYYY-MM-DD and HH:MM. Venue: the list comes from `organiser_setup_venue_check_v1` with the chosen town and the typed text (chosen town first, S13); for the small line under each name show the neighbourhood from useVenueOptions when that venue has one, else the postcode, then the town; one line, cut with an ellipsis. Pay: the five chips map one to one to `door`, `ticket_link`, `bank_transfer`, `cash`, `free`; Free clears the others; the ticket link must start with https://; the price is optional and sent with currency GBP.
8. Add a venue (S19). Give VenueAddSheet an optional hold mode. In hold mode it never calls createVenue: it runs the nearby check through `organiser_setup_venue_check_v1` with the place's latitude and longitude, shows its existing "Is it ...?" step when the answer has a nearby venue, and hands the place back through onPickNew as name, lat, lng, address, postcode and town name. Without the new prop the sheet behaves exactly as today for every other caller; prove both with tests.
9. The final save. "Make my page live" sends ONE `organiser_setup_v1` call. A second tap while it runs does nothing. The key is made once and sent again on every retry; `replayed: true` is success. On success fire the funnel step, clear the stored answers, refresh the organiser home query, and show "You're live". Every refusal maps through ONE table in doorModel.ts to a step and a line of words (the refusal list below); the person lands on that step with every answer kept. `venue_nearby` shows the "Is it ...?" choice and one tap finishes the save (with `venue.id`, or `confirm_new: true`). `already_owns_page` opens the organiser home. `not_authenticated` and `email_not_proven` return to the email step with answers kept. A raised error, a lost reply or an unknown reason shows the drawn "Something went wrong. Nothing was saved. Your answers are kept, tap again." and reports the reason code (never personal data) to Sentry.
10. After live (J11). Share: the phone's share sheet with the public page link, copy the link where there is none. See my page: /organisers/<slug> from the answer. Go to my home: the drawn "later" screen, titled with the page name. Its rows: "Add a few words and Instagram" opens P3_PATHS.youPage; "Add a helper" opens P3_PATHS.youTeamAdd; "Make your dancer profile" opens finishProfileHref(P3_PATHS.home); "Sell tickets here" opens getPaidStartPath(organiser id) and is shown only while flags.organiserTicketing is on.
11. Funnel. Add the nine `org_*` steps to AUTH_FUNNEL_STEPS and re-pin the fixture so the contract test passes. Fire each once per set-up when its step is completed: org_email when the code is sent, org_code when it is proven, org_name to org_pay when Next is accepted, org_live on success (not again on a replay).
12. Not in this job, and not needed: no database change, no new server function, no entry in the onboarding write-doors list (the new function names are not write-shaped for that check: run it, add nothing unless it asks).

## Refusals: which step, which words
The same checks run on the phone when Next is tapped, with the same words. Words marked NEW are not in the mockup: use exactly these and list them in the PR body under "Words not in the mockup" so the owner can change them.
- `name_taken`: pay step, the drawn line with "Change the name". That link opens the name step, which shows the drawn "Another organiser page already has that name. Try another." until the name is edited.
- `name_invalid`, `name_or_city_missing`: name step. NEW "Add a name." or NEW "Choose your town from the list."
- `city_not_found`, `city_not_uk`: name step, the drawn "No town called ..." line.
- `photo_required`: photo step, "Add a logo to continue."
- `event_invalid` with `name_required`: event step, "Add a name." With `date_invalid`, and `date_past`: "Pick a date that is today or later." With `times_required` or `times_invalid`: "Add a start and end time."
- `flyer_required`: flyer step, NEW "Add your flyer to continue."
- `pay_invalid`: pay step, "Pick at least one." `ticket_url_invalid`: "A ticket link must start with https://". `price_invalid`: NEW "Type the price as a number, like 8 or 8.50."
- `venue_invalid`, `venue_not_found`: venue step, "Choose a venue to carry on." `venue_not_uk`: venue step, NEW "That place is outside the UK. Message us on WhatsApp."
- `venue_nearby`: NEW "Is it one of these?" above the venues it names, and the button NEW "No, add mine".
- `limit_reached`: pay step, NEW "That is the limit for today. Try again tomorrow, or message us on WhatsApp."
- `flag_off`, `signup_not_open`: pay step, NEW "New pages are closed right now. Message us on WhatsApp."
- `signin_doorway_read_only` (answered or raised, from an upload or from the save): NEW "You signed in with a second email. Sign in with your main email, then try again."
- `already_owns_page`: open the organiser home. `not_authenticated`, `email_not_proven`: back to the email step.
- Anything else: the drawn "Something went wrong. Nothing was saved. Your answers are kept, tap again."

## Tests required
- A table test: every refusal reason and detail on the contract page gives a step and a line; an unknown reason gives the standard line.
- Double tap on the final save sends one call. A retry after a lost reply sends the same key and `replayed: true` ends on "You're live" with one page.
- Name taken at the final save: the line and "Change the name" show on the pay step; the name step opens with every other answer kept; saving again works.
- Upload fine but the save fails: nothing is half-made, the links are kept, the retry uploads nothing.
- Resume: reload on each step returns to it with the typed text; another account starts clean; success clears the storage.
- The event date passes while the set-up waits: the event step shows "Pick a date that is today or later." and nothing else is lost.
- Signed-in dancer skips the email step; a person with a page goes to the organiser home.
- Town list shows UK rows only; an unknown town shows the drawn WhatsApp line.
- Switch off and switch on: the three addresses go where item 3 says.
- Hold mode makes no create call; the default mode is unchanged.
- The funnel step list equals the fixture.
- Typed input is never lost on any error (done sentence 9): assert it in each failure test above.
- 390x844 and 320 wide: nothing spills sideways on any of the 12 screens.

## Prototype checklist
- [ ] Door: title, the line under it, "Add your events", "Message us on WhatsApp", "Already have a page? Sign in"
- [ ] Email and code as drawn, with the consent line; wrong code keeps the email
- [ ] Name: "Name your page", name box, town box with pick buttons, the two drawn error lines
- [ ] Photo: circle "+ Add", "Choose a picture" then "Change picture", the three drawn error lines
- [ ] First event: name, date, starts, ends, the three drawn error lines
- [ ] Venue: search box, pick buttons, "+ Add a venue" sheet, "Choose a venue to carry on.", "No venue called ..."
- [ ] Flyer: box "+ Add your flyer", "Choose a flyer" then "Change flyer", the drawn upload error
- [ ] Pay: five chips, ticket link box only with "Ticket link", no price box with "Free", "Make my page live", the drawn error lines and "Change the name"
- [ ] Live: tick, "You're live", the line with both names, Share, See my page, Go to my home
- [ ] Later: page name, "Your page is live. These can wait.", the four rows
- [ ] Progress bar at 17, 33, 50, 67, 83 and 100 percent on the six steps; Back on every step
End the PR body with a tap table (button | destination | prototype/OLD). Any OLD row = not done.

## Do NOT touch
EventCalendar.tsx, calendar/**, useCalendarEvents.tsx, ui/dialog.tsx, supabase/**, workflows, scripts/** (except the one json above), .env*, profile/AvatarUpload.tsx and the rest of the profile photo files (another job is building there), the old sign-up page and its folder (it stays as it is for switch off), PublicClaimCard, NeedsYou, the header, footer, /for-organisers and every "Join" or "Get listed" button (job 2). Do not restyle ObShell, EmailCodeProof or VenueAddSheet for anyone else: change them only through an option that is off by default.

## Done when
One push to claude/organiser-doors-build and one PR. The PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:), the coverage count, the "Words not in the mockup" list and the tap table. Say plainly in NOT verified that the live upload and the live set-up call were not run by you (the walk on the test phone does that). Tests green; every CI job step that applies has been run and the per-job table is in the PR body; the last commit subject ends with the [worker-done ...] marker.
