# Cities S1, website screens: build what was drawn

Repo `123constante/bachata-website`. Branch `claude/cities-venue-draw` (PR #3930). Never run `gh api`.
Owner said "build this" on 2026-12-30: the drawing as it is, **plus search result rows left-aligned, not centred**.

## Goal
Venues and sign-up work for any country. City, time zone and currency come from the map pin.
The database is already live (admin PR #3879).

## Start
1. `git fetch origin && git merge origin/main` (no conflicts expected).
2. The drawn screens are the spec. Read `prototype/cities-venue/` (cases in `data.ts`, `main.tsx`, `walk.mjs`)
   and the diff `git diff origin/main...HEAD -- src`. The drawn files move into the app as they are:
   small additions only, never a rewrite of markup or CSS. The one look change: result rows left-aligned.
3. Wire the props the drawing added but the app does not pass yet (`worldwide`, `townUnlisted`, `currency`,
   `askTown`, town picks with `country`/`city`, venue `where`/`sheet`, and so on).

## Scope
`src/modules/organiser/doors/`, `src/modules/organiser/shared/{VenueFlow,VenueAddSheet,VenueEditSheet}.tsx`,
`venueAdd.ts`, `venueLookup.ts`, `venueAddMatch.css`, `src/modules/organiser/events/seriesExtras.ts` and its
price editors (currency only), the callers of the changed types, their tests, and the GeoNames credit line.
Do NOT touch Tonight, Parties, Festivals, the sitemap or city pages (other jobs own them). No migrations.

## Server contract (all POST RPCs, live now)
**`search_towns_v1(p_query text, p_limit int = 10)`**: anon allowed. At least 2 characters, at most 20 rows.
Row: `{town_key, town_name, country_code, country_name, big_city|null, city_id|null, city_slug|null}`.
`town_key` is `geo:<number>` or a city id. Error: code `54000`, message `rate_limited`.

**`organiser_setup_v1(p_setup_key, p_setup)`**
- `city`: city id, slug or `town_key`.
- `venue`: `{id}` or `{name, lat, lng, address?, postcode?, city_name?, country?, confirm_new?}`.
- `pay.currency`: any ISO currency; leave it out to get the venue country's. Price cap 10000 for GBP, EUR, USD; 999999 for others.
- `event.timezone`: ignored when the venue has a town.
- Success unchanged: `{ok, outcome, organiser_id, slug, display_name, venue_id, venue_created, event_id, series_id, event_status, city_id, city_switched_on, social}`.
- New refusal `{ok:false, reason:'town_needed'}`: nothing is saved; ask for a town and send it as `venue.city_name`.
- Never returned now: `city_not_uk`, `venue_not_uk`. A pin off the globe gives `venue_invalid`; an unknown currency `price_invalid`.

**`organiser_setup_venue_check_v1(p_city, p_query, p_lat, p_lng)`**: `p_city` also takes a `town_key`; venues of every country are listed.
`{ok, city_id, same_venue_likely, nearby:[{id,name,address,postcode,city_id,city_name,country,district,distance_m}], venues:[{id,name,address,postcode,city_id,city_name,country,district,in_town}]}`

**`venue_save_v3(p)`**: `{facts, sources?, request_id?, venue_id?, version?, different_place?, as_admin?, legacy?, reason?}`.
- `facts.city_name` (a name or a `town_key`) counts only when no listed town is within 15 km of the pin, and must be within 100 km. Otherwise the pin wins.
- Success adds `city_id`, `country_code`, `timezone`, `district?`, `town_needed: true?`. With `town_needed` the venue is saved as a draft (not public); a later edit that finds a town publishes it.
- New refusal `town_needed` (editing a public venue, or admin publish, with no town). `city_not_found` remains.
- Unchanged: `nearby`, `stale`, `not_yours`, `not_found`, `shared_venue`, `hard_gate`, `invalid_payload`, `repeated: true`.

**`organiser_create_venue_v1(p)`**: as `venue_save_v3`, without `entity_id`, `version`, `publish_state`. `town_needed: true` is passed through: show it.
**`organiser_update_venue_facts_v1(p_venue_id, p)`**: `{ok,id}` or the refusal, which can now be `town_needed`.
**`owner_create_venue_draft_v1(...)`**: `{venue_id, existing, town_needed?}`. Still needs a UK postcode.
**Price lists (`default_passes`)**: any ISO currency in `country_currency`; refusal words unchanged.

## Must fix (found by review of the database PR)
- `town_needed` needs its own words and a town box everywhere it can come back. Today it shows "Something went wrong ... tap again" for ever. The box offers nearby listed towns.
- `doorModel.ts` sends `currency: 'GBP'` with every price. Stop: a venue abroad would get GBP.
- The signed-in editor offers only GBP, EUR, USD (`seriesExtras.ts`). It must show and keep any currency a price already has, and offer the venue country's. Checkout stays GBP.
- Price box: it shows no currency, and `parsePrice` drops a typed pound sign. Show the currency as drawn; accept a typed currency sign. Caps: 10000 for GBP/EUR/USD, 999999 for others, same as the server.
- UK-only help (postcode, nearest station) stays hidden abroad.
- GeoNames credit: "Town data from GeoNames" with a link to geonames.org, in the site footer (CC BY 4.0).

## Every screen and save must answer
Signed out (keep typing, ask to sign in). No signal (typed venue and town stay, retry). Reload or back (draft and
picked town kept). Second save (no second venue or city). Account type. Off or not loaded (never a blank screen or
wrong city). Typed input is never lost on any error. `rate_limited` from town search has its own words.

## Tests (write them, they must fail without the change)
- Save payloads: a Mumbai pin, a New York pin, a Madrid venue with a euro price: no `GBP` sent, `town_key` passed.
- `town_needed` from each of set-up, venue add, venue edit: words shown, typing kept, resend carries `city_name`.
- Opening and saving an untouched INR price list keeps INR.
- London journey unchanged.

## Done
- A Mumbai pin saves as Mumbai with nobody typing the city. A venue with no findable town saves, keeps typing, and says it is not public yet. An organiser in Spain finishes sign-up with a euro price.
- Walk at 390x844 (nothing spills sideways at 320) against `prototype/cities-venue`; screenshots of each case.
- Run `npm run test:unit`, `npm run lint`, `npm run pre-ship` and the CI steps that apply. Push early once ([skip preview]), then the final push.
- Retitle PR #3930 "Venues and sign-up work in any country" if you can without `gh api`; else say so.
- PR body block "Verified on real data" with an honest "Not verified".
