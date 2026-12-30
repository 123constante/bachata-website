# Cities S1 inventory: venue add/edit + front-door setup (origin/main dfcda3bc8, 2026-12-30)
Paths are under src/modules/organiser/. L = line, ~ = approximate. Wording copied from code; nothing walked on a live page. Flags read from FLAG-LOG / FEATURE notes, not the live bundle.

## 0. Who reaches what (read first)
- A. FRONT DOOR /add-events (app/AnimatedRoutes L338, DOOR on 12-23): doors/screens L240 > VenueAddSheet look="match" hold > its own PlaceSheet (NOT VenueFlow).
- B. SIGNED-IN organiser /account/p3/* (L312-313): p3/v2/VenueFind (R4EditNight 199, DateSheet 419, DetailsScreen 241, AddDateForm 408, NightPlace 21, EveryBody 540, sheets.tsx 25 < CreateFlow/CreateStepsV2/CourseName) > L103 shared/VenueFlow. Needs MATCH_EVENT_PAGE (true in prod 12-14, rechecked 12-27) + VENUE_ADD (true 11-28).
- B "Fix venue details": VenueFind L38/L169 (venue's creator only) > VenueFlow VenueFix L326.
- C. /claim/:token (L334) > ClaimDoor: no place or money fields.
- Dead in prod: VenueAddSheet non-hold (VenueFind L95 fallback; WhereSheet L67 = flag-off only; SheetPlace L19 = organiserMatchCreate, no prod flip in FLAG-LOG, unverified) and its plain (non-match) look L476-551. No "VenueEditSheet" component is mounted: that file only supplies VenueFactsCard, LookupCredit, useAboveKeyboard to the others.

## 1. shared/VenueFlow.tsx (B)
- Finder L30-63: 'Which one?' / 'Find the venue'; 'Close'; input aria "Venue name, postcode or Google Maps link", placeholder "Name, postcode or Google Maps link" (37)
- Buttons (41-58): 'Find it' / 'Looking…' / 'Try again' / 'Paste link'; 'Type it in' (44); 'None of these' (55); 'Search wider' / 'Looking…' (58); map credit (59)
- Messages: 'Could not check' (39); "Nothing found. Try the postcode or a Google Maps link." (40); "In Google Maps, tap Share, then Copy link, and paste it here." (42); "This is taking longer than usual. Keep waiting, or type the venue in." (43); "Paste the link in the box first." / "Type it first." (178,198)
- Rows: name + address (falls back to CITY); "· already on Bachata Calendar" (51); 'may have closed' (~314)
- Duplicate L66-85: 'Add a venue'; "Is it {name}?" / 'Is it one of these?'; "We already have a venue {m} m away: {name, address}."; "Your photo is only added to a new venue."; 'Yes, use that one' / 'Yes, use this one'; 'No, it is a different place'
- Save/errors: 'Saving your last venue… Try again in a moment.' (107); "The photo didn’t upload. Try again." (108); "Add the street, city or postcode, so we can place it on the map." (226); "Could not check where this is. What you typed is kept. Try again." and "We can’t find that address on the map. Check it, or start again with a Google Maps link." (233); "Couldn’t save the venue. What you typed is kept. Try again." (266); "Venue saved. The photo didn’t upload." 'Try again' / 'Skip photo' (286-288); "Drag the pin if it’s in the wrong spot" (308, typed mode)
- Fix (L324-395): LOCKED = name, street, city, postcode; "The name, address and pin went back to how they were. Save again to keep your other changes." (370); "{name} is already on Bachata Calendar at this spot. Check the name and pin." (371); "Only the person who added this venue can change it." (380)
- CITY: taken from search result / listed card (219) or typed; editing city in typed mode drops a derived pin (301); saved as city_name. No country, time zone or currency.

## 2. shared/VenueEditSheet.tsx: the card VenueFlow shows (B)
- Titles (18): 'Is this it?' / 'Type it in' / 'Fix venue details'
- Boxes (17, 85-142): Photo, Name, Number and street, Postcode (max 10; "Postcodes near the pin. Tap one only if you’re sure it’s right." 94), City (87), Nearest station ('Station name', 'Type'/'Choose', 'Minutes to walk'), Parking (placeholder 'Street parking after 6.30pm'), Wheelchair access (Step-free, Some steps, Stairs only), Website and phone ("Dancers see these. Use the venue’s own public number."), 'Remove' / 'Add a photo', 'Done'
- Sections (189-201): 'Getting there', Station, Parking, 'Step-free', 'Contact for dancers', Website, Phone, 'Photo for dancers'
- Empty (149,154): 'Not added' / 'Checking…' / 'Not checked' / 'Not found'; 'Add' / 'Check'
- Locked (163; street, city, postcode 189-192): "Another organiser uses this venue too, so its name, address and pin are locked."
- Notes: "{n} not found. Add it/them now if you know it/them." / "Check these details are right, then save." (164); "Check — Found in map data, not confirmed by the venue." (203)
- Errors: "Add the venue name to save." (85,206); "That website doesn’t look right" (119,205); "Couldn’t save the venue. What you typed is kept. Try again." (207); "Changed since you opened. Reload; what you typed is kept." + Reload (208-209); 'Could not check' + 'Try again' (177)
- Buttons (165, 210-214): 'Save' / 'Try again' / 'Save venue' / 'Yes, save venue' / 'Saving…' / 'Checking…'; 'Change the name'; 'No, start again' / 'Start again'
- CITY: row "City", typed or guessed, saved. Code comment ~170: typed entry is for venues search cannot find, "also outside London or abroad".

## 3. shared/VenueAddSheet.tsx: PlaceSheet match+hold (A, the front-door venue add)
- Search (554-586): "Where is it?"; placeholder "Venue name, Google Maps link or postcode"; 'Check this link' / 'Check this postcode'; 'On Bachata Calendar'; 'Map results'; 'Not there?'; 'Paste a Google Maps link'; 'Use postcode instead'; "Paste the Google Maps link in the box above." / "Type the postcode in the box above."
- Card "Is this it?": rows Street / City / Postcode (no Website/Phone rows when hold); 'Yes, save venue' / 'Checking…' (429); 'Change or add details' (431); 'No, start again' (432)
- Card notes (273-320): "From OpenStreetMap. Check it’s right."; "{Checking…|Not checked|Not found}. Add it if you know it."; 'Check' chip; "Found on OpenStreetMap, not confirmed by the venue."; "Could not check all of this place’s details. Add them yourself, or try again."; 'Looking up the address…'; "We found the place but not its details. Add what you know."; "{n} not found. Add it now if you know it."
- Panels (364-401): photo; website/phone ("Dancers see the website and phone number on the venue page.", "Use the venue’s own public number, not a personal one."); 'Step-free / wheelchair access', Floor (Wood, Sprung, Tiles, Concrete), Cloakroom, Bar, Free water; "Skip any you don’t know. Skipped ones don’t show to dancers."
- Form (444-471): "Drag the pin if it’s in the wrong spot"; "The pin is N m from the postcode. Drag it if it’s wrong."; "Type the venue name and street: postcodes don’t include them."; Name, Number and street, City (max 80), Postcode (max 10); tiles 'Website and phone', 'Photo', 'Floor, bar, cloakroom'; nearest station / parking lines (464-465, 'None found nearby' 249); 'Save venue'; 'Start again'
- Errors: "That website…" (35); "Still didn’t upload. Try again later or skip." (36); plus venueAdd copy below. Draft kept in sessionStorage 'venue-add-draft'.
- HOLD (208-218): nothing saved here; name, pin, address, postcode, city_name go back to the door and save with 'Make my page live'.
- Pin map (VenueMiniMap): draggable, aria "Map showing the venue pin". No country / time zone / currency.
- Plain look (476-551, dead): adds "Type the venue name", "Type this: postcodes don’t include streets", "Website (optional)", "Phone (optional)", "Photo (optional)", 'Around the venue', 'Pin placed'.

## 4. shared/venueAdd.ts + venueLookup.ts (copy and data, no screen)
- venueAdd: "Those details don't look right. Check the pin and try again." (261); "Couldn't save. Check your signal and try again." (262); "The map search is not answering. Use postcode instead." (263); "Too many lookups. Wait a minute and try again.", "That link has no map pin. Open the venue in Google Maps, tap Share, copy the link.", "We can't find that postcode. Check it, or paste a Google Maps link." (266-272); "Only organisers can add a venue.", "You've added 10 venues today. Try again tomorrow." (275-282); "Add the venue name to save.", "This venue has no map pin yet. Pick a result, paste a link or use a postcode." (284-285)
- venueLookup: "Couldn’t save. Check your signal and try again. What you typed is kept." (203); city_not_found "We don’t know that city. Check the spelling." (204-207); "Too many changes in a short time. Try again later. What you typed is kept." (218)
- CITY today: guessed from Photon `city` only (venueAdd 130) or lookup facts (31); sent as city_name text to organiser_create_venue_v1 (240) / venue_save_v3 (lookup 187,214); edit cannot clear it (238); edit is handed city by the caller (fetchOwnVenue).
- COUNTRY: Photon country code used only to put UK first, then dropped (134). Search biased to London 51.5074,-0.1278 (119). POSTCODE_RE is UK only (7). TIME ZONE / CURRENCY: none in either file.

## 5. doors/ (A, and C)
- Start (screens 112-154): 'Add your events'; "Put your dance events on Bachata Calendar"; "Free to list. About 5 minutes. Have your logo or photo and your event flyer ready."; 'Message us on WhatsApp' ('WhatsApp opens'); 'Already have a page? Sign in'; 'What’s your email?', 'We send you a code. No password.', 'you@example.com', 'Email me a code'; 'Check your email'; 'Loading'
- Name (159-169): 'Name your page'; "The name dancers see on the calendar."; 'Name'; **'Town or city'** (166) typed, pick list (167); 'Next'
- Match (171-196): 'Is this you?' (shows page's CITY, 177); 'Yes, this is me' / 'Ask to join'; 'No, mine is different'; 'Go to my page'; 'We are checking'; 'This page is yours'
- Photo (197-205): 'Your logo or photo'; 'Square works best.'; 'Choose a picture' / 'Change picture'; '+ Add'; 'Uploading…'
- Event (206-220): 'Your first event'; 'You can add more later.'; 'Event name', 'Date', 'Starts', 'Ends'. No time zone shown; "today" = London (DoorPage 63)
- Venue (222-248): 'Venue'; "Find it by name or area" / "Name or area"; rows "neighbourhood or postcode, city" (doorModel 68), list filtered by town id (DoorPage 139); "No venue called {q}." (235); '+ Add a venue'
- Flyer (251-255): 'Flyer'; "An event needs a flyer to go live."; 'Choose a flyer' / 'Change flyer'; '+ Add your flyer'
- Pay (259-276): "How do dancers pay?"; "Pick every way that works. You can sell tickets here later."; chips 'Pay at the door', 'Ticket link', 'Bank transfer', 'Cash', 'Free'; 'Ticket link' https://; 'Price' (~266, decimal keyboard, no symbol on that line); 'Make my page live'; 'Change the name'; 'No, add mine'
- Done: "You're live"; "{name} and {event} are on the calendar."; 'See my page'; 'Go to my home'; "Your page is live. These can wait."; 'Skip to my home'; later rows (DoorPage ~333): words/Instagram, helper, dancer profile, 'Sell tickets here', 'Share' / 'Link copied'
- Errors (doorModel 144-208): "No town called “{town}”. Message us on WhatsApp."; 'Choose your town from the list.'; **"That place is outside the UK. Message us on WhatsApp."** (187); 'Add a logo to continue.'; 'Add a name.'; 'Pick a date that is today or later.'; 'Add a start and end time.'; 'Add your flyer to continue.'; 'Pick at least one.'; 'A ticket link must start with https://'; 'Type the price as a number, like 8 or 8.50.'; 'Choose a venue to carry on.'; "New pages are closed right now. Message us on WhatsApp."; "Enter a valid email, like name@example.com."
- CLAIM (ClaimDoor, accessWords): 'Your page is ready', 'Email me a code', 'Is this you?'/'Make this mine', Stripe 'Get paid for your tickets'. No city/country/zone/currency. No locked state for place anywhere in doors/.
- CITY: typed "Town or city" > town id; UK ONLY (doorApi 14-20 keeps country 'United Kingdom'). Saved as city = id (doorModel 127). Draft in localStorage 'bc.organiser-door.v1'.
- COUNTRY: never asked. TIME ZONE: not sent (doorModel 122 "no timezone (contract)"). CURRENCY: 'GBP' hard-coded (139); price parser strips only £ (75).

## (b) Drawings and clashes
- plans/LIVE-cities.md (this job) books VenueFlow, VenueAddSheet, VenueEditSheet, venueAdd, venueLookup, doors/, admin VenueEditor. No other recent LIVE file books them.
- Open PRs (checked, up to 40): none touches these files.
- Already MERGED, so the new drawing starts from them: venue-lookup-draw (#3819, 12-28, made today's VenueFlow/card), venue-link-fill-draw (#3810, 12-27; LIVE done, SCREENS none), front door (#3571, organiser-doors-mockups 12-22).
- venues-draw (#3862, 12-29) is the public venues list, not these screens. venue-picker-mockups (12-22) covers "Change the place"; its "old pickers" table predates today's VenueFind wiring.
- Remote branch sweep (branches dated 12-20 to today) finished: hits were review-/preview/draw/night-facts copies and the two merged venue draws; none has an open PR.
