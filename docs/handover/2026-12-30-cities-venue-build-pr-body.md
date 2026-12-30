## Summary
Venues and sign-up work in any country. City, time zone and currency come from the map pin; the drawn screens are now wired to the live server.

- **Town search** uses `search_towns_v1` (every country). The `town_key` picked is what is sent. An unlisted town and "too many searches" have their own words.
- **Which town is it in?** `town_needed` is asked at sign-up, when adding a venue and when editing one. Typing is kept, listed towns are offered, and the next save carries `city_name`. A venue saved without a town says it is not public yet.
- **Currency** follows the venue's country, can be changed, and a typed sign or a comma ("12,50") is accepted. A pound is never sent by default. The price list editor shows and keeps any currency.
- UK-only help (postcode, station) is hidden abroad. Venue search rows are left-aligned. The footer credits GeoNames.

Tests changed because the behaviour changed: town rows now read "Leeds, United Kingdom"; UK-only rows and the "No town called" line are gone; `town_needed` has new words (it said "Message us on WhatsApp"); a map result may carry a country.

### Known limits
- Older signed-in screens that draw a hard-coded pound sign (door price, course price, a date's quick price) stay locked for currencies other than GBP, EUR and USD, so they never show a wrong sign. Such a price is changed in the Prices screen. EUR and USD prices already showed a pound sign on some of those screens before this change.
- An event made signed-in is still created with the London time zone, though the venue card says "Event times are Madrid time". Times show as typed, but "live now" and "past" can be an hour or more out.
- No server call lists towns near a pin, so the town box offers towns by name (what was typed, or the page's town), not by distance.

## Verified on real data
- Shapes surveyed: read-only counts on production, 2026-12-30: 81 venues (73 GB, 2 ES, 1 each HU, TR, TN, IN, 2 with no country), all with a pin and a city; `search_towns_v1` rows for Mumbai and Croydon (part of London); the whole country to currency table; the source of the set-up, venue check and venue save functions.
- Checks run: unit tests, typecheck (tsconfig.app.json), knip, dancer-area isolation, mojibake, lint chain, image audit. Unit: 17 failures, the same 17 on main in this sandbox (they need a live database key or a bare temp repo); everything else passes. The production build passes. Lint has 8 red links and the image audit is red: both are equally red on main. One code review round, findings fixed.
- NOT verified: no real save was made (read-only database access), so every save answer was faked from the contract. The live map search abroad was not reachable from here. `npm run pre-ship`, the build and the perf budgets were not run.

## Phone QA
- Sizes checked: 390x844 and 320x568 (the app), 390x844 and 320x640 (the drawn cases)
- Walked: the real /add-events page with a faked server: town, venue, venue search, rupee price, "Which town is it in?", town picked, live; plus the existing venue and pay cases. All 23 drawn cases: nothing spills sideways. Pictures are in prototype/cities-venue/shots (app-*.jpg are the real page).
- Not verified: a real phone; the signed-in venue screens in the running app (walked as components, and by unit tests). Preview: Vercel was not reachable from the sandbox, so the link is the Vercel check on this PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCKu8zzzvsxXejtB7Y
