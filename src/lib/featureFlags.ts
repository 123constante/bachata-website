// Feature flags for the listing-request gate (Phase 5 of listing-requests
// + smart-dashboard plan). Each flag controls one of the five public-page
// surfaces that aren't ready to ship yet — when false, the route renders
// <ComingSoonGate> + <ListingRequestForm> instead of the real page.
//
// Boolean strings come from Vite's import.meta.env at build time. Vercel
// production env vars override the .env.production fallback. Development
// (npm run dev) reads .env.development which sets all flags true so local
// work isn't blocked.

export const flags = {
  // Extra date on a repeating event (organiser adds one date by hand; slice S3a is logic only, no screen yet). OFF = no such button.
  organiserExtraDate: import.meta.env.VITE_ENABLE_ORGANISER_EXTRA_DATE === 'true',
  // Remove event on the organiser screen keeps past dates (series.remove: ends or archives, server decides). OFF = today's Remove (archive).
  organiserKeepPast: import.meta.env.VITE_ENABLE_ORGANISER_KEEP_PAST === 'true',
  // Create page picker (2+ organiser pages) matches its frozen mockup at 390x844. Look only. OFF = today's screen.
  organiserMatchCreatePicker: import.meta.env.VITE_ENABLE_ORGANISER_MATCH_CREATE_PICKER === 'true',
  // Start screens "no organiser page" and "Ask the team" match their frozen mockup at 390x844 (needs organiserMatchCreatePicker too). Look only. OFF = today's screens.
  organiserMatchStart: import.meta.env.VITE_ENABLE_ORGANISER_MATCH_START === 'true',
  // Loading, slow signal, no signal, error and not-yours look the same everywhere (states-kit mockup); part A mounts them on the event page gate. Look only. OFF = today's screens.
  // New event is one page with bottom sheets (frozen mockup, 390x844); part A is the page shell only. OFF = today's create.
  organiserMatchCreate: import.meta.env.VITE_ENABLE_ORGANISER_MATCH_CREATE === 'true',
  organiserMatchStates: import.meta.env.VITE_ENABLE_ORGANISER_MATCH_STATES === 'true',
  // My events (organiserMatchMyEvents): a plain list when every coming event is a dateless draft, and the new Delete sheet look. Look only. OFF = today's screen.
  organiserMatchDrafts: import.meta.env.VITE_ENABLE_ORGANISER_MATCH_DRAFTS === 'true',
  // Organiser My events (/account/p3/events, organiserLookEvents ON) matches its frozen mockup at 390x844. Look only. OFF = today's screen.
  organiserMatchMyEvents: import.meta.env.VITE_ENABLE_ORGANISER_MATCH_MY_EVENTS === 'true',
  // An archived (finished) event opens My events dimmed behind a bottom pop-up, as its frozen mockup (offcal). Look only. OFF = today's "This event has finished" card.
  organiserMatchFinishedPopup: import.meta.env.VITE_ENABLE_ORGANISER_MATCH_FINISHED_POPUP === 'true',
  // Organiser Home (organiserHomeV2 ON) matches its frozen mockup at 390x844. Look only. OFF = today's screen.
  // Test page /account/p3/fixture/home?case=<case>: the flag-on Home with each mockup case's data, for pixel diffs. OFF = no such route.
  organiserMatchFixtures: import.meta.env.VITE_ENABLE_ORGANISER_MATCH_FIXTURES === 'true',
  organiserMatchHome: import.meta.env.VITE_ENABLE_ORGANISER_MATCH_HOME === 'true',
  organiserReviewMatch: import.meta.env.VITE_ENABLE_ORGANISER_REVIEW_MATCH === 'true',
  organiserMatchSelling: import.meta.env.VITE_ENABLE_ORGANISER_MATCH_SELLING === 'true',
  // Onboarding step "Name your page" matches its frozen mockup at 390x844. Look only. OFF = today's screen.
  organiserMatchPageName: import.meta.env.VITE_ENABLE_ORGANISER_MATCH_PAGE_NAME === 'true',
  // New event page, part 1 (organiser editor v2 frame: top row, date row, bottom buttons) matches the owner's drawing at 390x844. Look only. OFF = today's screen.
  organiserMatchEventPage: import.meta.env.VITE_ENABLE_ORGANISER_MATCH_EVENT_PAGE === 'true',
  teacherDetail:       import.meta.env.VITE_ENABLE_TEACHER_DETAIL === 'true',
  organisersDirectory: import.meta.env.VITE_ENABLE_ORGANISERS_DIRECTORY === 'true',
  organiserDetail:     import.meta.env.VITE_ENABLE_ORGANISER_DETAIL === 'true',
  // Venue add (organiser one box + address format). The live check is VENUE_ADD_ENABLED() in formatVenueAddress.ts, which reads the same env var at call time so tests can stub it; this property is what release tooling looks for.
  venueAdd:            import.meta.env.VITE_ENABLE_VENUE_ADD === 'true',
  // Venue add button at the top of the Where sheets (needs venueAdd too). OFF = today's sheets. The live check is venueAddTopEnabled() in organiser/shared/AddVenueButton.tsx; this property is what release tooling looks for.
  venueAddTop:         import.meta.env.VITE_ENABLE_VENUE_ADD_TOP === 'true',
  // Venue name search runs in the browser (Photon blocks Supabase edge IPs). OFF = today's edge-function search. The live check is venueSearchBrowserEnabled() in organiser/shared/venueAdd.ts, read at call time so tests can stub it; this property is what release tooling looks for.
  venueSearchBrowser:  import.meta.env.VITE_ENABLE_VENUE_SEARCH_BROWSER === 'true',
  // Top nav v2 (mockup v6): phone bar = logo, search, sign in/account, menu; computer bar = Tonight, Festivals, Venues, Community (Organisers moves to the menu) plus Sell tickets, search and a menu button. OFF = today's header. VITE_ENABLE_NAV_V2=true.
  navV2:               import.meta.env.VITE_ENABLE_NAV_V2 === 'true',
  // Top nav v3: two-row phone header (logo row + Search/Tickets/Map/Dancers/Profile/Menu). Implies navV2. OFF = today's header. VITE_ENABLE_NAV_V3=true.
  navV3:               import.meta.env.VITE_ENABLE_NAV_V3 === 'true',
  // Standalone /raffles landing page. NOT a listing-request gate — when false
  // the route redirects home (see AnimatedRoutes), it does not render
  // ComingSoonGate. Default true in dev, false in prod until the public
  // list_open_raffles_v1 RPC is live.
  rafflesPage:         import.meta.env.VITE_ENABLE_RAFFLES_PAGE === 'true',
  // Raffle v2 (win a free night; raffle_public_board_v1 board on event pages and /raffles).
  // Arc: raffle-r3a/r3b. Default OFF; nothing reads it yet (R3a is foundations only).
  raffleV2:            import.meta.env.VITE_ENABLE_RAFFLE_V2 === 'true',
  // /raffles redesign part A (look C v6: hero, orbs, steps, footer, sticky bar). Only read when raffleV2 is on.
  // OFF = today's board page, unchanged. Turn on with VITE_ENABLE_RAFFLE_REDESIGN=true.
  raffleRedesign:      import.meta.env.VITE_ENABLE_RAFFLE_REDESIGN === 'true',
  // /raffles "This week's winners": a winner with a public profile photo shows the photo in the gold ring
  // (trophy coin bottom-right) and photo + name link to /dancers/:slug. OFF = trophy disc, no link, as today.
  raffleWinnerPhoto:   import.meta.env.VITE_ENABLE_RAFFLE_WINNER_PHOTO === 'true',
  // Event-page raffle tile opens the same black + orange /raffles entry sheet, with plainer copy and an in-sheet
  // "closed" note. Only read when raffleV2 is on. OFF = today's tile and dialog. VITE_ENABLE_RAFFLE_TILE_SHEET=true.
  raffleTileSheet:     import.meta.env.VITE_ENABLE_RAFFLE_TILE_SHEET === 'true',
  // Door page "Already admitted": friendly London time ("Used today at 20:00") instead of the raw value.
  // OFF = today's door screen, unchanged. Turn on with VITE_ENABLE_RAFFLE_DOOR_TIME=true.
  raffleDoorTime:      import.meta.env.VITE_ENABLE_RAFFLE_DOOR_TIME === 'true',
  // Raffle winner photo: face-guide + in-browser background removal. OFF = today's photo step.
  raffleCutout:        import.meta.env.VITE_ENABLE_RAFFLE_PHOTO_CUTOUT === 'true',
  // /raffle/win/:token polish (shorter gate, door-photo wording, flyers, contact buttons). OFF = today's screens.
  raffleWinPolish:     import.meta.env.VITE_ENABLE_RAFFLE_WIN_POLISH === 'true',
  // /raffle/win/:token winner-link fixes (owner build-this 2026-11-30). OFF = today's screens, unchanged.
  raffleWinFixes:      import.meta.env.VITE_ENABLE_RAFFLE_WIN_FIXES === 'true',
  // Raffle winner fixes 2: readable greeting, whole flyer, scanned card, load-failed box, short status pages. OFF = today's screens.
  raffleWinFixes2:     import.meta.env.VITE_ENABLE_RAFFLE_WIN_FIXES2 === 'true',
  // Winner must give a real first name + a photo with a face (brief 2026-12-04). OFF = today's screens, unchanged.
  raffleWinnerRules:   import.meta.env.VITE_ENABLE_RAFFLE_WINNER_RULES === 'true',
  // Person photo face check (src/lib/facePhoto.ts); slice 1 has no caller yet. OFF = no check.
  facePhoto:           import.meta.env.VITE_ENABLE_FACE_PHOTO === 'true',
  // /raffle/win/:token copy trim 1 (gate + won screens; owner build-this 2026-12-02). OFF = today's screens, unchanged.
  raffleWinCopyV2:     import.meta.env.VITE_ENABLE_RAFFLE_WIN_COPY_V2 === 'true',
  // Winner honesty sheet asks "first time?" with two buttons; "been before" saves a mark (brief been-here-w3b). OFF = today's tick sheet, unchanged.
  raffleBeenHereWinner: import.meta.env.VITE_ENABLE_RAFFLE_BEEN_HERE_WINNER === 'true',
  // Hides the site-wide "Finish your profile" banner (owner decision 2026-12-02). OFF = today's banner, unchanged.
  profileBannerOff:    import.meta.env.VITE_ENABLE_PROFILE_BANNER_OFF === 'true',
  // /classes "Two doors" (SEO arc, owner pick C 2026-11-27): This week / First class switch, day drawers,
  // first-class steps, FAQ. DEFAULT ON; rollback = set VITE_ENABLE_CLASSES_TWO_DOORS=false and redeploy
  // (OFF = the 2026-11-27 article layout, unchanged).
  classesTwoDoors:     import.meta.env.VITE_ENABLE_CLASSES_TWO_DOORS !== 'false',
  // Dancer home raffle-win card: Golden Ticket layout. OFF = today's card, unchanged.
  raffleGoldenTicket:  import.meta.env.VITE_ENABLE_RAFFLE_GOLDEN_TICKET === 'true',
  // Dancer home drawn in prototype A's look (Golden Ticket + rest of home). OFF = today's screen, unchanged.
  homeGoldenLook:      import.meta.env.VITE_ENABLE_HOME_GOLDEN_LOOK === 'true',
  // Raffle entry: one-line "Winners get a WhatsApp from Ricky" heads-up. OFF = today's screens, unchanged.
  raffleWinnerHeadsup: import.meta.env.VITE_ENABLE_RAFFLE_WINNER_HEADSUP === 'true',
  // Raffle entry "You're in!" screen: one-tap dance role (Leader / Follower / Both). OFF = today's screen, unchanged.
  raffleRoleTap: import.meta.env.VITE_ENABLE_RAFFLE_ROLE_TAP === 'true',
  // /raffles "Winners" wall under the open nights (raffle_winners_wall_v1, 20 per page). Only read when the
  // redesign variant is on. OFF = today's page, no wall, no RPC call. VITE_ENABLE_RAFFLE_WINNERS_WALL_PAGE=true.
  raffleWinnersWallPage: import.meta.env.VITE_ENABLE_RAFFLE_WINNERS_WALL_PAGE === 'true',
  // /raffles: ONE winners list in the round-medal look (replaces the top "This week's winners" block and the
  // small-card wall). Needs raffleWinnersWallPage too. OFF = today's page, byte for byte. VITE_ENABLE_RAFFLE_WINNERS_ONE_LIST=true.
  raffleWinnersOneList: import.meta.env.VITE_ENABLE_RAFFLE_WINNERS_ONE_LIST === 'true',
  // Federated search overlay (Cmd+K / mobile full-screen).
  // When false the existing HeaderSearch omnibox renders unchanged, so prod is
  // untouched until this flips per-environment.
  // Menu sheet v2 (bottom sheet + 3-col Explore grid). Needs navV2 too (not searchV5). OFF = old sheet.
  menuV2:              import.meta.env.VITE_ENABLE_MENU_V2 === 'true',
  searchV5:            import.meta.env.VITE_ENABLE_SEARCH_V5 === 'true',
  // search_public_v7 = v6 with ONE row per person (`people`, roles as a line)
  // instead of separate teachers / djs / dancers arrays. OFF until /people/:id
  // ships (a result row links there); OFF = every search path is unchanged.
  searchV7:            import.meta.env.VITE_ENABLE_SEARCH_V7 === 'true',
  // Phone search overlay opens the Explore filters + results page (search_public_v8). OFF = today's overlay. VITE_ENABLE_SEARCH_EXPLORE=true.
  searchExplore:       import.meta.env.VITE_ENABLE_SEARCH_EXPLORE === 'true',
  // One person-page template (top + role tabs + role card + About) on every role page; wins over personWorlds.
  // OFF = every role page exactly as before. Arc: docs/person-page/ARC.md. VITE_ENABLE_PERSON_TEMPLATE=true.
  personTemplate:      import.meta.env.VITE_ENABLE_PERSON_TEMPLATE === 'true',
  // An Organiser card on the person hub for each organiser page the person is on the public team
  // of (get_public_person_organisers_v1). OFF = the hub and its loader snapshot exactly as before.
  // Turn on with VITE_ENABLE_HUB_ORGANISER_CARD=true (Vercel env) -- no code change.
  hubOrganiserCard:    import.meta.env.VITE_ENABLE_HUB_ORGANISER_CARD === 'true',
  // The person hub shows the dancer's favourite styles, own languages and top 2 achievements. OFF = hub exactly as before.
  // Turn on with VITE_ENABLE_HUB_DANCER_FIELDS=true (Vercel env) -- no code change.
  hubDancerFields:     import.meta.env.VITE_ENABLE_HUB_DANCER_FIELDS === 'true',
  // The three people worlds (teacher timetable, DJ sleeve, dancer card) built on
  // src/modules/person-page/{facts,frame,worlds}. OFF = every role page exactly as before.
  // Turn on with VITE_ENABLE_PERSON_WORLDS=true (Vercel env) -- no code change.
  personWorlds:        import.meta.env.VITE_ENABLE_PERSON_WORLDS === 'true',
  // Self-owned RUM (web-vitals -> record_web_vital_v1, see lib/webVitals.ts).
  // OFF until the admin-repo migration ships the RPC; flipping this in Vercel
  // env enables reporting with no code change.
  rum:                 import.meta.env.VITE_ENABLE_RUM === 'true',
  // Analytics: event and profile view tracking (Phase 1 IO optimization).
  // Temporarily OFF to reduce Supabase Disk IO while analytics are moved to
  // external storage (Vercel KV / S3). Re-enable after Phase 2 completes.
  // Default: true in dev, false in prod until Phase 2 migration lands.
  enableEventTracking: import.meta.env.VITE_ENABLE_EVENT_TRACKING !== 'false',
  // "Seen in lists" impressions (src/lib/listImpressions.ts -> record_list_impressions_v1).
  // ON unless the env var is exactly 'false' (the off switch); also honours enableEventTracking.
  listImpressions: import.meta.env.VITE_ENABLE_LIST_IMPRESSIONS !== 'false',
  enableProfileTracking: import.meta.env.VITE_ENABLE_PROFILE_TRACKING !== 'false',
  // Organiser self-serve (Lever 2: /account, onboarding, organiser home).
  // OFF in production until launch; the route redirects home and the header
  // shows no account entry while false.
  organiserSelfServe:  import.meta.env.VITE_ENABLE_ORGANISER_SELF_SERVE === 'true',
  // The P3 organiser redesign (mockup C3, docs/organiser-rebuild/p3/CONTRACT.md):
  // the /account/p3 area. OFF = no P3 route exists and every organiser screen is
  // exactly as before. Separate from parityGate's AW1_APPLIED (a code constant).
  // Turn on with VITE_ENABLE_ORGANISER_P3=true (Vercel env) -- no code change.
  organiserP3:         import.meta.env.VITE_ENABLE_ORGANISER_P3 === 'true',
  // S2.2: a P3 New event becomes a server draft once it has a name and a live page (serverDraft.ts). OFF = the
  // draft stays in the browser until Save, exactly as before. VITE_ENABLE_ORGANISER_DRAFT_V2=true.
  organiserDraftV2:    import.meta.env.VITE_ENABLE_ORGANISER_DRAFT_V2 === 'true',
  // Public organiser page, mobile: a full-width photo header from the logo (brief organiser-photo-header).
  // OFF = today's round-avatar hero, unchanged. Turn on with VITE_ENABLE_ORGANISER_PHOTO_HEADER=true.
  organiserPhotoHeader: import.meta.env.VITE_ENABLE_ORGANISER_PHOTO_HEADER === 'true',
  // Event links point at https://<name>.bachatacalendar.co.uk (brief D2b, src/lib/seo/eventHref.ts).
  // OFF = today's /event/<slug> links. Turn on with VITE_ENABLE_EVENT_SUBDOMAIN_LINKS=true (Vercel env).
  eventSubdomainLinks: import.meta.env.VITE_ENABLE_EVENT_SUBDOMAIN_LINKS === 'true',
  // Teacher picker lists all teachers with an empty search (layout B). OFF = today's picker.
  // Turn on with VITE_ENABLE_ORGANISER_PICKER_LIST=true (Vercel env) -- no code change.
  organiserPickerList: import.meta.env.VITE_ENABLE_ORGANISER_PICKER_LIST === 'true',
  // Start a P3 New event from a flyer photo (docs/design/flyer-read-screen.md). Needs organiserP3
  // and organiserSelfServe too. OFF = the New event kind step is exactly as before.
  // Turn on with VITE_ENABLE_ORGANISER_FLYER_READER=true (Vercel env) -- no code change.
  organiserFlyerReader: import.meta.env.VITE_ENABLE_ORGANISER_FLYER_READER === 'true',
  // Organiser ticketing (S3, docs/organiser-ticketing-journey.md): P3's Get paid, ticket
  // types, sales, refunds and door. OFF = none of them shows. Turn on with
  // VITE_ENABLE_ORGANISER_TICKETING=true (Vercel env) -- no code change.
  // Organiser dashboard slice 1 (admin #1535): hero + date rail Home. OFF = the current Home.
  // Turn on with VITE_ENABLE_ORGANISER_DASH=true (Vercel env) -- no code change.
  organiserDash:       import.meta.env.VITE_ENABLE_ORGANISER_DASH === 'true',
  // Claim-first organiser invite (docs/briefs/claim-first-organiser-invite.md): /invite shows the
  // organisation to take over FIRST, then a separate "Now about you" step. OFF = /invite exactly as before.
  // Turn on with VITE_ENABLE_CLAIM_FIRST_INVITE=true (Vercel env) -- no code change.
  claimFirstInvite:    import.meta.env.VITE_ENABLE_CLAIM_FIRST_INVITE === 'true',
  // Organiser guest list inside each night (admin #1577, NOT applied to prod yet). Needs organiserDash. OFF = the night
  // sheet shows a Coming soon card and no guest-list RPC is called. Turn on with VITE_ENABLE_ORGANISER_GUEST_LIST_LIVE=true
  // only after #1577 is applied.
  organiserGuestListLive: import.meta.env.VITE_ENABLE_ORGANISER_GUEST_LIST_LIVE === 'true',
  organiserTicketing:  import.meta.env.VITE_ENABLE_ORGANISER_TICKETING === 'true',
  // Organiser Home v2: one card, one button, next 3 nights (docs/briefs/organiser-home-v2.md). Needs organiserTicketing.
  // OFF = Home exactly as today.
  organiserHomeV2: import.meta.env.VITE_ENABLE_ORGANISER_HOME_V2 === 'true',
  // Organiser Events tab in the new look (docs/design/organiser-look-arc.md). Needs organiserR4.
  // OFF = Events exactly as today.
  organiserLookEvents: import.meta.env.VITE_ENABLE_ORGANISER_LOOK_EVENTS === 'true',
  // Organiser New event as the 4-step create in the new look (docs/design/organiser-look-arc.md, group 3).
  // OFF = create exactly as today.
  organiserLookCreate: import.meta.env.VITE_ENABLE_ORGANISER_LOOK_CREATE === 'true',
  // Organiser look, group 4 (Night page, door, guest list, edit night). Parts B and C reuse this switch.
  // OFF = the Night page exactly as today.
  organiserLookNight: import.meta.env.VITE_ENABLE_ORGANISER_LOOK_NIGHT === 'true',
  // Team-role guards A: raffle series switch blocked for manager/contributor; live ticket editor asks the owner to connect payments. OFF = today.
  organiserTeamGuardsA: import.meta.env.VITE_ENABLE_ORGANISER_TEAM_GUARDS_A === 'true',
  // Organiser look, group 5 (Tickets tab; parts B, C, D reuse this switch). Money screens: look only.
  // OFF = the Tickets tab exactly as today.
  organiserLookTickets: import.meta.env.VITE_ENABLE_ORGANISER_LOOK_TICKETS === 'true',
  // Organiser look, group 6 part A: bottom tabs Home, Events, Tickets, You (Team moves inside You). OFF = tabs exactly as today.
  organiserLookYou: import.meta.env.VITE_ENABLE_ORGANISER_LOOK_YOU === 'true',
  // Claim done step offers Set up payouts (docs/briefs/claim-done-get-paid.md). Needs organiserTicketing. OFF = done screen exactly as before.
  claimDoneGetPaid: import.meta.env.VITE_ENABLE_CLAIM_DONE_GET_PAID === 'true',
  // Organiser people picker: full-screen search with profile photos on the session sheet. Needs organiserP3.
  // OFF = the inline search box and Add button, exactly as before. Turn on with
  // VITE_ENABLE_ORGANISER_PEOPLE_PICKER=true (Vercel env) -- no code change.
  organiserPeoplePicker: import.meta.env.VITE_ENABLE_ORGANISER_PEOPLE_PICKER === 'true',
  // Festival headliners (docs/briefs/headliners-web-data.md on brief/headliners-web-data): the organiser picks up to
  // 6 headliners and the festival page shows them. Slice 1 adds the data only. OFF = no screen change. Turn on with
  // VITE_ENABLE_FESTIVAL_HEADLINERS=true (Vercel env) -- no code change.
  festivalHeadliners: import.meta.env.VITE_ENABLE_FESTIVAL_HEADLINERS === 'true',
  // Organiser Event Editor v2, slice S1 (docs/briefs/editor-v2-s1.md on brief/editor-v2-s1c): weekly and one-off
  // events get the v2 event page, night screen and save bar in place of Edit night. OFF = today's screens, no new route.
  // Turn on with VITE_ENABLE_ORGANISER_EDITOR_V2=true (Vercel env) -- no code change
  organiserEditorV2: import.meta.env.VITE_ENABLE_ORGANISER_EDITOR_V2 === 'true',
  // Ticketing slice 1 (B1): the new tickets list (src/modules/organiser/p3/tickets3) replaces TicketsV2 on events/:seriesId/tickets.
  // OFF = today's screens. Turn on with VITE_ENABLE_TICKET_EDITOR_V3=true (Vercel env) -- no code change.
  ticketEditorV3: import.meta.env.VITE_ENABLE_TICKET_EDITOR_V3 === 'true',
  // Ticketing slice 2 (B2 data, docs/briefs/BRIEF-tix-s2-b2-data.md): the orders view reads a night's open refund
  // requests and can decline one. OFF = the orders view exactly as today, no refund request read is called.
  // Turn on with VITE_ENABLE_TICKET_ORDERS_V2=true (Vercel env) -- no code change.
  ticketOrdersV2: import.meta.env.VITE_ENABLE_TICKET_ORDERS_V2 === 'true',
  // R4 cancel refund, slice C (docs/briefs/r4-cancel-refund-c.md on brief/r4-cancel-refund-c): on a cancelled night
  // the owner seat / admin sees what is left to refund with Refund all and a per-order Refund, and the door list is
  // hidden. Needs organiserTicketing. OFF = the night page is exactly as before and no refund read is called.
  // Turn on with VITE_ENABLE_ORGANISER_CANCEL_REFUND=true (Vercel env) -- no code change.
  organiserCancelRefund: import.meta.env.VITE_ENABLE_ORGANISER_CANCEL_REFUND === 'true',
  // Refund block on the event page's cancelled date (docs/briefs/refunds-on-night.md on brief/refunds-on-night).
  // Needs organiserTicketing and organiserCancelRefund. OFF = the cancelled date is exactly as before, no refund read.
  // Turn on with VITE_ENABLE_ORGANISER_REFUND_ON_NIGHT=true (Vercel env) -- no code change.
  organiserRefundOnNight: import.meta.env.VITE_ENABLE_ORGANISER_REFUND_ON_NIGHT === 'true',
  // Refund button per cancelled date on the tickets list (docs/briefs/refunds-on-list.md on brief/refunds-on-list).
  // Needs organiserTicketing and organiserCancelRefund. OFF = the list is exactly as before, no refund read.
  // Turn on with VITE_ENABLE_ORGANISER_REFUND_ON_LIST=true (Vercel env) -- no code change.
  organiserRefundOnList: import.meta.env.VITE_ENABLE_ORGANISER_REFUND_ON_LIST === 'true',
  // T3 price steps (docs/briefs/ticket-t3-price-steps-editor.md): the "Price changes" block in the
  // ticket editor. Needs organiserTicketing. OFF = the editor is exactly as before.
  // Turn on with VITE_ENABLE_TICKET_PRICE_STEPS_EDITOR=true (Vercel env) -- no code change.
  ticketPriceStepsEditor: import.meta.env.VITE_ENABLE_TICKET_PRICE_STEPS_EDITOR === 'true',
  // T5 course tickets + early-bird presets (docs/briefs/ticket-t5-course-presets.md): "A course" on a new ticket
  // and preset price changes on a saved paid course. Needs organiserTicketing and ticketPriceStepsEditor.
  // OFF = the editor is exactly as before. Turn on with VITE_ENABLE_TICKET_COURSE_PRESETS=true (Vercel env).
  ticketCoursePresets: import.meta.env.VITE_ENABLE_TICKET_COURSE_PRESETS === 'true',
  // Early bird price on a saved paid ticket: a switch + price + count under Price in the Edit ticket sheet
  // (ticket_early_bird_set_v1, admin repo). OFF = the sheet is exactly as before.
  // Turn on with VITE_ENABLE_TICKET_EARLY_BIRD=true (Vercel env) -- no code change.
  // Buyer side: reads ticket_types_public_v5 (needs ticketPriceSteps), early price struck
  // against the regular one, "Early bird price" / "Early bird sold out" lines, "you save" on the pay bar.
  // OFF = exactly as before. Turn on with VITE_ENABLE_TICKET_EARLY_BIRD=true (Vercel env).
  ticketEarlyBird: import.meta.env.VITE_ENABLE_TICKET_EARLY_BIRD === 'true',
  // Ticket picker code step: a reload reopens the code card (no second email), plain lines for no
  // signal / blocked provider / invite only, kept digits on a fault with Try again, 20 s timeouts,
  // late replies ignored, phone Back from the email or code card goes to the tickets.
  // OFF = exactly as before. Turn on with VITE_ENABLE_TICKET_CODE_STEP=true (Vercel env).
  ticketCodeStep: import.meta.env.VITE_ENABLE_TICKET_CODE_STEP === 'true',
  // Gallery sheet: choose photo order and the cover (tap a photo, then Move left/right, Make cover).
  // OFF = the sheet is exactly as before. Turn on with VITE_ENABLE_ORGANISER_PHOTO_ORDER=true (Vercel env).
  organiserPhotoOrder: import.meta.env.VITE_ENABLE_ORGANISER_PHOTO_ORDER === 'true',
  // Organiser Raffle inside each night (Option B). Admin PR #1576 (organiser_raffle_nights_v1 and
  // organiser_raffle_night_set_v1) is NOT applied to prod yet: OFF = the night sheet's Raffle row is a Coming soon
  // card and no raffle RPC is called. Default ON (2026-11-24): off only with VITE_ENABLE_ORGANISER_RAFFLE_LIVE=false.
  organiserRaffleLive: import.meta.env.VITE_ENABLE_ORGANISER_RAFFLE_LIVE !== 'false',
  // Raffle "Who can win" choice (new people only / anyone) on the organiser Raffle card. Default OFF.
  raffleAudience: import.meta.env.VITE_ENABLE_RAFFLE_AUDIENCE === 'true',
  // Buyer ticket checkout (S4, docs/ticketing-buyer-journey.md): the Tickets block on
  // /event/:id and the /tickets/thanks return page. OFF = no block, no route. Turn on with
  // VITE_ENABLE_PUBLIC_TICKETING=true (Vercel env) -- no code change.
  publicTicketing:     import.meta.env.VITE_ENABLE_PUBLIC_TICKETING === 'true',
  // T4 buyer price steps: read ticket_types_public_v3, post the basket body with expected prices
  // (edge v5 path), "Price rises on <date>" on the card, price_changed confirm. OFF = the old body
  // and the v2 read, exactly as before. Turn on with VITE_ENABLE_TICKET_PRICE_STEPS=true.
  ticketPriceSteps:    import.meta.env.VITE_ENABLE_TICKET_PRICE_STEPS === 'true',
  // Ticket picker B1 (docs/briefs/ticket-buyer-picker.md): the white checkout (pick, email, 8-digit code,
  // Stripe) behind "Get tickets". Needs publicTicketing. OFF = the Tickets page is exactly as before.
  // Turn on with VITE_ENABLE_TICKET_PICKER_B1=true (Vercel env) -- no code change.
  ticketPickerB1:      import.meta.env.VITE_ENABLE_TICKET_PICKER_B1 === 'true',
  // Homepage polish + menu sheet (docs/briefs/home-polish.md): chip row (Nearest/Party/Class/Fest), Today tab,
  // logo + menu button header with a full-screen menu sheet and search, no BottomNav, map strip option 3.
  // OFF = every screen exactly as before. Turn on with VITE_ENABLE_HOME_POLISH=true (Vercel env) -- no code change.
  homePolish:          import.meta.env.VITE_ENABLE_HOME_POLISH === 'true',
  // Name audit fixes B + D (docs/briefs/BRIEF-lineup-names-shown-as.md): wider line-up name box (96 px, clamp 2) and the
  // "Dancers see" line under the DJ name input. OFF = every screen exactly as before. Turn on with VITE_ENABLE_NAME_FIXES=true.
  nameFixes:           import.meta.env.VITE_ENABLE_NAME_FIXES === 'true',
  // Near me (docs/briefs/near-me.md): one shared location provider, a 30-minute remembered fix,
  // tilde distances, split denial copy. Needs homePolish ON to show the chip row.
  // OFF = every screen exactly as before. Turn on with VITE_ENABLE_NEAR_ME=true (Vercel env) -- no code change.
  nearMe:              import.meta.env.VITE_ENABLE_NEAR_ME === 'true',
  // Home feed look (docs/briefs/home-feed-look.md): folder tabs joined to the map, poster-word category row
  // (Near me inside it), poster-thumb feed rows. Needs homePolish ON (it builds on that chip row + Today tab).
  // OFF = every screen exactly as before. Turn on with VITE_ENABLE_HOME_FEED_LOOK=true (Vercel env) -- no code change.
  homeFeedLook:        import.meta.env.VITE_ENABLE_HOME_FEED_LOOK === 'true' && import.meta.env.VITE_ENABLE_HOME_POLISH === 'true',
  // Home one filter row (site structure S2d-1, docs/arcs/site-structure.md): the folder tabs go, the poster row
  // becomes Today / Weekend / Near me / Party / Class / Festival (one at a time; tap again = everything).
  // Needs homeFeedLook ON. OFF = home exactly as before. Turn on with VITE_ENABLE_HOME_ONE_ROW=true (Vercel env).
  homeOneRow:          import.meta.env.VITE_ENABLE_HOME_ONE_ROW === 'true' && import.meta.env.VITE_ENABLE_HOME_FEED_LOOK === 'true' && import.meta.env.VITE_ENABLE_HOME_POLISH === 'true',
  // Festival feed rows (docs/briefs/festival-feed-screens.md): festival rows say "Festival" + "Opens 7:00pm",
  // the look row's title takes 2 lines, the stamp is one line, remote rows show the city. Flag alone gates it.
  // OFF = every row exactly as before. Turn on with VITE_ENABLE_HOME_FESTIVAL_ROWS=true (Vercel env).
  homeFestivalRows:    import.meta.env.VITE_ENABLE_HOME_FESTIVAL_ROWS === 'true',
  // Site structure S3a: /learn-bachata-london absorbs the London Guide + FAQ (every question once, one FAQPage
  // JSON-LD). OFF = the Learn page exactly as before. Turn on with VITE_ENABLE_LEARN_MERGED=true (Vercel env).
  learnMerged:         import.meta.env.VITE_ENABLE_LEARN_MERGED === 'true',
  // Site structure S4a: one shared "People & places" chip row on the directory lists. OFF = lists exactly as before.
  // Turn on with VITE_ENABLE_PEOPLE_CHIPS=true (Vercel env).
  peopleChips:         import.meta.env.VITE_ENABLE_PEOPLE_CHIPS === 'true',
  // Weekend page poster look. OFF = the page exactly as today.
  // Turn on with VITE_ENABLE_WEEKEND_POSTER=true (Vercel env).
  weekendPoster:       import.meta.env.VITE_ENABLE_WEEKEND_POSTER === 'true',
  // Meet the Community: /dancers shows everyone (dancers, DJs, teachers, organisers) with a strip to the directories. OFF = today's /dancers.
  communityPage:       import.meta.env.VITE_ENABLE_COMMUNITY_PAGE === 'true',
  // Dashboard switch, Round-4 everywhere (docs/briefs/dashboard-switch-build.md): the Switch profile sheet in the
  // dancer app and organiser area, the organiser Switch page and the Sign out link at the foot of Account settings.
  // OFF = every screen exactly as before. Turn on with VITE_ENABLE_DASHBOARD_SWITCH_R4=true (Vercel env) -- no code change.
  dashboardSwitchR4:   import.meta.env.VITE_ENABLE_DASHBOARD_SWITCH_R4 === 'true',
  // Account pages (settings, delete, Your areas, My attendance, My tickets) show one "Back to Me" link to /app/me for a dancer; Sign out at the foot is a 44 px button. OFF = today's pages, unchanged. VITE_ENABLE_DANCER_BACK_TO_ME=true.
  dancerBackToMe:      import.meta.env.VITE_ENABLE_DANCER_BACK_TO_ME === 'true',
  // Course rule card (docs/briefs/course-rule-card.md on brief/course-rule): "Sign up before you come" /
  // "Drop in welcome" above the Week rows on a course page, from event.signup_rule (admin #2037).
  // OFF = the course page is exactly as before. Turn on with VITE_ENABLE_COURSE_SIGNUP_RULE=true (Vercel env).
  courseSignupRule:    import.meta.env.VITE_ENABLE_COURSE_SIGNUP_RULE === 'true',
  // Stripe for organisers v2 S2a: one Stripe status card on organiser Home and Tickets. OFF = both screens as before.
  // Turn on with VITE_ENABLE_STRIPE_NUDGE_V2=true (Vercel env) -- no code change.
  stripeNudgeV2:       import.meta.env.VITE_ENABLE_STRIPE_NUDGE_V2 === 'true',
  // Organiser guards B (docs/briefs/organiser-team-guards-b.md): no Remove on your own last organiser page (Ask the team instead), and a Stripe card when payouts are not on yet. OFF = today. VITE_ENABLE_ORGANISER_GUARDS_B=true.
  organiserGuardsB:    import.meta.env.VITE_ENABLE_ORGANISER_GUARDS_B === 'true',
  // Finished / cancelled night notes on the event page (docs: brief #2148): a finished-night card and a cancelled-night
  // red bar, each with a button to the next night. OFF = the event page is exactly as before.
  // Turn on with VITE_ENABLE_NIGHT_NOTES=true (Vercel env) -- no code change.
  nightNotes:          import.meta.env.VITE_ENABLE_NIGHT_NOTES === 'true',
  // Organiser Team R2 (brief #2161): one list with two switches (Can sign in / On public page) + Recent changes.
  // OFF = the R4Team screen exactly as before. Turn on with VITE_ENABLE_ORGANISER_TEAM_R2=true (Vercel env).
  organiserTeamR2:     import.meta.env.VITE_ENABLE_ORGANISER_TEAM_R2 === 'true',
  // Organiser Team R3 W1 (brief #2179): Undo button on the owner's Recent changes rows.
  // OFF = the R2 screen exactly as before. Turn on with VITE_ENABLE_ORGANISER_TEAM_R3=true (Vercel env).
  organiserTeamR3:     import.meta.env.VITE_ENABLE_ORGANISER_TEAM_R3 === 'true',
  // Organiser teachers forward (brief #2245): after changing a class's teachers on one night, ask "Just this date" or
  // "This date and all later dates". OFF = the When sheet saves as before. Turn on with VITE_ENABLE_ORGANISER_TEACHERS_FORWARD=true.
  organiserTeachersForward: import.meta.env.VITE_ENABLE_ORGANISER_TEACHERS_FORWARD === 'true',
  // Organiser class invites (brief #2247): invite a named teacher who is not on the site, from a stored class's Teachers group.
  // OFF = the session sheet is exactly as before. Stays OFF in production until /join/class/:token ships. VITE_ENABLE_ORGANISER_CLASS_INVITES=true.
  organiserClassInvites: import.meta.env.VITE_ENABLE_ORGANISER_CLASS_INVITES === 'true',
  // Admin teacher claim link: /admin/teachers-unclaimed (admin makes a one-use link) and /claim/teacher-link/:token (teacher signs in by email code). OFF = no routes, nothing visible.
  // Turn on with VITE_ENABLE_TEACHER_ADMIN_CLAIM=true (Vercel env) -- no code change.
  // Teacher claimed by an admin link (briefs teacher-claim-web-link / -aboutyou): the "Finish your page" steps on /account/t. OFF = no banner, nothing changes. VITE_ENABLE_TEACHER_ADMIN_CLAIM=true.
  teacherAdminClaim: import.meta.env.VITE_ENABLE_TEACHER_ADMIN_CLAIM === 'true',
  // Teacher dashboard (/account/t): big "events coming up" number, "Tell my students" share button, share icon per line-up row. OFF = page exactly as today. VITE_ENABLE_TEACHER_SHARE=true.
  teacherShare: import.meta.env.VITE_ENABLE_TEACHER_SHARE === 'true',
  // Organiser Home "<class> has no teacher yet" waiting row (brief #2286). OFF = Home is exactly as before, no extra call.
  organiserNoTeachersCard: import.meta.env.VITE_ENABLE_ORGANISER_NO_TEACHERS_CARD === 'true',
  // Organiser Home "Classes this week" card with each class's teachers (brief #2309). OFF = Home is exactly as before, no extra call.
  // Also gates the night editor deep link `?open=when` (brief #2310, opens that night's When sheet once).
  organiserHomeClassesWeek: import.meta.env.VITE_ENABLE_ORGANISER_HOME_CLASSES_WEEK === 'true',
  // "I'm teaching this" button on a public class (brief #2324): a signed-in teacher sends a request. OFF = no button, no call.
  teachRequests: import.meta.env.VITE_ENABLE_TEACH_REQUESTS === 'true',
  // New event pre-fills class teachers from the organiser's latest event (brief #2345). OFF = no read, no note.
  teachPrefill: import.meta.env.VITE_ENABLE_TEACH_PREFILL === 'true',
  // Raffle data requests (brief #2227): one line in /privacy to a /privacy/raffle-data page with an Email us button,
  // and "You agreed on 24 Nov 2026" on the export page. OFF = every screen exactly as before.
  // Turn on with VITE_ENABLE_RAFFLE_PRIVACY_LINE=true (Vercel env) -- no code change.
  rafflePrivacyLine:   import.meta.env.VITE_ENABLE_RAFFLE_PRIVACY_LINE === 'true',
  // Raffle waiting (brief #2233): once the visitor is in, the event-page raffle tile shows "Recent winners"
  // (up to 6) and "The more draws you're in, the more chances you get." OFF = today's tile, unchanged.
  // Turn on with VITE_ENABLE_RAFFLE_WINNERS_WALL=true (Vercel env) -- no code change.
  raffleWinnersWall:   import.meta.env.VITE_ENABLE_RAFFLE_WINNERS_WALL === 'true',
  // Event-page raffle tile: "Recent winners" strip (6 latest, from raffle_winners_wall_v1) for everyone, with a
  // "See all winners" link to /raffles. Replaces the joined-only wall above when it has winners.
  // OFF = today's tile, unchanged. Turn on with VITE_ENABLE_RAFFLE_WINNERS_STRIP=true.
  raffleWinnersStrip:  import.meta.env.VITE_ENABLE_RAFFLE_WINNERS_STRIP === 'true',
  // Dancer home "Is this you?" card: asks a new account whether a team-made page matching their name + city is theirs.
  // OFF = today's home, unchanged. Needs the admin RPCs (my_profile_match_candidates_v1, answer_profile_match_v1).
  // Turn on with VITE_ENABLE_PROFILE_MATCH_ASK=true (Vercel env) -- no code change.
  profileMatchAsk:     import.meta.env.VITE_ENABLE_PROFILE_MATCH_ASK === 'true',
  // Ways in (change 2, slice B1): the Tickets screen body becomes ONE "Ways in" list. The price facts and Put it live point at it (B2). OFF = unchanged.
  // Turn on with VITE_ENABLE_WAYS_IN_V2=true (Vercel env) -- no code change.
  waysInV2:            import.meta.env.VITE_ENABLE_WAYS_IN_V2 === 'true',
  // Event page: one big button in the bottom bar, Directions/Calendar/Share row above the grid, our tickets open as a sheet. OFF = today.
  eventSheetBar:       import.meta.env.VITE_ENABLE_EVENT_SHEET_BAR === 'true',
  // Ways in rebuild (W1): first setup becomes a short three-question guide. Needs waysInV2. OFF = exactly as before.
  // Turn on with VITE_ENABLE_WAYS_IN_REBUILD=true (Vercel env) -- no code change.
  waysInRebuild:       import.meta.env.VITE_ENABLE_WAYS_IN_REBUILD === 'true',
  // /festivals cards: the three crew pills (home, car, heart) never had numbers -- the
  // counts were never stored (owner click 2026-11-27: remove). DEFAULT ON; roll back
  // with VITE_FESTIVAL_CREW_PILLS_REMOVED=false (Vercel env) -- no code change.
  festivalCrewPillsRemoved: import.meta.env.VITE_FESTIVAL_CREW_PILLS_REMOVED !== 'false',
  // /festivals cards: small flyer under the days countdown on the right (owner mockup
  // option C, 2026-12-02). DEFAULT OFF; turn on with VITE_ENABLE_FESTIVAL_CARD_FLYER=true.
  festivalCardFlyer: import.meta.env.VITE_ENABLE_FESTIVAL_CARD_FLYER === 'true',
  // /festivals cards as a small 3:4 poster grid (owner mockup v2, 2026-12-02). DEFAULT OFF;
  // turn on with VITE_ENABLE_FESTIVAL_CARD_GRID=true.
  festivalCardGrid: import.meta.env.VITE_ENABLE_FESTIVAL_CARD_GRID === 'true',
  // Event page group-chat row: WhatsApp links render a small dark chat card with a green "Say hi in the group" button. Other platforms keep today's row.
  // OFF = every screen exactly as before. Turn on with VITE_ENABLE_GROUP_CHAT_CARD=true (Vercel env) -- no code change.
  groupChatCard:       import.meta.env.VITE_ENABLE_GROUP_CHAT_CARD === 'true',
  // Gig Poster look for the dancer app (/app/*): poster top bar, torn bottom strip, poster Home/Nights/Me.
  // OFF = the app exactly as today. Turn on with VITE_ENABLE_GIG_POSTER=true (Vercel env) -- no code change.
  gigPoster:           import.meta.env.VITE_ENABLE_GIG_POSTER === 'true',
  // After-party 7-day picker on Home and Nights: pick a date in the next 7 days to join that night's city chat. Also needs the party chat flag.
  // OFF = Home and Nights exactly as today. Turn on with VITE_ENABLE_PARTY_WEEK=true (Vercel env) -- no code change.
  partyWeek:           import.meta.env.VITE_ENABLE_PARTY_WEEK === 'true',
  // Nights poster card: the after-party picker renders the big poster card (no "Nights" title on the Nights page). Also needs the party week flag.
  // OFF = Home and Nights exactly as today. Turn on with VITE_ENABLE_NIGHTS_POSTER_CARD=true (Vercel env) -- no code change.
  nightsPosterCard:    import.meta.env.VITE_ENABLE_NIGHTS_POSTER_CARD === 'true',
  // Switch sheet and organiser Switch page: a person who holds the Teacher role gets a live Teacher link to /account/t.
  // OFF = both screens exactly as today. Turn on with VITE_ENABLE_TEACHER_SWITCH_LINK=true (Vercel env) -- no code change.
  teacherSwitchLink:   import.meta.env.VITE_ENABLE_TEACHER_SWITCH_LINK === 'true',
  // New Switch sheet (SwitchSheetV2): white bottom sheet, one big card per profile, benefit cards for roles not held.
  // OFF = today's sheets exactly. Turn on with VITE_ENABLE_SWITCH_SHEET_V2=true (Vercel env) -- no code change.
  switchSheetV2:       import.meta.env.VITE_ENABLE_SWITCH_SHEET_V2 === 'true',
  // Switch pill (organiser top bar): calendar link, role word, role-colour "Switch" pill with the round photo.
  // OFF = today's headers exactly. Turn on with VITE_ENABLE_SWITCH_PILL_V2=true (Vercel env) -- no code change.
  switchPillV2:        import.meta.env.VITE_ENABLE_SWITCH_PILL_V2 === 'true',
  // Switch pill (Teacher and DJ top bar): same pill in the role colour. Building blocks only until the bar lands.
  // OFF = today's headers exactly. Turn on with VITE_ENABLE_SWITCH_PILL_AREAS=true (Vercel env) -- no code change.
  switchPillAreas:     import.meta.env.VITE_ENABLE_SWITCH_PILL_AREAS === 'true',
  // Signed-in hint (signin-hint PR1): a non-secret bc_hint cookie on .bachatacalendar.co.uk so an event subdomain
  // header shows the Account icon (to www) instead of a false "Sign in". OFF = today's header, no cookie written.
  // Turn on with VITE_ENABLE_SIGNIN_HINT=true (Vercel env) -- no code change.
  signinHint:          import.meta.env.VITE_ENABLE_SIGNIN_HINT === 'true',
  // Referrer host (referrer-host PR2): send the arrival host (never the URL) with event views as p_referrer_host.
  // OFF by default (unlike most flags). Turn on with VITE_ENABLE_REFERRER_CAPTURE=true (Vercel env).
  referrerCapture:     import.meta.env.VITE_ENABLE_REFERRER_CAPTURE === 'true',
  // Organiser ?ref= code held for the session (sent as p_ref_code). OFF by default. VITE_ENABLE_REF_CAPTURE=true to enable.
  refCapture:          import.meta.env.VITE_ENABLE_REF_CAPTURE === 'true',
  // Organiser night share links carry ?ref=<share code> for owners/managers. OFF by default. VITE_ENABLE_REF_LINKS=true to enable.
  refLinks:            import.meta.env.VITE_ENABLE_REF_LINKS === 'true',
  // Dancer page restore (dancer-restore W2a): new top row (Back / Share) for the restored dancer page. Building blocks only.
  // OFF = today's page exactly. Turn on with VITE_ENABLE_DANCER_RESTORE=true (Vercel env) -- no code change.
  dancerRestore:       import.meta.env.VITE_ENABLE_DANCER_RESTORE === 'true',
  // Teachers page "Other cities" under London's list (teacher onboarding S1b), and the same group on the server list.
  // OFF = today's page, no extra request. A getter so it is read at call time (tests stub the env). VITE_ENABLE_TEACHER_OTHER_CITIES=true.
  get teacherOtherCities(): boolean { return import.meta.env.VITE_ENABLE_TEACHER_OTHER_CITIES === 'true'; },
} as const;

// Section value submitted to submit_listing_request_v1 — must match the
// admin-repo `listing_request_section` enum exactly.
export type ListingSection =
  | 'teachers_directory'
  | 'teacher_detail'
  | 'organisers_directory'
  | 'organiser_detail'
  | 'venue_detail';
