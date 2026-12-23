# Call contract: organiser set-up (database side is merged and live on production)

Source: bachata-admin PRs 3668 and 3673 (both applied). The site must not guess beyond this page.
None of these functions is in the generated database types yet: call them the way
modules/organiser/self-signup/selfSignupApi.ts calls its functions (the UntypedRpc pattern).

## organiser_setup_v1(p_setup_key uuid, p_setup jsonb) -> jsonb

Signed-in callers only. All or nothing: one call makes the page, the venue (if new), the first
event, and publishes them; any refusal writes nothing.

- `p_setup_key`: a UUID the phone makes ONCE per set-up and sends again on every retry.
- `p_setup.name`: the page name.
- `p_setup.city`: the town's id (or slug). Never a town name.
- `p_setup.photo_url`: an https link (the upload's answer).
- `p_setup.social`: optional. Do not send it in this job.
- `p_setup.venue`: `{ "id": "<venue id>" }` for a listed venue, or for a new one
  `{ "name", "lat", "lng", "address"?, "postcode"?, "city_name"?, "confirm_new"? }`.
  `lat` and `lng` must be numbers, else `venue_invalid`.
- `p_setup.event`: `{ "name", "date": "YYYY-MM-DD", "start_time": "HH:MI", "end_time": "HH:MI",
  "flyer_url": "<https link>", "description"?, "timezone"? }`. Send no description and no timezone.
- `p_setup.pay`: `{ "methods": [...], "ticket_url"?, "price"?, "currency"? }`.
  `methods` holds one or more of `ticket_link`, `door`, `bank_transfer`, `cash`, `free`, each once.
  `ticket_url` is needed with `ticket_link`. `price` is a number from 0 to 10000 with at most
  2 decimals. `currency` is `GBP`, `EUR` or `USD`; send `GBP` when a price is sent.

Success: `{ "ok": true, "outcome": "created", "organiser_id", "slug", "display_name", "venue_id",
"venue_created", "event_id", "series_id", "event_status": "live", "city_id", "city_switched_on",
"social" }`. A retry with the SAME key returns that first answer plus `"replayed": true`: treat it
as success, never as an error, and never make a second page.

Refusals come back as `{ "ok": false, "reason": "<code>", ... }`:

- Before anything is checked against stored data: `not_authenticated`, `signin_doorway_read_only`,
  `flag_off`, `setup_key_missing`, `setup_invalid`, `email_not_proven`, `name_or_city_missing`,
  `name_invalid`, `city_not_found`, `city_not_uk`, `photo_required`, `event_invalid` (with
  `detail`: `not_an_object`, `name_required`, `timezone_invalid`, `date_invalid`,
  `times_required`, `times_invalid`), `date_past`, `flyer_required`, `pay_invalid`,
  `ticket_url_invalid`, `price_invalid`, `venue_invalid`, `venue_not_found`.
- While saving: `already_owns_page` (with `organiser_id`), `name_taken`, `limit_reached` (3 pages
  a day, or 10 new venues a day), `not_publishable`, `signup_not_open`, `venue_nearby` (with
  `venues`: send again with `venue.id` of the one they pick, or with `confirm_new: true`),
  `venue_invalid` (with `detail`), `venue_not_uk`, `event_refused` (with `detail`), `not_ready`
  (with `missing`), `publish_refused` (with `detail`).

`signin_doorway_read_only` can also arrive as a RAISED error (read `error.message`). Handle both forms.

## organiser_setup_venue_check_v1(p_city text, p_query text, p_lat float8, p_lng float8) -> jsonb

Read-only, signed-in callers only, no organiser page needed. Answer:
`{ "ok": true, "city_id", "nearby": [...], "same_venue_likely": true|false, "venues": [...] }`.

- `venues` rows: `{ "id", "name", "address", "postcode", "city_id", "city_name", "in_town" }`.
  The chosen town's venues come first, then the rest by name; at most 50; `p_query` matches the
  name or the address (contains, any case). Only published or dancer-ready venues, none outside
  the UK. There is no neighbourhood in these rows.
- `nearby` rows (needs `p_lat` and `p_lng`): `{ "id", "name", "address", "postcode", "city_name",
  "distance_m" }`, within 50 metres, nearest first.
- Refusals: `{ "ok": false, "reason": "not_authenticated" | "query_too_long" }`.

## search_cities_any_v1(p_query text, p_limit integer default 10)

Rows: `city_id`, `city_name`, `city_slug`, `country_name`, `display_name`. It answers towns of ANY
country (prefix match on the name or an alias). The set-up is UK only: keep only rows whose
`country_name` is exactly `United Kingdom`. Production today: 70 UK towns, no UK town name twice,
longest UK town name 19 characters.

## Funnel steps

`record_auth_funnel_step_v1` now also accepts: `org_email`, `org_code`, `org_name`, `org_photo`,
`org_event`, `org_venue`, `org_flyer`, `org_pay`, `org_live`.

## Rules that did NOT change

- A person's SECOND event still needs their own finished dancer profile (the server answers
  `full_profile_required`). The set-up's first event does not. Do not work around it.
- Team invites (`/invite/<token>`) are unchanged.
